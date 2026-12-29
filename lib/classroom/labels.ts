import { BOARD_HEIGHT, BOARD_WIDTH } from './limits';
import type { Point } from './schemas';

const superscripts: Record<string, string> = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻', '+': '⁺', n: 'ⁿ', x: 'ˣ' };

/** Plain labels have no maths typesetting, so typed notation becomes real symbols: "x^2" reads x². */
export function prettyText(text: string) {
    return text
        .replace(/\\\(|\\\)|\$(?!\d)/g, '')
        .replace(/\^\{?([-+]?[\dnx]+)\}?/g, (_, power: string) => power.split('').map(symbol => superscripts[symbol]).join(''))
        .replace(/\\?\bsqrt\b/g, '√').replace(/\\?\bpi\b/g, 'π').replace(/\\?\btheta\b/g, 'θ')
        .replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/\s\*\s/g, ' × ')
        .trim();
}

export interface Label { key: string; x: number; y: number; text: string; size: number }
export interface PlacedLabel { x: number; y: number; size: number; lines: string[] }

/** The display type is wide. This is a slightly generous average, so a box never comes out too small. */
const CHARACTER = 0.68;
const LINE = 1.15;
const EDGE = 2;
const WIDEST = 72;

function breakLines(text: string, asked: number) {
    let size = asked;
    if (text.length * size * CHARACTER > WIDEST) size = Math.min(size, 5);
    for (;; size -= 0.5) {
        const lines: string[] = [];
        for (const word of text.split(/\s+/)) {
            const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
            if (lines.length && joined.length * size * CHARACTER <= WIDEST) lines[lines.length - 1] = joined;
            else lines.push(word);
        }
        const width = Math.max(...lines.map(line => line.length)) * size * CHARACTER;
        if ((width <= WIDEST && lines.length <= 3) || size <= 2.5) return { size, lines, width, height: lines.length * size * LINE };
    }
}

/**
 * Keeps every label whole and readable: long ones wrap, all of them stay inside the board,
 * and each moves the shortest distance that frees it from lines and other labels.
 */
export function placeLabels(labels: Label[], strokes: Point[]): Map<string, PlacedLabel> {
    const placed = new Map<string, PlacedLabel>();
    const boxes: { x: number; y: number; w: number; h: number }[] = [];

    for (const label of labels) {
        const { size, lines, width: w, height: h } = breakLines(prettyText(label.text), label.size);
        const inside = (value: number, half: number, length: number) => Math.min(length - EDGE - half, Math.max(EDGE + half, value));
        let best = { x: 0, y: 0, cost: Infinity };
        for (let distance = 0; distance <= 45 && best.cost > distance; distance += 3) {
            for (let turn = 0; turn < (distance ? 16 : 1); turn++) {
                const angle = (turn / 16) * Math.PI * 2;
                const x = inside(label.x + Math.cos(angle) * distance, w / 2, BOARD_WIDTH);
                const y = inside(label.y + Math.sin(angle) * distance, h / 2, BOARD_HEIGHT);
                const crossed = strokes.filter(([sx, sy]) => Math.abs(sx - x) < w / 2 + 0.8 && Math.abs(sy - y) < h / 2 + 0.8).length;
                const covered = boxes.reduce((sum, box) => sum
                    + Math.max(0, (w + box.w) / 2 + 1 - Math.abs(box.x - x)) * Math.max(0, (h + box.h) / 2 + 0.5 - Math.abs(box.y - y)), 0);
                const cost = distance + crossed * 8 + covered * 6;
                if (cost < best.cost) best = { x, y, cost };
            }
        }
        boxes.push({ x: best.x, y: best.y, w, h });
        placed.set(label.key, { x: best.x, y: best.y, size, lines });
    }
    return placed;
}
