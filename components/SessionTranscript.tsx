import { useEffect, useMemo, useRef } from 'react';
import { cn } from '@/lib/utils';
import type { SavedMessage } from '@/types/messages';

interface SessionTranscriptProps {
    messages: SavedMessage[];
    tutorName: string;
    userName: string;
    accent: string;
    className?: string;
}

export default function SessionTranscript({ messages, tutorName, userName, accent, className }: SessionTranscriptProps) {
    const scrollRef = useRef<HTMLDivElement>(null);
    // Vapi can finalize a single spoken turn in several chunks. Keep the saved messages intact.
    const turns = useMemo(() => {
        const result: SavedMessage[] = [];
        for (const message of messages) {
            const last = result.at(-1);
            if (last?.role === message.role) last.content += ` ${message.content}`;
            else result.push({ ...message });
        }
        return result;
    }, [messages]);

    useEffect(() => {
        const container = scrollRef.current;
        if (container) container.scrollTop = container.scrollHeight;
    }, [turns]);

    return (
        <div className={cn('flex min-h-0 flex-col', className)}>
            <h3 className="mb-3 shrink-0 text-sm font-semibold text-white">Live transcript</h3>
            <div ref={scrollRef} role="region" aria-label="Transcript messages" tabIndex={0}
                className="min-h-0 space-y-3 overflow-y-auto pr-1">
                {turns.length === 0 && <p className="text-sm text-white/65">The conversation will appear here during the call.</p>}
                {turns.map(({ role, content }, index) => {
                    const assistant = role === 'assistant';
                    return (
                        <div key={index} className={cn('flex', !assistant && 'justify-end')}>
                            <div className="max-w-[92%] break-words rounded-xl border-l-2 px-3 py-2 text-sm leading-relaxed text-white/90"
                                style={{
                                    backgroundColor: assistant ? `${accent}18` : 'rgba(255,255,255,0.08)',
                                    borderColor: assistant ? `${accent}66` : 'transparent',
                                }}>
                                <p className="mb-1 text-xs font-semibold text-white/70">{assistant ? tutorName : userName || 'You'}</p>
                                <p>{content}</p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
