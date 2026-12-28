const { readFileSync, writeFileSync } = require('node:fs');

// Next 15.1.9's dev overlay can put a file:// prefix on a Webpack eval frame.
// Leave real file URLs alone and resolve the affected frames through Webpack instead.
if (require('next/package.json').version === '15.1.9') {
    const file = require.resolve('next/dist/client/components/react-dev-overlay/server/middleware-webpack.js');
    const source = readFileSync(file, 'utf8');
    const replacements = [
        [
            "const file = searchParams.get('file');",
            "const file = searchParams.get('file')?.replace(/^file:\\/\\/(?=webpack-internal:\\/\\/\\/)/, '');",
        ],
        [
            'async function getSource(filename, options) {',
            "async function getSource(filename, options) {\n    if (filename?.startsWith('file://webpack-internal:///')) filename = filename.slice('file://'.length);",
        ],
    ];

    if (replacements.every(([original, fixed]) => source.includes(fixed) || source.includes(original))) {
        const patched = replacements.reduce((code, [original, fixed]) => code.includes(fixed) ? code : code.replace(original, fixed), source);
        if (patched !== source) writeFileSync(file, patched);
    } else {
        console.warn('Next.js dev overlay changed. Source-map URL fix was skipped.');
    }
}
