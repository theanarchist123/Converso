import { z } from 'zod';
import { classroomUpdateSchema, type ClassroomCommand, type ClassroomEvent, type CodeCommand, type FormulaCommand } from './schemas';
import {
    CLASSROOM_SCHEMA_VERSION, MAX_CLASSROOM_EVENTS, MAX_COMMANDS_PER_CALL,
    MAX_COMMANDS_PER_SECOND, MAX_FORMULAS, MAX_TOOL_BYTES,
} from './limits';
import { CLASSROOM_TOOL_NAME } from './tool';

export interface ClassroomBoard {
    formulas: FormulaCommand[];
    program: { code: CodeCommand; eventId: string } | null;
    events: ClassroomEvent[];
    status: 'empty' | 'ready' | 'invalid' | 'limit' | 'throttled';
}

const toolMessageSchema = z.object({
    type: z.literal('tool-calls'),
    toolCallList: z.unknown().optional(),
    toolWithToolCallList: z.unknown().optional(),
});

const toolCallSchema = z.object({
    id: z.string().min(1).max(128),
    type: z.literal('function').optional(),
    function: z.object({ name: z.literal(CLASSROOM_TOOL_NAME), arguments: z.unknown() }),
});

const wrappedToolCallSchema = z.object({ toolCall: z.unknown() });
const commandListSchema = z.object({ commands: z.unknown() });
const encoder = new TextEncoder();

export function createClassroomBoard(): ClassroomBoard {
    return { formulas: [], program: null, events: [], status: 'empty' };
}

function parseCommands(args: unknown): ClassroomCommand[] | null {
    let payload = args;
    if (typeof args === 'string') {
        if (args.length > MAX_TOOL_BYTES || encoder.encode(args).byteLength > MAX_TOOL_BYTES) return null;
        try {
            payload = JSON.parse(args);
        } catch {
            return null;
        }
    }
    const list = commandListSchema.safeParse(payload);
    if (!list.success || !Array.isArray(list.data.commands) || list.data.commands.length > MAX_COMMANDS_PER_CALL) return null;
    const parsed = classroomUpdateSchema.safeParse(payload);
    if (!parsed.success || encoder.encode(JSON.stringify(payload)).byteLength > MAX_TOOL_BYTES) return null;
    return parsed.data.commands;
}

function applyClassroomEvent(board: ClassroomBoard, event: ClassroomEvent): ClassroomBoard {
    const { command } = event;
    const updated: ClassroomBoard = { ...board, events: [...board.events, event], status: 'ready' };
    if (command.kind === 'code') {
        return { ...updated, program: { code: command, eventId: event.eventId } };
    }
    const formulas = [...board.formulas];
    const index = formulas.findIndex(formula => formula.elementId === command.elementId);
    if (index === -1) formulas.push(command);
    else formulas[index] = command;
    return { ...updated, formulas };
}

export function applyClassroomMessage(
    board: ClassroomBoard,
    message: unknown,
    { sessionId, offsetMs, kind = 'formula' }: { sessionId: string; offsetMs: number; kind?: ClassroomCommand['kind'] },
): ClassroomBoard {
    const envelope = toolMessageSchema.safeParse(message);
    if (!envelope.success) return board;

    // The web guide uses toolCallList. The installed API DTO also describes wrapped calls.
    const direct = envelope.data.toolCallList;
    const wrapped = envelope.data.toolWithToolCallList;
    const useDirect = Array.isArray(direct) && direct.length > 0;
    const calls = useDirect ? direct : wrapped ?? direct;
    if (!Array.isArray(calls) || calls.length > 16) return { ...board, status: 'invalid' };

    let next = board;
    for (const entry of calls) {
        const parsed = toolCallSchema.safeParse(useDirect ? entry : wrappedToolCallSchema.safeParse(entry).data?.toolCall);
        if (!parsed.success) continue;
        const { id, function: call } = parsed.data;
        if (next.events.some(event => event.toolCallId === id)) continue;

        const commands = parseCommands(call.arguments);
        if (!commands || commands.some(command => command.kind !== kind) || (kind === 'code' && commands.length !== 1)) {
            next = { ...next, status: 'invalid' };
            continue;
        }
        const elementIds = new Set(next.formulas.map(formula => formula.elementId));
        for (const command of commands) if (command.kind === 'formula') elementIds.add(command.elementId);
        if (next.events.length + commands.length > MAX_CLASSROOM_EVENTS || elementIds.size > MAX_FORMULAS) {
            next = { ...next, status: 'limit' };
            continue;
        }
        const recentEvents = next.events.filter(event => event.offsetMs > offsetMs - 1000);
        if (recentEvents.length + commands.length > MAX_COMMANDS_PER_SECOND) {
            next = { ...next, status: 'throttled' };
            continue;
        }

        for (const command of commands) {
            next = applyClassroomEvent(next, {
                schemaVersion: CLASSROOM_SCHEMA_VERSION,
                eventId: crypto.randomUUID(),
                sessionId,
                sequence: next.events.length + 1,
                offsetMs,
                source: 'assistant',
                toolCallId: id,
                command,
            });
        }
    }
    return next;
}
