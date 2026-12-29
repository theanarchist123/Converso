'use client';

import { memo, useLayoutEffect, useRef } from 'react';
import type { BoardElement } from '@/lib/classroom/board';
import { renderFormula } from '@/lib/classroom/formula';
import { prettyText } from '@/lib/classroom/labels';
import type { WrittenCommand } from '@/lib/classroom/schemas';

export type WrittenElement = BoardElement & { command: WrittenCommand };

const LARGEST = 34;
const SMALLEST = 11;

const Line = memo(function Line({ command }: { command: WrittenCommand }) {
    if (command.kind === 'note') return <p className="break-words font-semibold leading-snug">{prettyText(command.text)}</p>;
    const markup = renderFormula(command.latex);
    return (
        <>
            {command.label && <p className="text-[0.62em] font-semibold leading-tight text-[var(--accent)]">{command.label}</p>}
            {markup
                ? <div className="mt-[0.15em] [&_.katex-display>.katex]:!text-left [&_.katex-display]:!m-0 [&_.katex]:!text-[1.05em]" dangerouslySetInnerHTML={{ __html: markup }} />
                : <code className="block whitespace-pre-wrap break-all text-[0.7em]">{command.latex}</code>}
        </>
    );
});

/** Written lines share the space they have: the type shrinks and splits into columns before anything can run off the board. */
export default function BoardWriting({ elements }: { elements: WrittenElement[] }) {
    const list = useRef<HTMLUListElement>(null);

    useLayoutEffect(() => {
        const node = list.current;
        const room = node?.parentElement;
        if (!node || !room) return;
        const fit = () => {
            const most = Math.min(3, elements.length, Math.max(1, Math.floor(room.clientWidth / 145)));
            for (let size = LARGEST; size >= SMALLEST; size -= size > 20 ? 2 : 1) {
                for (let columns = 1; columns <= most; columns++) {
                    node.style.fontSize = `${size}px`;
                    node.style.columnCount = String(columns);
                    const wide = [...node.children].some(child => child.scrollWidth > child.clientWidth + 1);
                    if (!wide && node.offsetHeight <= room.clientHeight) return;
                }
            }
            // Nothing fits, so keep it readable and let the board scroll inside its frame.
            node.style.fontSize = '14px';
            node.style.columnCount = '1';
            room.scrollTop = room.scrollHeight; // the newest step
        };
        fit();
        // The maths typeface can arrive after the first formula.
        let current = true;
        void document.fonts.ready.then(() => { if (current) fit(); });
        const watch = new ResizeObserver(fit);
        watch.observe(room);
        return () => { current = false; watch.disconnect(); };
    }, [elements]);

    return (
        <div className="size-full min-h-0 overflow-auto">
            <ul ref={list} className="gap-[1.6em]">
                {elements.map(({ key, command, order }) => (
                    <li key={key} className="settle break-inside-avoid pb-[0.7em]" style={{ '--d': `${Math.min(order, 8) * 0.2}s` } as React.CSSProperties}>
                        <Line command={command} />
                    </li>
                ))}
            </ul>
        </div>
    );
}
