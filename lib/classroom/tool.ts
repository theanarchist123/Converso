import type { CreateFunctionToolDTO } from '@vapi-ai/web/dist/api';
import { CODE_LANGUAGES, MAX_CODE_LENGTH, MAX_COMMANDS_PER_CALL, MAX_LABEL_LENGTH, MAX_LATEX_LENGTH } from './limits';

export const CLASSROOM_TOOL_NAME = 'classroom_update';

export const classroomTool: CreateFunctionToolDTO = {
    type: 'function',
    async: true,
    function: {
        name: CLASSROOM_TOOL_NAME,
        description: 'Show or update a math equation on the student’s board when it helps the lesson.',
        parameters: {
            type: 'object',
            required: ['commands'],
            properties: {
                commands: {
                    type: 'array',
                    description: `Send 1 to ${MAX_COMMANDS_PER_CALL} formula commands.`,
                    items: {
                        type: 'object',
                        required: ['kind', 'elementId', 'latex'],
                        properties: {
                            kind: { type: 'string', enum: ['formula'] },
                            elementId: { type: 'string', description: 'Stable ID, up to 64 letters, digits, hyphens or underscores, starting with a letter or digit. Reuse it to update an equation.' },
                            latex: { type: 'string', description: `Canonical LaTeX, up to ${MAX_LATEX_LENGTH} characters. Omit math delimiters and use standard math commands.` },
                            label: { type: 'string', description: `Optional plain-text label, up to ${MAX_LABEL_LENGTH} characters.` },
                        },
                    },
                },
            },
        },
    },
};

export const classroomCodeTool: CreateFunctionToolDTO = {
    type: 'function',
    async: true,
    function: {
        name: CLASSROOM_TOOL_NAME,
        description: 'Write or replace the complete program in the student’s coding terminal.',
        parameters: {
            type: 'object',
            required: ['commands'],
            properties: {
                commands: {
                    type: 'array',
                    description: 'Send exactly one code command. Each command replaces the entire previous program.',
                    items: {
                        type: 'object',
                        required: ['kind', 'language', 'source'],
                        properties: {
                            kind: { type: 'string', enum: ['code'] },
                            language: { type: 'string', enum: CODE_LANGUAGES },
                            source: { type: 'string', description: `Complete source as plain text, with original indentation and no Markdown fences. Maximum ${MAX_CODE_LENGTH} characters.` },
                            label: { type: 'string', description: `Optional file name or short program title, up to ${MAX_LABEL_LENGTH} characters.` },
                        },
                    },
                },
            },
        },
    },
};
