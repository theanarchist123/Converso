'use client'

import { useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import Voiceprint from "@/components/brand/Voiceprint";
import { subjectLook, subjectLooks } from "@/lib/subjects";
import { cn } from "@/lib/utils";

/** Starts a new companion from the home page: the record is pressed from whatever is typed. */
const Cta = () => {
    const router = useRouter();
    const [topic, setTopic] = useState('');
    const [subject, setSubject] = useState('');

    const start = (event: FormEvent) => {
        event.preventDefault();
        const query = new URLSearchParams();
        if (topic.trim()) query.set('topic', topic.trim());
        if (subject) query.set('subject', subject);
        router.push(`/companions/new${query.size ? `?${query}` : ''}`);
    };

    return (
        <aside className="sleeve flex flex-col p-6 transition-[background-color] duration-500" style={{ '--c': subjectLook(subject).color } as CSSProperties}>
            <h2 className="font-wide text-4xl leading-none">Press a new one</h2>
            {/* Takes whatever height the list beside it leaves, and the record grows to fill it. */}
            <div className="relative my-5 min-h-56 flex-1 [container-type:size]">
                <div className="absolute left-1/2 top-1/2 size-[min(100cqw,100cqh)] -translate-x-1/2 -translate-y-1/2">
                    <div className="spin-slow size-full [animation-duration:40s]">
                        <Voiceprint seed={topic.trim() || 'press a new one'} subject={subject} className="block size-full" />
                    </div>
                </div>
            </div>
            <form onSubmit={start}>
                <label htmlFor="new-topic" className="font-semibold">What do you want to learn?</label>
                <input id="new-topic" value={topic} onChange={event => setTopic(event.target.value)} autoComplete="off" placeholder="Black holes"
                    className="mt-1 w-full border-b-2 border-[#17111d] bg-transparent py-2 text-2xl font-semibold text-[#17111d] placeholder:text-[#17111d]/50 focus:outline-none focus-visible:border-b-4" />
                <div role="group" aria-label="Subject" className="mt-4 flex flex-wrap gap-1.5">
                    {Object.entries(subjectLooks).map(([key, look]) => (
                        <button key={key} type="button" aria-pressed={subject === key} onClick={() => setSubject(subject === key ? '' : key)}
                            className={cn('min-h-10 rounded-full border border-[#17111d] px-3.5 text-[0.95rem] font-semibold transition-colors',
                                subject === key ? 'bg-[#17111d] text-white' : 'hover:bg-[#17111d]/15')}>
                            {look.label}
                        </button>
                    ))}
                </div>
                <button type="submit" className="btn btn-lg btn-ink mt-5 w-full">Continue <ArrowRight className="size-5" aria-hidden="true" /></button>
            </form>
        </aside>
    );
};

export default Cta;
