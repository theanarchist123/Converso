const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { loadSource } = require('./load-source.cjs');

const { classroomEventSchema } = loadSource('lib/classroom/schemas.ts');
const { CLASSROOM_SCHEMA_VERSION, MAX_CLASSROOM_EVENTS, MAX_COMMANDS_PER_CALL, MAX_COMMANDS_PER_SECOND } = loadSource('lib/classroom/limits.ts');
const { createClassroomBoard, applyClassroomMessage } = loadSource('lib/classroom/board.ts');
const { compileExpression } = loadSource('lib/classroom/expression.ts');
const { boardExample } = loadSource('lib/classroom/tool.ts');
const { placeLabels, prettyText } = loadSource('lib/classroom/labels.ts');
const { spokenMathReplacements } = loadSource('lib/classroom/speech.ts');
const { createPacer, asksToClear } = loadSource('lib/classroom/pacing.ts');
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
    assert.deepEqual(shown(second), [formula, nextFormula]);
    const [a, b] = second.events.map(event => classroomEventSchema.parse(event));
    assert.notEqual(a.eventId, b.eventId);
    assert.equal(b.sessionId, sessionId);
    assert.equal(b.schemaVersion, CLASSROOM_SCHEMA_VERSION);
    assert.equal(b.sequence, 2);
    assert.equal(b.offsetMs, 10);
    assert.equal(b.toolCallId, 'call-2');
});

test('ignores unknown tools and retries and keeps the good part of an untidy batch', () => {
    const initial = update(createClassroomBoard(), message(tool('id', { commands: [formula] })));
    assert.equal(update(initial, message(tool('id', { commands: [formula] }))), initial);
    assert.equal(update(initial, message(tool('other', {}, 'schedule'))), initial);
    const rejected = update(initial, message(tool('invalid', { commands: [
        { ...formula, latex: '2+2=4' }, { kind: 'teleport' },
    ] })));
    assert.deepEqual(shown(rejected).map(command => command.latex), [formula.latex, '2+2=4']);
    assert.equal(rejected.status, 'invalid');
    for (const args of [
        '{', { commands: [] }, { commands: Array(MAX_COMMANDS_PER_CALL + 1).fill(formula) },
        { commands: [{ ...formula, latex: 'x'.repeat(2001) }] },
        { commands: [{ ...formula, elementId: '__proto__' }] },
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

test('keeps labels whole, on the board and clear of lines and each other', () => {
    assert.equal(prettyText('y = x^2 and x^{10}, 3 sqrt'), 'y = x² and x¹⁰, 3 √');
    const axis = Array.from({ length: 80 }, (_, i) => [i * 2, 90]);
    const placed = placeLabels([
        { key: 'title', x: 30, y: 25, text: 'Rotating y = x^2 around x-axis', size: 7 },
        { key: 'curve', x: 80, y: 90, text: 'y = x^2', size: 7 },
        { key: 'same', x: 80, y: 90, text: 'area', size: 7 },
        { key: 'corner', x: 160, y: 0, text: 'x'.repeat(120), size: 13 },
    ], axis);
    const boxes = [...placed.values()].map(({ x, y, size, lines }) => {
        const w = Math.max(...lines.map(line => line.length)) * size * 0.68;
        const h = lines.length * size * 1.15;
        return { left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 };
    });
    boxes.slice(0, 3).forEach(box => assert.ok(box.left >= 0 && box.right <= 160 && box.top >= 0 && box.bottom <= 100));
    for (const box of boxes.slice(1, 3)) assert.ok(box.bottom < 90 || box.top > 90, 'label sits on the axis');
    assert.ok(boxes[1].bottom <= boxes[2].top || boxes[2].bottom <= boxes[1].top || boxes[1].right <= boxes[2].left || boxes[2].right <= boxes[1].left);
    // Labels that were fine stay exactly where the tutor put them.
    assert.deepEqual(placeLabels([{ key: 'a', x: 80, y: 84, text: '6', size: 7 }], []).get('a'), { x: 80, y: 84, size: 7, lines: ['6'] });
});

test('speaks maths notation in words', () => {
    // Vapi uses RE2 and rejects the call with a 400 if any rule needs lookaround or backreferences.
    for (const { regex } of spokenMathReplacements) assert.doesNotMatch(regex, /\(\?(?!:)|\\[1-9]/, regex);
    const say = text => spokenMathReplacements.reduce((said, { regex, value }) => said.replace(new RegExp(regex, 'g'), value), text).replace(/\s+/g, ' ').trim();
    for (const [written, spoken] of [
        ['the curve \\(y = x^2\\)', 'the curve y equals x squared'],
        ['from $x=0$ to $x=2$', 'from x equals 0 to x equals 2'],
        ['\\int_0^2 x^2 dx = \\frac{8}{3}', 'the integral from 0 to 2 of x squared dx equals 8 over 3'],
        ['\\int_{0}^{2} \\pi x^{4}', 'the integral from 0 to 2 of pi x to the power of 4'],
        ['the area is x^2.', 'the area is x squared .'],
        ['e^x + x^20', 'e to the power of x plus x to the power of 20'],
        ['It costs $5 today, a well-known price.', 'It costs $5 today, a well-known price.'],
    ]) assert.equal(say(written), spoken);
});

test('keeps every step when the tutor reuses an ID, and clears then rewrites them all', () => {
    const steps = Array.from({ length: 24 }, (_, i) => ({ kind: 'formula', elementId: 'step', latex: `x=${i}`, label: null, color: 'white', text: '' }));
    let board = createClassroomBoard();
    steps.forEach((step, i) => { board = update(board, message(tool(`s${i}`, { commands: [step] })), i * 1000); });
    assert.equal(board.elements.length, 24);
    assert.equal(new Set(board.elements.map(element => element.key)).size, 24);
    const again = update(board, message(tool('again', { commands: [{ kind: 'clear' }, ...steps, { kind: 'formula' }] })), 60000);
    assert.deepEqual(shown(again).map(command => command.latex), steps.map(step => step.latex));
    assert.equal(shown(update(again, message(tool('undo', { commands: [{ kind: 'erase', elementId: 'step' }] })), 70000)).at(-1).latex, 'x=22');
});

test('repairs LaTeX whose backslashes were lost in JSON', () => {
    const args = '{"commands":[{"kind":"formula","elementId":"a","latex":"$\\frac{1}{2}\\times\\beta$"}]}'.replace(/\\\\/g, '\\');
    assert.equal(shown(update(createClassroomBoard(), message(tool('a', args))))[0].latex, '\\frac{1}{2}\\times\\beta');
});

test('holds each drawing until the voice reaches it', t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const seen = [];
    const pacer = createPacer(item => seen.push(item));
    pacer.push('first');
    assert.deepEqual(seen, ['first'], 'nothing is being said, so it shows at once');
    pacer.queue('Here is a long sentence about the curve we just drew.');
    pacer.push('second');
    pacer.queue('And this is the tangent line at that point.');
    pacer.push('third');
    pacer.heard('Here is a long', false);
    assert.deepEqual(seen, ['first']);
    pacer.heard('Here is a long sentence about the curve we just drew.', true);
    assert.deepEqual(seen, ['first', 'second']);
    pacer.stopped();
    assert.deepEqual(seen, ['first', 'second', 'third']);

    pacer.queue('Words that are never reported back to us at all.');
    pacer.push('fourth');
    t.mock.timers.tick(20000);
    assert.equal(seen.at(-1), 'fourth', 'a drawing is never lost');
    pacer.queue('Something else entirely that is still being spoken.');
    pacer.push('fifth');
    pacer.drop();
    t.mock.timers.tick(20000);
    assert.equal(seen.length, 4);
});

test('recognises a request to clear the board', () => {
    for (const text of ['Clear the board and write all the steps again.', 'can you please wipe the whiteboard', 'Erase everything']) assert.ok(asksToClear(text), text);
    for (const text of ["Don't clear the board", 'Why did you clear the board?', 'Is that clear?', 'The board is clear']) assert.ok(!asksToClear(text), text);
});
