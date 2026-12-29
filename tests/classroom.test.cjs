const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { loadSource } = require('./load-source.cjs');

const { classroomEventSchema } = loadSource('lib/classroom/schemas.ts');
const { CLASSROOM_SCHEMA_VERSION, MAX_CLASSROOM_EVENTS, MAX_COMMANDS_PER_CALL, MAX_COMMANDS_PER_SECOND } = loadSource('lib/classroom/limits.ts');
const { createClassroomBoard, applyClassroomMessage } = loadSource('lib/classroom/board.ts');
const { compileExpression } = loadSource('lib/classroom/expression.ts');
const { boardExample } = loadSource('lib/classroom/tool.ts');
const { renderFormula } = loadSource('lib/classroom/formula.ts');

const formula = { kind: 'formula', elementId: 'quadratic', latex: 'x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}', label: 'Quadratic formula' };
const tool = (id, args, name = 'classroom_update') => ({ id, type: 'function', function: { name, arguments: args } });
const message = (...toolCallList) => ({ type: 'tool-calls', toolCallList });
const sessionId = randomUUID();
const shown = board => board.elements.map(element => element.command);
const update = (board, event, offsetMs = 1) => applyClassroomMessage(board, event, { sessionId, offsetMs });

test('accepts Vapi tool arguments as JSON or objects and stores versioned events', () => {
    const board = createClassroomBoard();
    const first = update(board, message(tool('call-1', JSON.stringify({ commands: [formula] }))));
    const nextFormula = { ...formula, latex: 'x^2=4' };
    const second = update(first, {
        type: 'tool-calls',
        toolWithToolCallList: [{ toolCall: tool('call-2', { commands: [nextFormula] }) }],
    }, 10);
    assert.deepEqual(shown(board), []);
    assert.deepEqual(shown(first), [formula]);
    assert.deepEqual(shown(second), [nextFormula]);
    const [a, b] = second.events.map(event => classroomEventSchema.parse(event));
    assert.notEqual(a.eventId, b.eventId);
    assert.equal(b.sessionId, sessionId);
    assert.equal(b.schemaVersion, CLASSROOM_SCHEMA_VERSION);
    assert.equal(b.sequence, 2);
    assert.equal(b.offsetMs, 10);
    assert.equal(b.toolCallId, 'call-2');
});

test('ignores unknown tools and retries and rejects an invalid batch atomically', () => {
    const initial = update(createClassroomBoard(), message(tool('id', { commands: [formula] })));
    assert.equal(update(initial, message(tool('id', { commands: [formula] }))), initial);
    assert.equal(update(initial, message(tool('other', {}, 'schedule'))), initial);
    const rejected = update(initial, message(tool('invalid', { commands: [
        { ...formula, latex: '2+2=4' }, { kind: 'teleport' },
    ] })));
    assert.deepEqual(rejected.elements, initial.elements);
    assert.deepEqual(rejected.events, initial.events);
    assert.equal(rejected.status, 'invalid');
    for (const args of [
        '{', { commands: [] }, { commands: Array(MAX_COMMANDS_PER_CALL + 1).fill(formula) },
        { commands: [{ ...formula, latex: 'x'.repeat(2001) }] },
        { commands: [{ ...formula, elementId: '__proto__' }] },
        { commands: [{ ...formula, html: '<script>' }] },
        { commands: [formula], sessionId: randomUUID() },
    ]) {
        assert.equal(update(initial, message(tool('bad', args))).events.length, 1);
    }
});

test('keeps the event budget across updates to the same formula', () => {
    let board = createClassroomBoard();
    for (let index = 0; index < MAX_CLASSROOM_EVENTS + 10; index++) {
        board = update(board, message(tool(`call-${index}`, { commands: [formula] })), index * 100);
    }
    assert.equal(board.events.length, MAX_CLASSROOM_EVENTS);
    assert.equal(board.elements.length, 1);
    assert.equal(board.status, 'limit');
});

test('throttles a burst of commands and resumes after the rate window', () => {
    const calls = Array.from({ length: MAX_COMMANDS_PER_SECOND / MAX_COMMANDS_PER_CALL + 1 }, (_, index) => tool(`burst-${index}`, { commands: Array(MAX_COMMANDS_PER_CALL).fill(formula) }));
    const throttled = update(createClassroomBoard(), message(...calls));
    assert.equal(throttled.events.length, MAX_COMMANDS_PER_SECOND);
    assert.equal(throttled.status, 'throttled');
    const resumed = update(throttled, message(tool('after-burst', { commands: [formula] })), 1001);
    assert.equal(resumed.events.length, MAX_COMMANDS_PER_SECOND + 1);
    assert.equal(resumed.status, 'ready');
});

test('renders KaTeX fractions and roots with MathML and rejects unsafe links', () => {
    const markup = renderFormula(formula.latex);
    assert.match(markup, /<math[ >]/);
    assert.match(markup, /<mfrac>/);
    assert.match(markup, /<msqrt>/);
    assert.equal(renderFormula('\\href{javascript:alert(1)}{click}'), null);
    assert.equal(renderFormula('\\frac{1}{'), null);
});

test('clears the board, and draws new content sent in the same call', () => {
    const full = update(createClassroomBoard(), message(tool('list', { commands: [formula, { ...formula, elementId: 'second' }] })));
    assert.equal(full.elements.length, 2);
    const wiped = update(full, message(tool('wipe', { commands: [{ kind: 'clear', elementId: 'all' }] })), 2000);
    assert.deepEqual([wiped.elements, wiped.status], [[], 'empty']);
    const next = update(full, message(tool('swap', { commands: [{ kind: 'clear' }, { ...formula, latex: 'a+b' }] })), 2000);
    assert.deepEqual(shown(next).map(command => command.latex), ['a+b']);
    assert.notEqual(next.elements[0].key, full.elements[0].key, 'a redrawn element is new, not moved');
    assert.equal(update(wiped, message(tool('list', { commands: [formula] })), 3000), wiped, 'a late retry stays wiped');
});

test('draws the triangle lesson from the tutor instructions step by step', () => {
    let board = createClassroomBoard();
    const ids = boardExample.map((step, index) => {
        board = update(board, message(tool(`step-${index}`, JSON.stringify({ commands: step.commands }))), index * 2000);
        assert.equal(board.status, 'ready');
        return board.elements.map(element => element.command.elementId);
    });
    assert.deepEqual(ids[0], ['rect', 'width', 'height']);
    assert.deepEqual(ids[2], ['width', 'height', 'half', 'other']);
    assert.deepEqual(shown(board).find(command => command.elementId === 'other').points, [[45, 8], [135, 8], [135, 68]]);
    assert.ok(ids[3].includes('area'));
});

test('forgives untidy drawing arguments but not unreadable ones', () => {
    const draw = command => update(createClassroomBoard(), message(tool('draw', { commands: [{ elementId: 'a', ...command }] })));
    assert.deepEqual(shown(draw({ kind: 'circle', x: '80', y: 50, r: 20, color: 'mauve', filled: null }))[0].x, 80);
    assert.equal(draw({ kind: 'plot', expression: 'y = x^2', yMin: null }).status, 'ready');
    for (const command of [
        { kind: 'line', points: '1,2 3' }, { kind: 'line', points: 'a,b c,d' }, { kind: 'circle', x: 1, y: 1, r: 0 },
        { kind: 'plot', expression: 'alert(1)' }, { kind: 'plot', expression: 'x+' },
    ]) assert.equal(draw(command).status, 'invalid', JSON.stringify(command));
});

test('evaluates plotted expressions', () => {
    for (const [source, x, expected] of [
        ['x^2 - 2x', 3, 3], ['-x^2', 2, -4], ['2^-x', 1, 0.5], ['2(x+1)(x-1)', 2, 6], ['sin^2(x) + cos(x)^2', 1.3, 1],
        ['e^x', 0, 1], ['exp(x)/2', 0, 0.5], ['3xsin(pi/2)', 2, 6], ['f(x) = sqrt(x)', 9, 3], ['2^3^x', 2, 512],
    ]) assert.ok(Math.abs(compileExpression(source)(x) - expected) < 1e-9, source);
});
