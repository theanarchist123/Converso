export const CLASSROOM_SCHEMA_VERSION = 2;
export const MAX_COMMANDS_PER_CALL = 40;
export const MAX_COMMANDS_PER_SECOND = 120;
export const MAX_TOOL_BYTES = 32 * 1024;
export const MAX_CLASSROOM_EVENTS = 800;
export const MAX_BOARD_ELEMENTS = 60;
export const MAX_LATEX_LENGTH = 2000;
export const MAX_LABEL_LENGTH = 120;
export const MAX_NOTE_LENGTH = 240;
export const MAX_POINTS = 60;
export const MAX_CODE_LENGTH = 8000;
/** The drawing area of the board. The origin is the top left corner and y grows downwards. */
export const BOARD_WIDTH = 160;
export const BOARD_HEIGHT = 100;
export const BOARD_COLORS = ['white', 'accent', 'gray', 'red', 'blue', 'green', 'black'] as const;
export const CODE_LANGUAGES = [
    'python', 'javascript', 'typescript', 'java', 'c', 'cpp', 'csharp', 'go', 'rust',
    'ruby', 'php', 'swift', 'kotlin', 'sql', 'bash', 'html', 'css', 'plaintext',
] as const;
