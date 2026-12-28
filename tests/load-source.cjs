const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');

function loadSource(file, mocks = {}, cache = new Map()) {
    const filename = path.resolve(root, file);
    if (cache.has(filename)) return cache.get(filename).exports;
    const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    });
    const module = { exports: {} };
    cache.set(filename, module);
    new Function('require', 'module', 'exports', outputText)(id => {
        if (Object.hasOwn(mocks, id)) return mocks[id];
        // CSS is handled by Next in the browser.
        if (id.endsWith('.css')) return {};
        const source = id.startsWith('@/') ? path.resolve(root, id.slice(2))
            : id.startsWith('.') ? path.resolve(path.dirname(filename), id) : null;
        if (source) {
            const candidate = ['.ts', '.tsx', '/index.ts'].map(ext => source + ext).find(existsSync);
            if (candidate) return loadSource(candidate, mocks, cache);
        }
        return require(id);
    }, module, module.exports);
    return module.exports;
}

module.exports = { loadSource };
