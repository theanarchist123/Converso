export const CLASSROOM_SCHEMA_VERSION = 1;
export const MAX_COMMANDS_PER_CALL = 6;
export const MAX_COMMANDS_PER_SECOND = 18;
export const MAX_TOOL_BYTES = 32 * 1024;
export const MAX_CLASSROOM_EVENTS = 120;
export const MAX_FORMULAS = 24;
export const MAX_LATEX_LENGTH = 2000;
export const MAX_LABEL_LENGTH = 120;
export const MAX_CODE_LENGTH = 8000;
export const CODE_LANGUAGES = [
    'python', 'javascript', 'typescript', 'java', 'c', 'cpp', 'csharp', 'go', 'rust',
    'ruby', 'php', 'swift', 'kotlin', 'sql', 'bash', 'html', 'css', 'plaintext',
] as const;
