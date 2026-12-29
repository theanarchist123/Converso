'use client';

import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { BoardElement } from '@/lib/classroom/board';
import { compileExpression } from '@/lib/classroom/expression';
import { BOARD_HEIGHT, BOARD_WIDTH } from '@/lib/classroom/limits';
import type { DrawnCommand, PlotCommand, Point } from '@/lib/classroom/schemas';

export type DrawnElement = BoardElement & { command: DrawnCommand };

const EASE = [0.16, 1, 0.3, 1] as const;
const SAMPLES = 160;
const GRAPH = { left: 10, right: BOARD_WIDTH - 6, top: 6, bottom: BOARD_HEIGHT - 8 };
const fontSizes = { small: 5, medium: 7, large: 13 };

interface Graph { xMin: number; xMax: number; yMin: number; yMax: number }

const round = (value: number) => Math.round(value * 100) / 100;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** One pair of axes that fits every plot on the board. */
function measureGraph(plots: PlotCommand[]): Graph | null {
    if (!plots.length) return null;
    let xMin = Math.min(...plots.map(plot => plot.xMin ?? Infinity));
    let xMax = Math.max(...plots.map(plot => plot.xMax ?? -Infinity));
    if (!Number.isFinite(xMin)) xMin = Math.min(-5, xMax - 10);
    if (!Number.isFinite(xMax)) xMax = Math.max(5, xMin + 10);
    if (xMax <= xMin) xMax = xMin + 1;

    const given = plots.filter(plot => plot.yMin !== undefined && plot.yMax !== undefined && plot.yMax > plot.yMin);
    if (given.length) return { xMin, xMax, yMin: Math.min(...given.map(plot => plot.yMin!)), yMax: Math.max(...given.map(plot => plot.yMax!)) };

    const values = plots.flatMap(plot => {
        const f = compileExpression(plot.expression)!;
        return Array.from({ length: SAMPLES }, (_, i) => f(xMin + ((xMax - xMin) * i) / (SAMPLES - 1))).filter(Number.isFinite);
    }).sort((a, b) => a - b);
    if (!values.length) return { xMin, xMax, yMin: -5, yMax: 5 };
    // Ignore the far tails, so tan(x) or 1/x does not flatten everything else.
    const low = Math.min(0, values[Math.floor(values.length * 0.04)]);
    const high = Math.max(0, values[Math.ceil(values.length * 0.96) - 1]);
    const pad = (high - low || 2) * 0.12;
    return { xMin, xMax, yMin: low - pad, yMax: high + pad };
}

const toBoard = (graph: Graph, [x, y]: Point): Point => [
    GRAPH.left + ((x - graph.xMin) / (graph.xMax - graph.xMin)) * (GRAPH.right - GRAPH.left),
    GRAPH.bottom - ((y - graph.yMin) / (graph.yMax - graph.yMin)) * (GRAPH.bottom - GRAPH.top),
];

const pathOf = (points: Point[], closed = false) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${round(x)} ${round(y)}`).join(' ') + (closed ? ' Z' : '');

function plotPath(plot: PlotCommand, graph: Graph) {
    const f = compileExpression(plot.expression)!;
    const from = plot.xMin ?? graph.xMin;
    const to = plot.xMax ?? graph.xMax;
    const span = graph.yMax - graph.yMin;
    let path = '';
    let pen = false;
    for (let i = 0; i <= SAMPLES; i++) {
        const x = from + ((to - from) * i) / SAMPLES;
        const y = f(x);
        const visible = Number.isFinite(y) && y > graph.yMin - span && y < graph.yMax + span;
        if (visible) {
            const [px, py] = toBoard(graph, [x, y]);
            path += `${pen ? 'L' : 'M'}${round(px)} ${round(py)} `;
        }
        pen = visible;
    }
    return path;
}

function shadePath(plot: PlotCommand, graph: Graph) {
    if (plot.shadeFrom === undefined || plot.shadeTo === undefined) return null;
    const f = compileExpression(plot.expression)!;
    const from = clamp(Math.min(plot.shadeFrom, plot.shadeTo), graph.xMin, graph.xMax);
    const to = clamp(Math.max(plot.shadeFrom, plot.shadeTo), graph.xMin, graph.xMax);
    const curve = Array.from({ length: 61 }, (_, i): Point => {
        const x = from + ((to - from) * i) / 60;
        const y = f(x);
        return [x, Number.isFinite(y) ? clamp(y, graph.yMin, graph.yMax) : 0];
    });
    const base = clamp(0, graph.yMin, graph.yMax);
    return pathOf([[from, base] as Point, ...curve, [to, base] as Point].map(point => toBoard(graph, point)), true);
}

function ticks(min: number, max: number) {
    const rough = (max - min) / 6;
    const size = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 5, 10].map(n => n * size).find(n => n >= rough)!;
    const list: number[] = [];
    for (let i = Math.ceil(min / step); i * step <= max && list.length < 20; i++) if (i !== 0) list.push(Number((i * step).toPrecision(6)));
    return list;
}

function Axes({ graph }: { graph: Graph }) {
    const [ox, oy] = toBoard(graph, [clamp(0, graph.xMin, graph.xMax), clamp(0, graph.yMin, graph.yMax)]);
    return (
        <g stroke="#fff" strokeOpacity={0.6} strokeWidth={0.5} fontSize={3.8} fill="#fff">
            <path d={`M${GRAPH.left} ${oy}H${GRAPH.right} M${ox} ${GRAPH.bottom}V${GRAPH.top}`} />
            {ticks(graph.xMin, graph.xMax).map(x => {
                const [px] = toBoard(graph, [x, 0]);
                return <g key={x}><path d={`M${px} ${oy - 1}V${oy + 1}`} /><text x={px} y={oy + 5.4} textAnchor="middle" stroke="none" fillOpacity={0.75}>{x}</text></g>;
            })}
            {ticks(graph.yMin, graph.yMax).map(y => {
                const [, py] = toBoard(graph, [0, y]);
                return <g key={y}><path d={`M${ox - 1} ${py}H${ox + 1}`} /><text x={ox - 2} y={py + 1.3} textAnchor="end" stroke="none" fillOpacity={0.75}>{y}</text></g>;
            })}
        </g>
    );
}

/** Shapes are drawn stroke by stroke, and glide when the tutor sends the same one with new points. */
function Shape({ element: { command, order }, graph, colors }: { element: DrawnElement; graph: Graph | null; colors: Record<string, string> }) {
    const still = useReducedMotion();
    const time = (duration: number, extra = 0) => (still ? { duration: 0 } : { duration, delay: Math.min(order, 8) * 0.35 + extra, ease: EASE });
    const color = colors[command.color ?? (command.kind === 'plot' ? 'accent' : 'white')];
    const place = (point: Point): Point => {
        const [x, y] = graph && 'onGraph' in command && command.onGraph ? toBoard(graph, point) : point;
        return [clamp(x, 0, BOARD_WIDTH), clamp(y, 0, BOARD_HEIGHT)];
    };
    const line = { stroke: color, strokeWidth: 1.1, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
    const dashed = 'dashed' in command && command.dashed;
    // A dashed line fades in, because drawing it on would use up its dashes.
    const hidden = dashed ? { opacity: 0 } : { pathLength: 0, opacity: 0 };
    const drawn = dashed ? { opacity: 1 } : { pathLength: 1, opacity: 1 };
    const dash = dashed ? { strokeDasharray: '2.5 2.5' } : {};
    const appear = { ...time(0.9), opacity: time(0.15) };

    if (command.kind === 'text') {
        const [x, y] = place([command.x, command.y]);
        const size = fontSizes[command.size ?? 'medium'];
        return (
            <motion.text initial={{ opacity: 0, x, y }} animate={{ opacity: 1, x, y }} transition={time(0.5)} textAnchor="middle" dominantBaseline="central"
                fontSize={size} fill={color} stroke={command.color === 'black' ? 'none' : 'var(--board)'} strokeWidth={size * 0.22} paintOrder="stroke" strokeLinejoin="round" className="font-wide">
                {command.text}
            </motion.text>
        );
    }
    if (command.kind === 'plot') {
        if (!graph) return null;
        const shade = shadePath(command, graph);
        return (
            <g clipPath="url(#board-graph)">
                {shade && <motion.path d={shade} fill={color} initial={{ opacity: 0 }} animate={{ opacity: 0.35 }} transition={time(0.8, 0.6)} />}
                <motion.path d={plotPath(command, graph)} fill="none" {...line} {...dash} initial={hidden} animate={drawn} transition={{ ...time(1.4), opacity: time(0.15) }} />
            </g>
        );
    }
    if (command.kind === 'circle') {
        const [cx, cy] = place([command.x, command.y]);
        const scale = graph && command.onGraph ? (GRAPH.right - GRAPH.left) / (graph.xMax - graph.xMin) : 1;
        const r = Math.min(command.r * scale, BOARD_WIDTH / 2);
        return (
            <motion.circle {...line} {...dash} fill={command.filled ? color : 'none'} initial={{ ...hidden, cx, cy, r, fillOpacity: 0 }}
                animate={{ ...drawn, cx, cy, r, fillOpacity: command.filled ? 0.9 : 0 }} transition={{ ...appear, fillOpacity: time(0.5, 0.5) }} />
        );
    }
    const points = command.points.map(place);
    const closed = command.kind === 'polygon';
    const d = pathOf(points, closed);
    const filled = closed && command.filled;
    let head = '';
    if (command.kind === 'arrow') {
        const [[ax, ay], [bx, by]] = points.slice(-2);
        const angle = Math.atan2(by - ay, bx - ax);
        const wing = (turn: number): Point => [bx - 4.5 * Math.cos(angle + turn), by - 4.5 * Math.sin(angle + turn)];
        head = pathOf([wing(0.45), [bx, by], wing(-0.45)]);
    }
    return (
        <>
            {/* A different number of points cannot glide, so it is drawn again. */}
            <motion.path key={points.length} {...line} {...dash} fill={filled ? color : 'none'} initial={{ ...hidden, d, fillOpacity: 0 }}
                animate={{ ...drawn, d, fillOpacity: filled ? 0.9 : 0 }} transition={{ ...appear, fillOpacity: time(0.5, 0.5) }} />
            {head && <motion.path fill="none" {...line} initial={{ opacity: 0, d: head }} animate={{ opacity: 1, d: head }} transition={{ ...time(0.9), opacity: time(0.2, 0.5) }} />}
        </>
    );
}

export default function BoardDrawing({ elements, accent }: { elements: DrawnElement[]; accent: string }) {
    const graph = useMemo(() => measureGraph(elements.flatMap(({ command }) => (command.kind === 'plot' ? [command] : []))), [elements]);
    const colors = { white: '#ffffff', accent, gray: '#9d97a6', red: '#ff7a85', blue: '#68b8ff', green: '#52d6a0', black: '#120f0c' };
    const labels = elements.flatMap(({ command }) => (command.kind === 'text' ? [command.text] : command.kind === 'plot' ? [`graph of ${command.expression}`] : []));
    // Words go last, so a filled shape never covers its own label.
    const layered = [...elements].sort((a, b) => Number(a.command.kind === 'text') - Number(b.command.kind === 'text'));

    return (
        <svg viewBox={`-2 -2 ${BOARD_WIDTH + 4} ${BOARD_HEIGHT + 4}`} className="size-full" role="img"
            aria-label={labels.length ? `Diagram with ${labels.join(', ')}` : 'Diagram'}>
            <clipPath id="board-graph"><rect x={GRAPH.left} y={GRAPH.top} width={GRAPH.right - GRAPH.left} height={GRAPH.bottom - GRAPH.top} /></clipPath>
            {graph && <Axes graph={graph} />}
            {layered.map(element => <Shape key={element.key} element={element} graph={graph} colors={colors} />)}
        </svg>
    );
}
