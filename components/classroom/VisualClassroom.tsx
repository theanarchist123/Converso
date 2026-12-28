'use client';

import { memo, useId, type ReactNode } from 'react';
import type { ClassroomBoard } from '@/lib/classroom/board';
import type { FormulaCommand } from '@/lib/classroom/schemas';
import { renderFormula } from '@/lib/classroom/formula';
import CodeTerminal from './CodeTerminal';
import 'katex/dist/katex.min.css';

const FormulaCard = memo(function FormulaCard({ formula }: { formula: FormulaCommand }) {
    const labelId = useId();
    const markup = renderFormula(formula.latex);
    const label = formula.label ?? 'Equation';
    return (
        <section aria-labelledby={labelId} className="rounded-xl border border-white/15 bg-black/25 px-4 py-3">
            <h3 id={labelId} className="text-sm font-medium text-white/85">{label}</h3>
            {markup ? (
                <div tabIndex={0} role="group" aria-labelledby={labelId} className="overflow-x-auto text-lg text-white"
                    dangerouslySetInnerHTML={{ __html: markup }} />
            ) : (
                <div className="mt-2 text-sm">
                    <p className="text-amber-200">This equation could not be rendered.</p>
                    <code className="mt-2 block whitespace-pre-wrap break-all text-white/75">{formula.latex}</code>
                </div>
            )}
        </section>
    );
});

const boardStatus = {
    empty: 'Equations your tutor shares will appear here.',
    ready: '',
    invalid: 'A board update could not be displayed. You can keep talking with your tutor.',
    limit: 'This lesson’s board has reached its visual limit.',
    throttled: 'The tutor sent several equations quickly. The board will accept more updates shortly.',
};

interface VisualClassroomProps {
    name: string;
    subject: string;
    topic: string;
    tutorStatus: string;
    caption: string;
    captionPlaceholder: string;
    callError: string | null;
    accent: string;
    isSpeaking: boolean;
    board: ClassroomBoard;
    transcript?: ReactNode;
}

export default function VisualClassroom({
    name, subject, topic, tutorStatus, caption, captionPlaceholder, callError, accent, isSpeaking, board, transcript,
}: VisualClassroomProps) {
    return (
        <section aria-label="Visual classroom" className="absolute inset-x-0 bottom-0 top-16 z-10 overflow-y-auto px-4 pb-36 pt-3 text-white sm:pb-28 sm:pt-6">
            <div className="mx-auto max-w-6xl">
                <header className="mb-5">
                    <p className="text-sm capitalize text-white/65">{subject} · {name}</p>
                    <h1 className="mt-1 break-words text-2xl font-bold sm:text-3xl">{topic}</h1>
                </header>
                <div className="grid gap-4 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
                    {subject === 'coding' ? <CodeTerminal program={board.program} status={board.status} /> : (
                        <section aria-labelledby="classroom-board" className="frosted-dark min-h-[15rem] min-w-0 rounded-2xl border border-white/15 p-4 sm:min-h-[21rem] sm:p-6">
                            <h2 id="classroom-board" className="text-base font-semibold">Lesson board</h2>
                            <div role="status" className="mt-2 text-sm text-white/70">
                                {boardStatus[board.status]}
                            </div>
                            <div className="mt-4 grid gap-3">
                                {board.formulas.map(formula => <FormulaCard key={formula.elementId} formula={formula} />)}
                            </div>
                        </section>
                    )}
                    <section aria-labelledby="classroom-captions" className="frosted-dark min-w-0 self-start rounded-2xl border border-white/15 p-4 sm:p-6">
                        <h2 id="classroom-captions" className="text-base font-semibold">Live captions</h2>
                        <p className="mt-3 flex items-center gap-2 text-sm text-white/70">
                            <span aria-hidden="true" className="h-2 w-2 rounded-full motion-safe:transition-shadow"
                                style={{ background: isSpeaking ? accent : '#9ca3af', boxShadow: isSpeaking ? `0 0 12px ${accent}` : undefined }} />
                            {tutorStatus}
                        </p>
                        <p className="mt-3 break-words text-base leading-relaxed text-white/90">{caption || captionPlaceholder}</p>
                        {callError && <p role="alert" className="mt-3 text-sm text-red-300">{callError}</p>}
                        {transcript}
                    </section>
                </div>
            </div>
        </section>
    );
}
