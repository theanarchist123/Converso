/**
 * Rewrites maths notation into words just before it is spoken. The tutor is told to speak in words,
 * and this catches the times it does not. Applied in order.
 */
const spokenMath: [pattern: string, words: string][] = [
    ['\\\\d?frac\\{([^{}]*)\\}\\{([^{}]*)\\}', '$1 over $2'],
    ['\\\\int\\s*_\\{?([\\w.]+?)\\}?\\^\\{?([\\w.]+?)\\}?(?![\\w.}])', ' the integral from $1 to $2 of '],
    ['\\\\int|∫', ' the integral of '],
    ['\\\\?sqrt[{(]([^{}()]*)[})]', ' the square root of $1 '],
    ['√', ' the square root of '],
    ['\\\\(?:cdot|times)|[×·]', ' times '],
    ['\\\\(sin|cos|tan|sec|csc|cot|ln|log|pi|theta|alpha|beta)(?![a-z])', ' $1 '],
    ['π', ' pi '],
    ['²|\\^\\{?2\\}?(?![\\w.])', ' squared '],
    ['³|\\^\\{?3\\}?(?![\\w.])', ' cubed '],
    ['\\^\\{([^{}]*)\\}|\\^(-?\\w+)', ' to the power of $1$2 '],
    ['\\\\[()\\[\\],;! ]', ' '],
    ['\\$(?!\\d)', ' '],
    ['\\\\[a-zA-Z]+|[{}\\\\#_]', ' '],
    ['\\s*=\\s*', ' equals '],
    ['\\s\\+\\s', ' plus '],
];

export const spokenMathReplacements = spokenMath.map(([regex, value]) => ({ type: 'regex' as const, regex, value }));
