const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { loadSource } = require('./load-source.cjs');

const { classroomEventSchema } = loadSource('lib/classroom/schemas.ts');
const { CLASSROOM_SCHEMA_VERSION } = loadSource('lib/classroom/limits.ts');
const { createClassroomBoard, applyClassroomMessage } = loadSource('lib/classroom/board.ts');
const { renderFormula } = loadSource('lib/classroom/formula.ts');

const formula = { kind: 'formula', elementId: 'quadratic', latex: 'x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}', label: 'Quadratic formula' };
const tool = (id, args, name = 'classroom_update') => ({ id, type: 'function', function: { name, arguments: args } });
const message = (...toolCallList) => ({ type: 'tool-calls', toolCallList });
const sessionId = randomUUID();
const update = (board, event, offsetMs = 1) => applyClassroomMessage(board, event, { sessionId, offsetMs });

test('accepts Vapi tool arguments as JSON or objects and stores versioned events', () => {
    const board = createClassroomBoard();
    const first = update(board, message(tool('call-1', JSON.stringify({ commands: [formula] }))));
    const nextFormula = { ...formula, latex: 'x^2=4' };
    const second = update(first, {
        type: 'tool-calls',
        toolWithToolCallList: [{ toolCall: tool('call-2', { commands: [nextFormula] }) }],
    }, 10);
    assert.deepEqual(board.formulas, []);
    assert.deepEqual(first.formulas, [formula]);
    assert.deepEqual(second.formulas, [nextFormula]);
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
        { ...formula, latex: '2+2=4' }, { kind: 'clear', scope: 'teacher_generated' },
    ] })));
    assert.deepEqual(rejected.formulas, initial.formulas);
    assert.deepEqual(rejected.events, initial.events);
    assert.equal(rejected.status, 'invalid');
    for (const args of [
        '{', { commands: [] }, { commands: Array(7).fill(formula) },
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
    for (let index = 0; index < 130; index++) {
        board = update(board, message(tool(`call-${index}`, { commands: [formula] })), index * 100);
    }
    assert.equal(board.events.length, 120);
    assert.equal(board.formulas.length, 1);
    assert.equal(board.status, 'limit');
});

test('throttles a burst of commands and resumes after the rate window', () => {
    const calls = Array.from({ length: 4 }, (_, index) => tool(`burst-${index}`, { commands: Array(6).fill(formula) }));
    const throttled = update(createClassroomBoard(), message(...calls));
    assert.equal(throttled.events.length, 18);
    assert.equal(throttled.status, 'throttled');
    const resumed = update(throttled, message(tool('after-burst', { commands: [formula] })), 1001);
    assert.equal(resumed.events.length, 19);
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
