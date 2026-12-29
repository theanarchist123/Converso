import { z } from 'zod';
import { classroomCommandSchema, type ClassroomCommand, type ClassroomEvent, type CodeCommand, type ElementCommand } from './schemas';
import {
    CLASSROOM_SCHEMA_VERSION, MAX_BOARD_ELEMENTS, MAX_CLASSROOM_EVENTS, MAX_COMMANDS_PER_CALL,
    MAX_COMMANDS_PER_SECOND, MAX_TOOL_BYTES,
} from './limits';
import { CLASSROOM_TOOL_NAME } from './tool';

export interface BoardElement {
    /** Stays the same while an element is updated, so it can move. Drawing it again after an erase gives a new key. */
    key: string;
    command: ElementCommand;
    /** Position within its tool call. Commands in one call are drawn one after another. */
    order: number;
}

export interface ClassroomBoard {
    elements: BoardElement[];
    program: { code: CodeCommand; eventId: string } | null;
    events: ClassroomEvent[];
    status: 'empty' | 'ready' | 'invalid' | 'full' | 'limit' | 'throttled';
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
    return { elements: [], program: null, events: [], status: 'empty' };
}

/** Reads each command on its own, so one bad line never costs the student the rest of the board. */
function parseCommands(args: unknown, coding: boolean): { commands: ClassroomCommand[]; skipped: boolean } | null {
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
    if (encoder.encode(JSON.stringify(payload)).byteLength > MAX_TOOL_BYTES) return null;
    const commands = list.data.commands.flatMap(entry => {
        const parsed = classroomCommandSchema.safeParse(entry);
        return parsed.success && (parsed.data.kind === 'code') === coding ? [parsed.data] : [];
    });
    return { commands, skipped: commands.length < list.data.commands.length };
}

const isWritten = (command: ClassroomCommand) => command.kind === 'formula' || command.kind === 'note';
const contentOf = (command: ElementCommand) => (command.kind === 'formula' ? command.latex : command.kind === 'note' ? command.text : '');

/** Wipes what is visible. The history stays, so a retried tool call cannot redraw it. */
export function clearBoard(board: ClassroomBoard): ClassroomBoard {
    return { ...board, elements: [], program: null, status: 'empty' };
}

function applyClassroomEvent(board: ClassroomBoard, event: ClassroomEvent, order: number): ClassroomBoard {
    const { command } = event;
    const updated: ClassroomBoard = { ...board, events: [...board.events, event], status: 'ready' };
    if (command.kind === 'code') return { ...updated, program: { code: command, eventId: event.eventId } };
    if (command.kind === 'clear') return clearBoard(updated);
    let index = -1;
    board.elements.forEach((element, i) => { if (element.command.elementId === command.elementId) index = i; });
    if (command.kind === 'erase') return { ...updated, elements: board.elements.filter((_, i) => i !== index) };

    const previous = board.elements[index];
    const element = { key: event.eventId, command, order };
    // Written steps are kept. A reused ID adds the next line under the last one, and only a repeat of the same line replaces it.
    const next = !previous || (isWritten(command) && isWritten(previous.command) && contentOf(command) !== contentOf(previous.command));
    if (next) return { ...updated, elements: [...board.elements, element] };
    if (previous.command.kind === command.kind) element.key = previous.key;
    return { ...updated, elements: board.elements.map((entry, i) => (i === index ? element : entry)) };
}

export function applyClassroomMessage(
    board: ClassroomBoard,
    message: unknown,
    { sessionId, offsetMs, coding = false }: { sessionId: string; offsetMs: number; coding?: boolean },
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

        const read = parseCommands(call.arguments, coding);
        if (!read?.commands.length || (coding && read.commands.length !== 1)) {
            next = { ...next, status: 'invalid' };
            continue;
        }
        const { commands, skipped } = read;
        if (next.events.length + commands.length > MAX_CLASSROOM_EVENTS) {
            next = { ...next, status: 'limit' };
            continue;
        }
        const recentEvents = next.events.filter(event => event.offsetMs > offsetMs - 1000);
        if (recentEvents.length + commands.length > MAX_COMMANDS_PER_SECOND) {
            next = { ...next, status: 'throttled' };
            continue;
        }

        let drawn = next;
        commands.forEach((command, order) => {
            drawn = applyClassroomEvent(drawn, {
                schemaVersion: CLASSROOM_SCHEMA_VERSION,
                eventId: crypto.randomUUID(),
                sessionId,
                sequence: drawn.events.length + 1,
                offsetMs,
                source: 'assistant',
                toolCallId: id,
                command,
            }, order);
        });
        next = drawn.elements.length > MAX_BOARD_ELEMENTS ? { ...next, status: 'full' } : skipped ? { ...drawn, status: 'invalid' } : drawn;
    }
    return next;
}
