'use client';

import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { Eraser } from 'lucide-react';
import type { ClassroomBoard } from '@/lib/classroom/board';
import { cn } from '@/lib/utils';
import BoardDrawing, { type DrawnElement } from './BoardDrawing';
import BoardWriting, { type WrittenElement } from './BoardWriting';
import CodeTerminal from './CodeTerminal';
import 'katex/dist/katex.min.css';

const boardStatus = {
    empty: '',
    ready: '',
    invalid: 'Part of the last drawing could not be shown. Ask your tutor to try it again.',
    full: 'The board is full. Clear it to make room.',
    limit: 'This lesson has used up its drawings. You can keep talking.',
    throttled: 'Too much arrived at once. Ask your tutor to show that again.',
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
    onClear: () => void;
    transcript?: ReactNode;
}

/** A fixed board: drawings and writing share it, and it never grows. */
function LessonBoard({ board, accent, onClear }: Pick<VisualClassroomProps, 'board' | 'accent' | 'onClear'>) {
    const written = board.elements.filter((element): element is WrittenElement => element.command.kind === 'formula' || element.command.kind === 'note');
    const drawn = board.elements.filter((element): element is DrawnElement => !written.includes(element as WrittenElement));
    const both = written.length > 0 && drawn.length > 0;
    const problem = boardStatus[board.status];

    return (
        <section aria-label="Lesson board" className="relative h-full min-h-0 min-w-0 overflow-hidden rounded-[6px] border-[3px] border-white bg-[var(--board)]"
            style={{ '--board': '#120f0c', '--accent': accent } as CSSProperties}>
            {board.elements.length > 0 ? (
                <div className={cn('grid size-full gap-4 p-4 sm:gap-6 sm:p-7', both && (written.length > 6 ? 'grid-rows-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] xl:grid-rows-1'
                    : written.length > 3 ? 'grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:grid-rows-1'
                        : 'grid-rows-[minmax(0,1.7fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)] xl:grid-rows-1'))}>
                    {drawn.length > 0 && <div className="min-h-0 min-w-0"><BoardDrawing elements={drawn} accent={accent} /></div>}
                    {written.length > 0 && <div className={cn('min-h-0 min-w-0', both && written.length <= 3 && 'xl:pt-[12%]')}><BoardWriting elements={written} /></div>}
                </div>
            ) : (
                <p className="flex size-full items-center justify-center p-8 text-center text-lg text-white/65">
                    Ask your tutor to draw it, graph it or write it down.
                </p>
            )}
            <p role="status" className={cn(problem && 'absolute bottom-3 left-3 rounded-full bg-black/80 px-4 py-2 text-sm text-amber-200')}>{problem}</p>
            {board.elements.length > 0 && (
                <button type="button" onClick={onClear} aria-label="Clear the board" title="Clear the board"
                    className="btn btn-icon absolute bottom-3 right-3 border border-white/25 bg-black/60 text-white hover:border-white">
                    <Eraser className="size-4" aria-hidden="true" />
                </button>
            )}
        </section>
    );
}

export default function VisualClassroom({
    name, subject, topic, tutorStatus, caption, captionPlaceholder, callError, accent, isSpeaking, board, onClear, transcript,
}: VisualClassroomProps) {
    // Browsers fetch a typeface on first use and hide the text until it arrives. Fetch it before the first formula.
    useEffect(() => {
        for (const font of ['KaTeX_Main', 'italic 1em KaTeX_Math', 'KaTeX_Size1', 'KaTeX_Size2', 'KaTeX_Size3', 'KaTeX_AMS']) {
            void document.fonts.load(font.includes(' ') ? font : `1em ${font}`).catch(() => {});
        }
    }, []);

    return (
        <section aria-label="Visual classroom" className="absolute inset-x-0 bottom-24 top-[4.5rem] z-10 px-4 text-white sm:px-6">
            <div className="mx-auto flex h-full max-w-[1500px] flex-col gap-4">
                <header className="shrink-0">
                    <h1 className="font-wide truncate text-xl sm:text-3xl" title={topic}>{topic}</h1>
                    <p className="text-[0.95rem] text-white/70"><span className="capitalize">{subject}</span> with {name}</p>
                </header>
                <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1.7fr)_minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-1">
                    {subject === 'coding' ? <CodeTerminal program={board.program} status={board.status} /> : <LessonBoard board={board} accent={accent} onClear={onClear} />}
                    <section aria-label="Live captions" className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[6px] bg-black/35 p-4 lg:p-6">
                        <p className="flex shrink-0 items-center gap-2 text-[0.95rem] text-white/75">
                            <span aria-hidden="true" className="size-2 rounded-full" style={{ background: isSpeaking ? accent : '#9ca3af' }} />
                            {tutorStatus}
                        </p>
                        <p className={cn('mt-3 min-h-0 break-words text-lg font-semibold leading-snug lg:text-xl', transcript ? 'line-clamp-3 shrink-0' : 'overflow-y-auto')}>{caption || captionPlaceholder}</p>
                        {callError && <p role="alert" className="mt-3 shrink-0 text-red-300">{callError}</p>}
                        {transcript}
                    </section>
                </div>
            </div>
        </section>
    );
}
