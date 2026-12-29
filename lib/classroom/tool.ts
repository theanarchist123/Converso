import type { CreateFunctionToolDTO } from '@vapi-ai/web/dist/api';
import {
    BOARD_COLORS, BOARD_HEIGHT, BOARD_WIDTH, CODE_LANGUAGES, MAX_CODE_LENGTH, MAX_COMMANDS_PER_CALL, MAX_LABEL_LENGTH, MAX_LATEX_LENGTH, MAX_NOTE_LENGTH,
} from './limits';

export const CLASSROOM_TOOL_NAME = 'classroom_update';

const number = (description: string) => ({ type: 'number' as const, description });

export const classroomTool: CreateFunctionToolDTO = {
    type: 'function',
    async: true,
    function: {
        name: CLASSROOM_TOOL_NAME,
        description: 'Draw, write, move, erase or clear on the student’s board while you teach. This is the only way to change the board.',
        parameters: {
            type: 'object',
            required: ['commands'],
            properties: {
                commands: {
                    type: 'array',
                    description: `1 to ${MAX_COMMANDS_PER_CALL} commands, drawn in order.`,
                    items: {
                        type: 'object',
                        required: ['kind'],
                        properties: {
                            kind: {
                                type: 'string',
                                enum: ['clear', 'erase', 'line', 'arrow', 'polygon', 'circle', 'text', 'plot', 'formula', 'note'],
                                description: 'clear: wipe the whole board. erase: remove one elementId. line, arrow, polygon: need points. circle: needs x, y, r. text: a label in the drawing, needs x, y, text. plot: graph of a function, needs expression. formula: a written equation, needs latex. note: a short written line, needs text.',
                            },
                            elementId: { type: 'string', description: 'Needed for everything except clear. Short stable ID using letters, digits, hyphens or underscores. For a shape, sending the same ID again moves it to the new points. Give every formula and note its own new ID, such as step1, step2.' },
                            points: { type: 'string', description: `Pairs of x,y separated by spaces, for example "30,20 120,20 120,80". x runs 0 to ${BOARD_WIDTH} left to right, y runs 0 to ${BOARD_HEIGHT} top to bottom.` },
                            x: number('Centre x of a circle or text.'),
                            y: number('Centre y of a circle or text.'),
                            r: number('Circle radius.'),
                            text: { type: 'string', description: `Plain text. A text label is 1 to 4 words, such as "height" or "y = x²". A note can be a sentence, up to ${MAX_NOTE_LENGTH} characters.` },
                            size: { type: 'string', enum: ['small', 'medium', 'large'] },
                            color: { type: 'string', enum: [...BOARD_COLORS], description: 'Use accent for the part you are talking about, and black only for text on top of a filled shape.' },
                            filled: { type: 'boolean', description: 'Fill a polygon or circle.' },
                            dashed: { type: 'boolean' },
                            expression: { type: 'string', description: 'Function of x such as "x^2 - 2x" or "sin(x)". Axes are drawn for you.' },
                            xMin: number('Left end of the graph.'), xMax: number('Right end of the graph.'),
                            yMin: number('Optional bottom of the graph.'), yMax: number('Optional top of the graph.'),
                            shadeFrom: number('Shade the area under the plot from this x.'), shadeTo: number('Shade up to this x.'),
                            onGraph: { type: 'boolean', description: 'Read this shape’s coordinates in the graph’s own units, with y up, instead of board units.' },
                            revolve: { type: 'boolean', description: 'For a plot: turn the curve around the x axis and show the solid. Set shadeFrom and shadeTo to its ends.' },
                            latex: { type: 'string', description: `Canonical LaTeX, up to ${MAX_LATEX_LENGTH} characters, without math delimiters.` },
                            label: { type: 'string', description: 'Optional short name for a formula.' },
                        },
                    },
                },
            },
        },
    },
};

/** One lesson, step by step. It is shown to the tutor as a pattern to follow. */
export const boardExample = [
    {
        commands: [
            { kind: 'clear' },
            { kind: 'polygon', elementId: 'rect', points: '35,15 125,15 125,75 35,75' },
            { kind: 'text', elementId: 'width', x: 80, y: 84, text: '6' },
            { kind: 'text', elementId: 'height', x: 27, y: 45, text: '4' },
        ],
        say: 'Here is a rectangle, six across and four up. What is its area?',
    },
    {
        commands: [{ kind: 'line', elementId: 'cut', points: '35,15 125,75', color: 'accent' }],
        say: 'Right, twenty four. Now I cut it corner to corner.',
    },
    {
        commands: [
            { kind: 'erase', elementId: 'rect' },
            { kind: 'erase', elementId: 'cut' },
            { kind: 'polygon', elementId: 'half', points: '35,15 125,75 35,75', color: 'accent', filled: true },
            { kind: 'polygon', elementId: 'other', points: '35,15 125,15 125,75' },
            { kind: 'polygon', elementId: 'other', points: '45,8 135,8 135,68' },
        ],
        say: 'The two pieces are the same. So how much is one of them?',
    },
    {
        commands: [
            { kind: 'text', elementId: 'answer', x: 60, y: 60, text: '12', size: 'large', color: 'black' },
            { kind: 'formula', elementId: 'area', latex: 'A=\\frac{1}{2}bh', label: 'Area of a triangle' },
        ],
        say: 'Twelve, exactly half. That is the whole formula.',
    },
];

export const boardInstructions = `In Visual Classroom you teach on one fixed board, like a teacher at a whiteboard. Everything you want seen goes through classroom_update. Speaking about a picture does not draw it.
Keep the work: everything written stays on the board, and the writing shrinks by itself to make room. Add each new step of a solution under the earlier ones with its own new ID, and leave the earlier steps alone. Never clear or erase steps to make room, and never clear in the middle of a problem.
Clearing: clear only when the student asks, or when you start a completely different problem. When the student asks you to clear and write something again, send one call with clear first and then every line of it from the very beginning, not only the last step. Do this again in full each time they ask, even if you wrote it before.
Timing: each drawing appears as your voice reaches that point, so speak as if it is appearing now. Call the tool first, then explain what it shows, for example "Here is the curve" or "The first step is this". Never announce that you will write or draw something, and never say that you already did. One idea per call, followed by the sentences about that same idea.
Drawing: whenever an idea can be pictured, draw it instead of only describing it. That covers shapes, graphs, forces, circuits, cells, orbits, timelines, supply and demand curves, maps of ideas and sentence structure. Build the picture one step at a time: one call that adds or changes one thing, then one or two spoken sentences about that thing, then the next call. Do not draw the finished picture in one go. Move a piece by sending its ID again with new points.
Layout: the drawing area is ${BOARD_WIDTH} wide and ${BOARD_HEIGHT} high, with x to the right and y down. Keep shapes large and centred, stay at least 6 from the edges, and place each label beside its shape so nothing overlaps. Use accent for the part you are explaining. Use plot for any graph of a function, and onGraph for points, tangents and labels that belong to that graph. For a solid of revolution, first plot the curve, then send the same plot again with revolve set to true.
Labels: text is only for naming a part of the drawing in 1 to 4 words, placed beside that part and never on an axis or a line. Titles, sentences and explanations go in a note.
Writing: use formula for equations and note for short lines. If the student asks for a list or for all the steps, send every line in one call. Use canonical LaTeX only in the tool. Explain a calculation in a complete spoken sentence and define the symbols in ordinary language. Use the same numbers and labels in both channels.
Speech: everything outside the tool is read aloud exactly as written, so write it the way a person talks. Never put LaTeX, equations or symbols such as = + ^ / _ \\ $ # in it. Write "y equals x squared", "from x equals zero to x equals two" and "eight thirds".
The tool has no confirmation result, so avoid claiming the board updated successfully. Never read coordinates or IDs aloud. Never send executable content, URLs, or HTML.
Example of the pattern for the area of a triangle. Each step is one call and then what you say, waiting for the student after a question: ${boardExample.map((step, i) => `Step ${i + 1}, call ${JSON.stringify({ commands: step.commands })} and say "${step.say}"`).join(' ')}`;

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
