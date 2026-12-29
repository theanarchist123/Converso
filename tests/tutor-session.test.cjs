const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { test } = require('node:test');
const { loadSource } = require('./load-source.cjs');

const constants = loadSource('constants/index.ts');
const props = {
    companionId: 'test-companion', name: 'Codey', subject: 'coding', topic: 'Recursion',
    style: 'casual', voice: 'male', duration: 15, userName: 'Student', userImage: '/avatar.png',
};

function textOf(node) {
    if (Array.isArray(node)) return node.map(textOf).join('');
    if (typeof node === 'string') return node;
    return node?.props ? textOf(node.props.children) : '';
}

function findNodes(node, predicate) {
    if (Array.isArray(node)) return node.flatMap(child => findNodes(child, predicate));
    if (!node?.props) return [];
    return [...(predicate(node) ? [node] : []), ...findNodes(node.props.children, predicate)];
}

// Exercise the rendered controls and subscribed SDK handlers without a microphone or paid API call.
function renderSession(t, { history, rejectCall = false, classroomEnabled = false, initialMode, subject = props.subject, start } = {}) {
    const calls = [];
    const saved = [];
    const recaps = [];
    const hooks = [];
    const vapi = new EventEmitter();
    const sent = [];
    let hook = 0;
    let effects = [];
    const element = (type, props) => ({ type, props });
    const Component = loadSource('components/CompanionComponent.tsx', {
        react: {
            useEffect(effect, deps) {
                const index = hook++;
                const last = hooks[index];
                if (last && deps?.every((dep, i) => Object.is(dep, last.deps?.[i]))) return;
                effects.push(() => {
                    last?.cleanup?.();
                    hooks[index] = { deps, cleanup: effect() };
                });
            },
            useRef(initial) {
                const index = hook++;
                return hooks[index] ?? (hooks[index] = { current: initial });
            },
            useState(initial) {
                const index = hook++;
                const slot = hooks[index] ?? (hooks[index] = { value: typeof initial === 'function' ? initial() : initial });
                return [slot.value, next => { slot.value = typeof next === 'function' ? next(slot.value) : next; }];
            },
            useCallback(callback, deps) {
                const index = hook++;
                const last = hooks[index];
                if (last && deps.every((dep, i) => Object.is(dep, last.deps[i]))) return last.callback;
                hooks[index] = { callback, deps };
                return callback;
            },
        },
        'react/jsx-runtime': { jsx: element, jsxs: element },
        '@/lib/vapi.sdk': { vapi: Object.assign(vapi, {
            stop() {},
            send(message) { sent.push(message); },
            async start(...args) {
                calls.push(args);
                if (rejectCall) throw new Error('Transient assistant denied');
                return start ? start() : { id: `call-${calls.length}` };
            },
        }) },
        'next/dynamic': () => 'VisualClassroom',
        'next/image': () => null,
        'next/navigation': { useRouter: () => ({ push() {} }) },
        '@/lib/actions/session.actions': {
            getLastSessionTranscript: async () => history ?? [],
            saveSessionTranscript: async (...args) => { saved.push(args); return true; },
            generateSessionRecap: async (...args) => { recaps.push(args); return null; },
        },
        './SessionRecapModal': () => null,
    }).default;

    function render() {
        hook = 0;
        effects = [];
        const tree = Component({ ...props, classroomEnabled, initialMode, subject, continueFromSession: Boolean(history) });
        effects.forEach(run => run());
        return tree;
    }
    function button(label) {
        return findNodes(render(), node => node.type === 'button' && textOf(node) === label)[0];
    }
    t.after(() => hooks.forEach(entry => entry?.cleanup?.()));
    render();
    return {
        calls, saved, recaps, sent, vapi, button, render,
        get board() { return findNodes(render(), node => node.type === 'VisualClassroom')[0]?.props.board; },
        async click(label) { return button(label).props.onClick(); },
    };
}

function assertTutorCall(args) {
    assert.equal(args.length, 1, 'call must use a full assistant, with no saved assistant ID');
    const [assistant] = args;
    const prompt = assistant.model.messages.find(m => m.role === 'system').content;
    assert.match(assistant.firstMessage, /Recursion/);
    for (const value of ['Codey', 'coding', 'Recursion', 'casual']) assert.ok(prompt.includes(value));
    assert.doesNotMatch(prompt, /\{\{/);
    assert.equal(assistant.voice.voiceId, constants.voices.male.casual);
    assert.equal(assistant.maxDurationSeconds, 900);
    assert.equal(assistant.model.tools, undefined, 'must not inherit scheduling tools');
    assert.equal(assistant.clientMessages, undefined);
    return prompt;
}

function transcript(text) {
    return { type: 'transcript', transcriptType: 'final', role: 'assistant', transcript: text };
}

function formulaMessage(callId, latex = '\\sqrt{9}=3') {
    return { type: 'tool-calls', call: { id: callId }, toolCallList: [{
        id: 'formula-1', type: 'function', function: {
            name: 'classroom_update', arguments: { commands: [{ kind: 'formula', elementId: 'example', latex }] },
        },
    }] };
}

test('Start Session launches a subject-specific tutor and keeps the feature hidden by default', async t => {
    const session = renderSession(t);
    assert.equal(session.button('Visual Classroom'), undefined);
    await session.click('Start Session');
    assert.equal(session.calls.length, 1);
    assertTutorCall(session.calls[0]);
});

test('Continue preserves the full tutor instructions and recent lesson context', async t => {
    const history = Array.from({ length: 12 }, (_, i) => ({ role: 'user', content: `question-${i}` }));
    const session = renderSession(t, { history });
    await new Promise(setImmediate);
    await session.click('Continue');
    const prompt = assertTutorCall(session.calls[0]);
    assert.match(session.calls[0][0].firstMessage, /Welcome back/);
    assert.ok(prompt.includes('question-11'));
    assert.ok(!prompt.includes('question-0'));
});

test('Repeat starts a fresh tutor lesson without old conversation context', async t => {
    const session = renderSession(t);
    await session.click('Start Session');
    session.vapi.emit('call-start');
    session.vapi.emit('message', transcript('old lesson text'));
    session.vapi.emit('call-end');
    await session.click('Repeat');
    const prompt = assertTutorCall(session.calls[1]);
    assert.ok(!prompt.includes('old lesson text'));
});

test('Rejected call returns to inactive and exposes a retry message', async t => {
    const session = renderSession(t, { rejectCall: true });
    const originalError = console.error;
    console.error = () => {};
    try {
        await session.click('Start Session');
    } finally {
        console.error = originalError;
    }
    assert.match(textOf(session.render()), /Unable to connect/);
    assert.ok(session.button('Start Session'));
    assert.equal(session.calls.length, 1);
});

test('Classroom uses one allowlisted client tool and only applies active-call visuals', async t => {
    const session = renderSession(t, { classroomEnabled: true, subject: 'maths' });
    await session.click('Visual Classroom');
    await session.click('Start Session');
    const [assistant] = session.calls[0];
    assert.deepEqual(assistant.model.tools.map(entry => entry.function.name), ['classroom_update']);
    assert.equal(assistant.model.tools[0].async, true);
    assert.equal(assistant.model.tools[0].server, undefined);
    assert.ok(assistant.clientMessages.includes('tool-calls'));
    assert.ok(assistant.clientMessages.includes('transcript'));
    assert.match(assistant.model.messages[0].content, /canonical LaTeX only in the tool/);

    session.vapi.emit('message', formulaMessage('call-1'));
    assert.equal(session.board.events.length, 0);
    session.vapi.emit('call-start');
    assert.equal(session.button('Voice Mode').props.disabled, true);
    session.vapi.emit('message', formulaMessage('other-call'));
    assert.equal(session.board.events.length, 0);
    session.vapi.emit('message', formulaMessage('call-1'));
    session.vapi.emit('message', formulaMessage('call-1'));
    assert.equal(session.board.events.length, 1);
    assert.equal(session.board.elements[0].command.latex, '\\sqrt{9}=3');

    session.vapi.emit('message', transcript('The square root of nine is three.'));
    await session.click('End Session');
    session.vapi.emit('call-end');
    session.vapi.emit('message', formulaMessage('call-1', 'x=4'));
    assert.equal(session.board.events.length, 1);
    await new Promise(setImmediate);
    assert.deepEqual(session.saved, [[props.companionId, [{ role: 'assistant', content: 'The square root of nine is three.' }]]]);
    assert.equal(session.recaps.length, 1);

    await session.click('Repeat');
    session.vapi.emit('call-start');
    session.vapi.emit('message', formulaMessage('call-1'));
    assert.equal(session.board.events.length, 0);
    session.vapi.emit('message', formulaMessage('call-2'));
    assert.equal(session.board.events.length, 1);
});

test('a call-start event before the SDK start promise resolves only admits the matching visual', async t => {
    let resolveStart;
    const session = renderSession(t, { classroomEnabled: true, subject: 'maths', start: () => new Promise(resolve => { resolveStart = resolve; }) });
    await session.click('Visual Classroom');
    const start = session.click('Start Session');
    session.vapi.emit('call-start');
    session.vapi.emit('message', formulaMessage('previous-call', 'x=4'));
    session.vapi.emit('message', formulaMessage('new-call'));
    resolveStart({ id: 'new-call' });
    await start;
    assert.deepEqual(session.board.elements.map(element => element.command.latex), ['\\sqrt{9}=3']);
});

test('starting in Classroom mode keeps the triangle formula on the board when the transcript opens', async t => {
    const session = renderSession(t, { classroomEnabled: true, initialMode: 'classroom', subject: 'maths' });
    assert.equal(session.button('Visual Classroom').props['aria-pressed'], true);
    await session.click('Start Session');
    assert.deepEqual(session.calls[0][0].model.tools.map(tool => tool.function.name), ['classroom_update']);
    session.vapi.emit('call-start');
    session.vapi.emit('message', formulaMessage('call-1', 'A=\\frac{bh}{2}'));
    session.vapi.emit('message', transcript('Multiply the base by the height.'));
    session.vapi.emit('message', transcript('Then divide by two.'));
    await session.click('Transcript');
    const [classroom] = findNodes(session.render(), node => node.type === 'VisualClassroom');
    assert.equal(classroom.props.board.elements[0].command.latex, 'A=\\frac{bh}{2}');
    assert.deepEqual(classroom.props.transcript.props.messages.map(message => message.content), [
        'Multiply the base by the height.', 'Then divide by two.',
    ]);
});

test('the coding tutor replaces the terminal program in the same call', async t => {
    const session = renderSession(t, { classroomEnabled: true, initialMode: 'classroom' });
    await session.click('Start Session');
    const [assistant] = session.calls[0];
    const [tool] = assistant.model.tools;
    assert.equal(assistant.model.tools.length, 1);
    assert.equal(tool.function.name, 'classroom_update');
    assert.deepEqual(tool.function.parameters.properties.commands.items.properties.kind.enum, ['code']);
    assert.match(assistant.model.messages[0].content, /new program send only the new source/);
    session.vapi.emit('call-start');

    const emit = (id, source) => session.vapi.emit('message', {
        type: 'tool-calls', call: { id: 'call-1' }, toolCallList: [{
            id, type: 'function', function: {
                name: 'classroom_update', arguments: JSON.stringify({ commands: [{ kind: 'code', language: 'python', source }] }),
            },
        }],
    });
    emit('first', 'print("first")');
    const first = session.board.program;
    assert.equal(first.code.source, 'print("first")');
    emit('next', 'def greet():\n    print("next")');
    assert.equal(session.board.program.code.source, 'def greet():\n    print("next")');
    assert.notEqual(session.board.program.eventId, first.eventId);
    emit('first', 'print("stale retry")');
    assert.equal(session.board.program.code.source, 'def greet():\n    print("next")');
    assert.equal(session.calls.length, 1);
});

test('the board waits for the voice, and clears when the student asks', async t => {
    const session = renderSession(t, { classroomEnabled: true, initialMode: 'classroom', subject: 'maths' });
    await session.click('Start Session');
    session.vapi.emit('call-start');
    session.vapi.emit('message', { type: 'voice-input', input: 'Let me finish this thought about limits before we go on.' });
    session.vapi.emit('message', formulaMessage('call-1'));
    assert.equal(session.board.elements.length, 0);
    session.vapi.emit('message', transcript('Let me finish this thought about limits before we go on.'));
    assert.equal(session.board.elements.length, 1);
    session.vapi.emit('message', { ...transcript('Clear the board please.'), role: 'user' });
    assert.equal(session.board.elements.length, 0);
});

test('a typed reply goes to the tutor and is saved with the transcript', async t => {
    const session = renderSession(t);
    const find = type => findNodes(session.render(), node => node.type === type)[0];
    const type = text => {
        find('input').props.onChange({ target: { value: text } });
        find('form').props.onSubmit({ preventDefault() {} });
    };

    type('too early');
    assert.equal(session.sent.length, 0);
    await session.click('Start Session');
    session.vapi.emit('call-start');
    type('  It is half the rectangle  ');
    assert.deepEqual(session.sent, [{ type: 'add-message', message: { role: 'user', content: 'It is half the rectangle' } }]);
    assert.equal(find('input').props.value, '');
    await session.click('End Session');
    await new Promise(setImmediate);
    assert.deepEqual(session.saved, [[props.companionId, [{ role: 'user', content: 'It is half the rectangle' }]]]);
});

test('the companion route opens the board by default in development and honors the rollout flag', async () => {
    const page = loadSource('app/(authenticated)/companions/[id]/page.tsx', {
        '@/lib/actions/companion.actions': { getCompanion: async () => ({ name: 'Sarthi' }) },
        '@clerk/nextjs/server': { currentUser: async () => ({ firstName: 'Student' }) },
        'next/navigation': {},
        '@/components/CompanionComponent': () => null,
    }).default;
    const key = 'NEXT_PUBLIC_VISUAL_CLASSROOM_ENABLED';
    const originalMode = process.env.NODE_ENV;
    const originalFlag = process.env[key];
    const render = () => page({ params: Promise.resolve({ id: 'companion' }), searchParams: Promise.resolve({}) });
    try {
        process.env.NODE_ENV = 'development';
        delete process.env[key];
        assert.equal((await render()).props.initialMode, 'classroom');
        process.env[key] = 'false';
        assert.equal((await render()).props.classroomEnabled, false);
        process.env.NODE_ENV = 'production';
        delete process.env[key];
        assert.equal((await render()).props.classroomEnabled, true);
        process.env[key] = 'true';
        const { classroomEnabled, initialMode } = (await render()).props;
        assert.equal(classroomEnabled, true);
        assert.equal(initialMode, 'voice');
    } finally {
        if (originalMode === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = originalMode;
        if (originalFlag === undefined) delete process.env[key];
        else process.env[key] = originalFlag;
    }
});
