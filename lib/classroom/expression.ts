const functions: Record<string, (value: number) => number> = {
    asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, abs: Math.abs, log: Math.log10, ln: Math.log,
};
const names = [...Object.keys(functions), 'pi', 'x', 'e'].sort((a, b) => b.length - a.length);

type Fn = (x: number) => number;

/** Compiles arithmetic in x, such as "x^2 - 3sin(x)". Nothing is ever handed to eval. Returns null when it cannot be read. */
export function compileExpression(source: string): Fn | null {
    const text = source.toLowerCase().replace(/\s+/g, '').replace(/^(y|f\(x\))=/, '')
        .replace(/\*\*/g, '^').replace(/[·×]/g, '*').replace(/[−–]/g, '-').replace(/π/g, 'pi');
    if (!text || text.length > 200) return null;
    let at = 0;
    const eat = (symbol: string) => text.startsWith(symbol, at) && ((at += symbol.length), true);

    const sum = (): Fn => {
        let left = product();
        for (;;) {
            const a = left;
            if (eat('+')) { const b = product(); left = x => a(x) + b(x); }
            else if (eat('-')) { const b = product(); left = x => a(x) - b(x); }
            else return left;
        }
    };
    const product = (): Fn => {
        let left = signed();
        for (;;) {
            const a = left;
            if (eat('*')) { const b = signed(); left = x => a(x) * b(x); }
            else if (eat('/')) { const b = signed(); left = x => a(x) / b(x); }
            else if (at < text.length && /[a-z0-9.(]/.test(text[at])) { const b = power(); left = x => a(x) * b(x); }
            else return left;
        }
    };
    const signed = (): Fn => {
        if (eat('-')) { const value = signed(); return x => -value(x); }
        eat('+');
        return power();
    };
    const power = (): Fn => {
        const base = atom();
        if (!eat('^')) return base;
        const exponent = signed();
        return x => base(x) ** exponent(x);
    };
    const atom = (): Fn => {
        if (eat('(')) {
            const inner = sum();
            if (!eat(')')) throw new Error('Unclosed bracket');
            return inner;
        }
        const number = /^(\d+\.?\d*|\.\d+)/.exec(text.slice(at))?.[0];
        if (number) {
            at += number.length;
            return () => Number(number);
        }
        const name = names.find(entry => text.startsWith(entry, at));
        if (!name) throw new Error('Unknown symbol');
        at += name.length;
        if (name === 'x') return x => x;
        if (name === 'pi') return () => Math.PI;
        if (name === 'e') return () => Math.E;
        const apply = functions[name];
        const exponent = eat('^') ? atom() : null; // sin^2(x)
        const argument = atom();
        return exponent ? x => apply(argument(x)) ** exponent(x) : x => apply(argument(x));
    };

    try {
        const result = sum();
        return at === text.length ? result : null;
    } catch {
        return null;
    }
}
