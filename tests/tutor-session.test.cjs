const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

// Exercise the real configuration and click handlers without a microphone or paid API call.
function loadSource(file, mocks = {}) {
    const filename = path.resolve(__dirname, '..', file);
    const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    });
    const module = { exports: {} };
    new Function('require', 'module', 'exports', outputText)(
        id => Object.hasOwn(mocks, id) ? mocks[id] : require(id), module, module.exports,
    );
    return module.exports;
}

const constants = loadSource('constants/index.ts');
const utils = loadSource('lib/utils.ts', { '@/constants': constants });
const props = {
    companionId: 'test-companion', name: 'Codey', subject: 'coding', topic: 'Recursion',
    style: 'casual', voice: 'male', duration: 15, userName: 'Student', userImage: '/avatar.png',
};

function renderSession({ history, finished = false, rejectCall = false } = {}) {
    const calls = [];
    const state = [];
    let hook = 0;
    const element = (type, props) => ({ type, props });
    const Component = loadSource('components/CompanionComponent.tsx', {
        react: {
            useEffect() {},
            useRef: () => ({ current: null }),
            useState(initial) {
                const index = hook++;
                state[index] = index === 0 && finished ? 'FINISHED'
                    : index === 4 && history ? history
                        : index === 9 ? Boolean(history) : initial;
                return [state[index], next => { state[index] = next; }];
            },
        },
        'react/jsx-runtime': { jsx: element, jsxs: element },
        '@/lib/utils': utils,
        '@/lib/vapi.sdk': { vapi: {
            stop() {},
            async start(...args) {
                calls.push(args);
                if (rejectCall) throw new Error('Transient assistant denied');
                return { id: 'test-call' };
            },
        } },
        'next/image': () => null,
        'next/navigation': { useRouter: () => ({ push() {} }) },
        '@/lib/actions/session.actions': {},
        './SessionRecapModal': () => null,
    }).default;
    const tree = Component({ ...props, continueFromSession: Boolean(history) });
    const buttons = [];
    function visit(node) {
        if (Array.isArray(node)) return node.forEach(visit);
        if (!node || typeof node !== 'object') return;
        if (node.type === 'button') buttons.push(node);
        visit(node.props?.children);
    }
    visit(tree);
    return { calls, state, buttons };
}

function assertTutorCall(args) {
    assert.equal(args.length, 1, 'call must use a full assistant, with no saved assistant ID');
    const [assistant] = args;
    assert.equal(typeof assistant, 'object');
    assert.match(assistant.firstMessage, /Recursion/);
    const prompt = assistant.model.messages.find(m => m.role === 'system').content;
    for (const value of ['Codey', 'coding', 'Recursion', 'casual']) assert.ok(prompt.includes(value));
    assert.doesNotMatch(prompt, /\{\{/);
    assert.equal(assistant.voice.voiceId, constants.voices.male.casual);
    assert.equal(assistant.maxDurationSeconds, 900);
    assert.equal(assistant.model.tools, undefined, 'must not inherit scheduling tools');
    return prompt;
}

test('Start Session launches a subject-specific tutor', async () => {
    const session = renderSession();
    await session.buttons.find(b => b.props.children === 'Start Session').props.onClick();
    assert.equal(session.calls.length, 1);
    assertTutorCall(session.calls[0]);
});

test('Continue preserves the full tutor instructions and recent lesson context', async () => {
    const history = Array.from({ length: 12 }, (_, i) => ({ role: 'user', content: `question-${i}` }));
    const session = renderSession({ history });
    await session.buttons.find(b => b.props.children === 'Continue').props.onClick();
    const prompt = assertTutorCall(session.calls[0]);
    assert.match(session.calls[0][0].firstMessage, /Welcome back/);
    assert.ok(prompt.includes('question-11'));
    assert.ok(!prompt.includes('question-0'));
    assert.deepEqual(session.state[4], history);
});

test('Repeat starts a fresh tutor lesson without old conversation context', async () => {
    const session = renderSession({ finished: true, history: [{ role: 'user', content: 'old lesson text' }] });
    const repeat = session.buttons.find(b => Array.isArray(b.props.children)
        && b.props.children.some(child => child?.props?.children === 'Repeat'));
    await repeat.props.onClick();
    const prompt = assertTutorCall(session.calls[0]);
    assert.ok(!prompt.includes('old lesson text'));
    assert.deepEqual(session.state[4], []);
});

test('Rejected call returns to inactive and exposes a retry message', async () => {
    const session = renderSession({ rejectCall: true });
    const originalError = console.error;
    console.error = () => {};
    try {
        await session.buttons.find(b => b.props.children === 'Start Session').props.onClick();
    } finally {
        console.error = originalError;
    }
    assert.equal(session.state[0], 'INACTIVE');
    assert.match(session.state[1], /Unable to connect/);
    assert.equal(session.calls.length, 1, 'must not fall back to a saved scheduling assistant');
});
