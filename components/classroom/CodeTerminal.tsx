import { useEffect, useState } from 'react';
import type { ClassroomBoard } from '@/lib/classroom/board';

function ProgramText({ source }: { source: string }) {
    const [visibleLength, setVisibleLength] = useState(0);

    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setVisibleLength(source.length);
            return;
        }

        const start = performance.now();
        const duration = Math.min(1600, Math.max(300, source.length * 8));
        let frame = requestAnimationFrame(reveal);
        function reveal(now: number) {
            const elapsed = Math.max(0, now - start);
            const length = Math.min(source.length, Math.floor(elapsed / duration * source.length));
            setVisibleLength(length);
            if (length < source.length) frame = requestAnimationFrame(reveal);
        }

        return () => cancelAnimationFrame(frame);
    }, [source]);

    const isWriting = visibleLength < source.length;
    return (
        <code>
            {source.slice(0, visibleLength)}
            {isWriting && <span aria-hidden="true" className="text-emerald-300">▍</span>}
        </code>
    );
}

const terminalStatus = {
    empty: '',
    ready: '',
    invalid: 'The code update could not be displayed.',
    full: '',
    limit: 'This session has reached its code update limit.',
    throttled: 'Updates arrived too quickly. Ask your tutor to show the program again.',
};

export default function CodeTerminal({ program, status }: Pick<ClassroomBoard, 'program' | 'status'>) {
    const code = program?.code;
    return (
        <section aria-labelledby="classroom-terminal"
            className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-[6px] border-[3px] border-white bg-[#0a0f12]">
            <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-white/10 bg-[#151e23] px-4 py-2">
                <div className="flex min-w-0 items-center gap-3">
                    <span aria-hidden="true" className="font-mono text-emerald-300">&gt;_</span>
                    <h2 id="classroom-terminal" className="text-sm font-semibold text-white">Terminal</h2>
                    {code?.label && <span className="truncate font-mono text-xs text-slate-300" title={code.label}>{code.label}</span>}
                </div>
                {code && <span className="font-mono text-xs text-emerald-200">{code.language}</span>}
            </header>
            {terminalStatus[status] && <p role="status" className="px-4 pt-3 text-sm text-amber-200">{terminalStatus[status]}</p>}
            {program ? (
                <pre key={program.eventId} tabIndex={0} aria-label="Tutor’s source code"
                    className="min-h-0 flex-1 overflow-auto px-4 py-4 font-mono text-sm leading-relaxed text-emerald-100 [tab-size:4] sm:px-5">
                    <ProgramText source={program.code.source} />
                </pre>
            ) : <p className="px-4 pt-4 font-mono text-sm text-slate-300">Ask your tutor to write a program.</p>}
        </section>
    );
}
