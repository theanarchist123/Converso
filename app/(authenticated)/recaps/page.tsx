'use client';

import { useState, useEffect, type CSSProperties } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { getUserRecaps } from '@/lib/actions/session.actions';
import SessionRecapModal from '@/components/SessionRecapModal';
import Voiceprint from '@/components/brand/Voiceprint';
import { plural, timeAgo } from '@/lib/format';
import { subjectLook } from '@/lib/subjects';
import type { SessionRecap } from '@/types/messages';

const RecapsPage = () => {
    const [recaps, setRecaps] = useState<SessionRecap[]>([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<SessionRecap | null>(null);
    const [search, setSearch] = useState('');
    const [subject, setSubject] = useState('all');

    useEffect(() => {
        getUserRecaps()
            .then(setRecaps)
            .catch(error => console.error('Error fetching recaps:', error))
            .finally(() => setLoading(false));
    }, []);

    const needle = search.toLowerCase();
    const filtered = recaps.filter(recap =>
        [recap.topic, recap.companion_name, recap.summary].some(text => text?.toLowerCase().includes(needle))
        && (subject === 'all' || recap.subject.toLowerCase() === subject));
    const subjects = Array.from(new Set(recaps.map(recap => recap.subject.toLowerCase())));

    return (
        <main className="page">
            <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                    <h1 className="page-title">Recaps</h1>
                    <p role="status" className="mt-3 text-muted-foreground">
                        {loading ? 'Loading your recaps…' : `${plural(filtered.length, 'recap')}${filtered.length === recaps.length ? '' : ` of ${recaps.length}`}`}
                    </p>
                </div>
                <label className="relative block w-full sm:w-[340px]">
                    <span className="sr-only">Search recaps</span>
                    <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <input type="search" value={search} onChange={e => setSearch(e.target.value)}
                        placeholder="Search topic or content" className="field !rounded-full !pl-11" />
                </label>
            </div>

            {subjects.length > 1 && (
                <div role="group" aria-label="Filter by subject" className="no-scrollbar mt-8 flex gap-2 overflow-x-auto p-1">
                    {['all', ...subjects].map(key => (
                        <button key={key} type="button" className="chip" aria-pressed={subject === key} onClick={() => setSubject(key)}
                            style={key === 'all' ? undefined : { '--c': subjectLook(key).color, '--c-ink': '#17111d' } as CSSProperties}>
                            {key === 'all' ? 'All' : subjectLook(key).label}
                        </button>
                    ))}
                </div>
            )}

            {!loading && filtered.length === 0 ? (
                <div className="mt-8 border-y py-20 text-center">
                    <h2 className="section-title">{recaps.length ? 'No matching recaps' : 'No recaps yet'}</h2>
                    <p className="mt-3 text-muted-foreground">
                        {recaps.length ? 'Try a different search or subject.' : 'Finish a lesson and its recap appears here.'}
                    </p>
                    {!recaps.length && <Link href="/companions" className="btn btn-main mt-6">Start a lesson</Link>}
                </div>
            ) : (
                <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filtered.map(recap => {
                        const look = subjectLook(recap.subject);
                        return (
                            <li key={recap.id} className="flex">
                                <button type="button" onClick={() => setSelected(recap)}
                                    className="group flex w-full min-w-0 flex-col overflow-hidden rounded-md border bg-card text-left transition-colors hover:border-foreground">
                                    <span className="sleeve block !rounded-none p-5" style={{ '--c': look.color } as CSSProperties}>
                                        <span className="absolute -right-8 -top-10 w-36" aria-hidden="true">
                                            <Voiceprint seed={recap.companion_name + recap.topic} subject={recap.subject} rings={7} className="sleeve-disc block w-full" />
                                        </span>
                                        <span className="relative block pr-20 text-[0.95rem] font-semibold">{look.label}</span>
                                        <span className="font-wide relative mt-6 line-clamp-2 min-h-[2.2em] pr-12 text-2xl leading-[1.1]">{recap.topic}</span>
                                    </span>
                                    <span className="flex flex-1 flex-col gap-4 p-5">
                                        <span className="line-clamp-3 text-muted-foreground">{recap.bullet_points[0] ?? recap.summary}</span>
                                        <span className="mt-auto flex justify-between gap-3 text-[0.95rem]">
                                            <span className="truncate font-semibold">{recap.companion_name}</span>
                                            <span className="shrink-0 text-muted-foreground">{timeAgo(recap.created_at)}</span>
                                        </span>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            <SessionRecapModal isOpen={selected !== null} onClose={() => setSelected(null)} recap={selected}
                companionName={selected?.companion_name || ''} subject={selected?.subject || ''} />
        </main>
    );
};

export default RecapsPage;
