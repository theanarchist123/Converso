import katex from 'katex';
import { MAX_LATEX_LENGTH } from './limits';

export function renderFormula(latex: string): string | null {
    if (latex.length > MAX_LATEX_LENGTH) return null;
    try {
        let requiresTrust = false;
        const markup = katex.renderToString(latex, {
            displayMode: true,
            output: 'htmlAndMathml',
            trust: () => {
                requiresTrust = true;
                return false;
            },
            throwOnError: true,
            maxExpand: 200,
            maxSize: 10,
            strict: 'error',
        });
        return requiresTrust ? null : markup;
    } catch {
        return null;
    }
}
