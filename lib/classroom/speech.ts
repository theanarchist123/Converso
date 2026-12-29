/**
 * Rewrites maths notation into words just before it is spoken. The tutor is told to speak in words,
 * and this catches the times it does not. Applied in order.
 * Vapi runs these with RE2 and refuses the whole call over a lookahead, lookbehind or backreference.
 */
const spokenMath: [pattern: string, words: string][] = [
    ['\\\\d?frac\\{([^{}]*)\\}\\{([^{}]*)\\}', '$1 over $2'],
    ['\\\\int\\s*_(?:\\{([^{}]*)\\}|(\\w))\\^(?:\\{([^{}]*)\\}|(\\w))', ' the integral from $1$2 to $3$4 of '],
    ['\\\\int|∫', ' the integral of '],
    ['\\\\?sqrt[{(]([^{}()]*)[})]', ' the square root of $1 '],
    ['√', ' the square root of '],
    ['\\\\(?:cdot|times)|[×·]', ' times '],
    ['\\\\(sin|cos|tan|sec|csc|cot|ln|log|pi|theta|alpha|beta)\\b', ' $1 '],
    ['π', ' pi '],
    ['²|\\^\\{2\\}|\\^2\\b', ' squared '],
    ['³|\\^\\{3\\}|\\^3\\b', ' cubed '],
    ['\\^\\{([^{}]*)\\}|\\^(-?\\w+)', ' to the power of $1$2 '],
    ['\\\\[()\\[\\],;! ]', ' '],
    ['\\$\\$', ' '],
    ['\\$([^\\d]|$)', ' $1'],
    ['\\\\[a-zA-Z]+|[{}\\\\#_]', ' '],
    ['\\s*=\\s*', ' equals '],
    ['\\s\\+\\s', ' plus '],
];

export const spokenMathReplacements = spokenMath.map(([regex, value]) => ({ type: 'regex' as const, regex, value }));
