import { z } from 'zod';
import { compileExpression } from './expression';
import {
    BOARD_COLORS, CLASSROOM_SCHEMA_VERSION, CODE_LANGUAGES, MAX_CLASSROOM_EVENTS, MAX_CODE_LENGTH,
    MAX_COMMANDS_PER_CALL, MAX_LABEL_LENGTH, MAX_LATEX_LENGTH, MAX_NOTE_LENGTH, MAX_POINTS,
} from './limits';

export type SessionMode = 'voice' | 'classroom';
export type Point = [number, number];

const elementId = z.string().max(64).regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/);
// Models sometimes quote numbers or fill unused options with null. Neither should cost the student a drawing.
const number = z.preprocess(value => (typeof value === 'string' && value.trim() ? Number(value) : value), z.number().finite().min(-1e6).max(1e6));
const optional = <T extends z.ZodTypeAny>(schema: T) => z.preprocess(value => (value === null || value === '' ? undefined : value), schema.optional());
const flag = z.boolean().optional().catch(undefined);
const color = z.enum(BOARD_COLORS).optional().catch(undefined);

/** Accepts "10,80 120,80" as sent by the tutor, or pairs that were already read. */
const points = z.preprocess(value => {
    if (typeof value !== 'string') return value;
    const numbers = value.trim().split(/[\s,;()]+/).filter(Boolean).map(Number);
    return numbers.length % 2 ? null : numbers.flatMap((x, i) => (i % 2 ? [] : [[x, numbers[i + 1]]]));
}, z.array(z.tuple([number, number])).min(2).max(MAX_POINTS));

/** A single backslash in JSON turns "\\frac" into a form feed and "rac". Put those letters back, and drop math delimiters. */
function repairLatex(value: unknown) {
    if (typeof value !== 'string') return value;
    return value.replace(/\f/g, '\\f').replace(/\t(?=[a-z])/g, '\\t').replace(/[\b]/g, '\\b').replace(/\r(?=[a-z])/g, '\\r')
        .replace(/\n(?=(eq|abla|u|ot|e)\b)/g, '\\n').trim().replace(/^(\$\$?|\\\[|\\\()|(\$\$?|\\\]|\\\))$/g, '');
}

const formulaCommandSchema = z.object({
    kind: z.literal('formula'),
    elementId,
    latex: z.preprocess(repairLatex, z.string().max(MAX_LATEX_LENGTH).trim().min(1)),
    label: optional(z.string().max(MAX_LABEL_LENGTH).trim().min(1)),
});

const noteCommandSchema = z.object({ kind: z.literal('note'), elementId, text: z.string().max(MAX_NOTE_LENGTH).trim().min(1) });

const stroke = { elementId, color, dashed: flag, onGraph: flag };
const lineCommandSchema = z.object({ kind: z.literal('line'), ...stroke, points });
const arrowCommandSchema = z.object({ kind: z.literal('arrow'), ...stroke, points });
const polygonCommandSchema = z.object({ kind: z.literal('polygon'), ...stroke, points, filled: flag });
const circleCommandSchema = z.object({ kind: z.literal('circle'), ...stroke, x: number, y: number, r: number.pipe(z.number().positive()), filled: flag });
const textCommandSchema = z.object({
    kind: z.literal('text'), elementId, color, onGraph: flag, x: number, y: number,
    text: z.string().max(MAX_LABEL_LENGTH).trim().min(1),
    size: z.enum(['small', 'medium', 'large']).optional().catch(undefined),
});
const plotCommandSchema = z.object({
    kind: z.literal('plot'), elementId, color, dashed: flag,
    expression: z.string().refine(value => compileExpression(value) !== null, 'Unreadable expression'),
    xMin: optional(number), xMax: optional(number), yMin: optional(number), yMax: optional(number),
    shadeFrom: optional(number), shadeTo: optional(number), revolve: flag,
});
const eraseCommandSchema = z.object({ kind: z.literal('erase'), elementId });
const clearCommandSchema = z.object({ kind: z.literal('clear') });

const codeCommandSchema = z.object({
    kind: z.literal('code'),
    language: z.enum(CODE_LANGUAGES),
    source: z.string().max(MAX_CODE_LENGTH).refine(source => source.trim().length > 0, 'Code is empty'),
    label: z.string().max(MAX_LABEL_LENGTH).trim().min(1).optional(),
}).strict();

export const classroomCommandSchema = z.discriminatedUnion('kind', [
    formulaCommandSchema, noteCommandSchema, lineCommandSchema, arrowCommandSchema, polygonCommandSchema, circleCommandSchema,
    textCommandSchema, plotCommandSchema, eraseCommandSchema, clearCommandSchema, codeCommandSchema,
]);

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
export type CodeCommand = z.infer<typeof codeCommandSchema>;
export type PlotCommand = z.infer<typeof plotCommandSchema>;
/** Things that stay on the board until they are erased. */
export type ElementCommand = Exclude<ClassroomCommand, { kind: 'code' | 'clear' | 'erase' }>;
export type WrittenCommand = Extract<ElementCommand, { kind: 'formula' | 'note' }>;
export type DrawnCommand = Exclude<ElementCommand, WrittenCommand>;
export type ClassroomEvent = z.infer<typeof classroomEventSchema>;
