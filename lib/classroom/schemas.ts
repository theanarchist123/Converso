import { z } from 'zod';
import {
    CLASSROOM_SCHEMA_VERSION, CODE_LANGUAGES, MAX_CLASSROOM_EVENTS, MAX_CODE_LENGTH,
    MAX_COMMANDS_PER_CALL, MAX_LABEL_LENGTH, MAX_LATEX_LENGTH,
} from './limits';

export type SessionMode = 'voice' | 'classroom';

const formulaCommandSchema = z.object({
    kind: z.literal('formula'),
    elementId: z.string().max(64).regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/),
    latex: z.string().max(MAX_LATEX_LENGTH).trim().min(1),
    label: z.string().max(MAX_LABEL_LENGTH).trim().min(1).optional(),
}).strict();

const codeCommandSchema = z.object({
    kind: z.literal('code'),
    language: z.enum(CODE_LANGUAGES),
    source: z.string().max(MAX_CODE_LENGTH).refine(source => source.trim().length > 0, 'Code is empty'),
    label: z.string().max(MAX_LABEL_LENGTH).trim().min(1).optional(),
}).strict();

export const classroomCommandSchema = z.discriminatedUnion('kind', [formulaCommandSchema, codeCommandSchema]);

export const classroomUpdateSchema = z.object({
    commands: z.array(classroomCommandSchema).min(1).max(MAX_COMMANDS_PER_CALL),
}).strict();

export const classroomEventSchema = z.object({
    schemaVersion: z.literal(CLASSROOM_SCHEMA_VERSION),
    eventId: z.string().uuid(),
    sessionId: z.string().uuid(),
    sequence: z.number().int().min(1).max(MAX_CLASSROOM_EVENTS),
    offsetMs: z.number().int().nonnegative().safe(),
    source: z.literal('assistant'),
    toolCallId: z.string().min(1).max(128),
    command: classroomCommandSchema,
}).strict();

export type ClassroomCommand = z.infer<typeof classroomCommandSchema>;
export type FormulaCommand = z.infer<typeof formulaCommandSchema>;
export type CodeCommand = z.infer<typeof codeCommandSchema>;
export type ClassroomEvent = z.infer<typeof classroomEventSchema>;
