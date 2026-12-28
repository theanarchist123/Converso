'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Play, Search } from 'lucide-react';
import Sheet from '@/components/app/Sheet';
import Voiceprint from '@/components/brand/Voiceprint';
import { monthOf, plural, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { SessionTranscript } from '@/lib/actions/session.actions';

type Session = SessionTranscript & { subject?: string | null };
type Sort = 'newest' | 'oldest' | 'companion';

const SessionHistory = () => {
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<Session | null>(null);
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState<Sort>('newest');

    useEffect(() => {
        const load = async () => {
            try {
                const response = await fetch('/api/session/history');
                if (response.ok) setSessions(await response.json());
            } catch (error) {
                console.error('Error fetching sessions:', error);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const needle = search.toLowerCase();
    const shown = sessions
        .filter(session => session.companion_name?.toLowerCase().includes(needle)
            || session.messages.some(message => message.content.toLowerCase().includes(needle)))
        .sort((a, b) => sort === 'companion'
            ? (a.companion_name || '').localeCompare(b.companion_name || '')
            : (sort === 'newest' ? -1 : 1) * (Date.parse(a.created_at) - Date.parse(b.created_at)));

    // Consecutive sessions share a heading: the month, or the companion when sorted by name.
    const groups: { title: string; items: Session[] }[] = [];
    for (const session of shown) {
        const title = sort === 'companion' ? session.companion_name || 'Unknown' : monthOf(session.created_at);
        const last = groups.at(-1);
        if (last?.title === title) last.items.push(session);
        else groups.push({ title, items: [session] });
    }

    const messageCount = sessions.reduce((sum, session) => sum + session.messages.length, 0);

    return (
        <main className="page">
            <h1 className="page-title">Session history</h1>
            <p role="status" className="mt-3 text-muted-foreground">
                {loading ? 'Loading your sessions…' : `${plural(sessions.length, 'session')}, ${plural(messageCount, 'message')}`}
            </p>

            {sessions.length > 0 && (
                <div className="mt-8 flex flex-wrap gap-3">
                    <label className="relative block min-w-0 flex-1 basis-64">
                        <span className="sr-only">Search sessions</span>
                        <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        <input type="search" value={search} onChange={e => setSearch(e.target.value)}
                            placeholder="Search by companion or anything said" className="field !rounded-full !pl-11" />
                    </label>
                    <label className="block">
                        <span className="sr-only">Sort sessions</span>
                        <select value={sort} onChange={e => setSort(e.target.value as Sort)} className="field !rounded-full !bg-card">
                            <option value="newest">Newest first</option>
                            <option value="oldest">Oldest first</option>
                            <option value="companion">By companion</option>
                        </select>
                    </label>
                </div>
            )}

            {!loading && shown.length === 0 && (
                <div className="mt-8 border-y py-20 text-center">
                    <h2 className="section-title">{sessions.length ? 'No sessions match' : 'Nothing recorded yet'}</h2>
                    <p className="mt-3 text-muted-foreground">
                        {sessions.length ? 'Try a shorter search.' : 'Your conversations are saved here after each lesson.'}
                    </p>
                    {!sessions.length && <Link href="/companions" className="btn btn-main mt-6">Start a lesson</Link>}
                </div>
            )}

            {groups.map((group, groupIndex) => (
                <section key={`${group.title}-${groupIndex}`} className="mt-12 grid gap-x-10 gap-y-3 lg:grid-cols-[14rem_minmax(0,1fr)]">
                    <h2 className="font-wide text-xl lg:sticky lg:top-24 lg:self-start lg:pt-5">{group.title}</h2>
                    <ul className="border-t">
                        {group.items.map(session => (
                            <li key={session.id} className="flex items-center gap-3 border-b">
                                <button type="button" onClick={() => setSelected(session)}
                                    className="group flex min-w-0 flex-1 items-center gap-4 py-4 text-left transition-colors hover:bg-card sm:px-3">
                                    <Voiceprint seed={session.companion_name || session.id} subject={session.subject} rings={6}
                                        className="size-12 shrink-0 transition-transform duration-500 group-hover:rotate-90" />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex flex-wrap items-baseline gap-x-3">
                                            <span className="font-semibold">{session.companion_name}</span>
                                            <span className="text-[0.95rem] text-muted-foreground">
                                                {timeAgo(session.created_at)} · {plural(session.messages.length, 'message')}
                                            </span>
                                        </span>
                                        <span className="block truncate text-muted-foreground">
                                            {session.messages.at(-1)?.content ?? 'No messages in this session'}
                                        </span>
                                    </span>
                                </button>
                                <Link href={`/companions/${session.companion_id}?continue=true`} className="btn btn-line max-sm:btn-icon"
                                    aria-label={`Continue with ${session.companion_name}`}>
                                    <Play className="size-4" fill="currentColor" aria-hidden="true" />
                                    <span className="max-sm:hidden">Continue</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}

            <Sheet open={selected !== null} onClose={() => setSelected(null)}
                title={selected?.companion_name ?? 'Session'}
                description={selected ? `${timeAgo(selected.created_at)}, ${plural(selected.messages.length, 'message')}` : ''}
                footer={selected && (
                    <Link href={`/companions/${selected.companion_id}?continue=true`} className="btn btn-main">
                        <Play className="size-4" fill="currentColor" aria-hidden="true" />Continue this conversation
                    </Link>
                )}>
                <ol className="grid gap-3">
                    {selected?.messages.map((message, index) => {
                        const mine = message.role === 'user';
                        const newSpeaker = selected.messages[index - 1]?.role !== message.role;
                        return (
                            <li key={index} className={cn('max-w-[85%]', mine && 'justify-self-end text-right', newSpeaker && index > 0 && 'mt-3')}>
                                {newSpeaker && <p className="mb-1 text-[0.95rem] font-semibold text-muted-foreground">{mine ? 'You' : selected.companion_name}</p>}
                                <p className={cn('inline-block whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-left',
                                    mine ? 'bg-primary text-primary-foreground' : 'bg-secondary')}>{message.content}</p>
                            </li>
                        );
                    })}
                </ol>
            </Sheet>
        </main>
    );
};

export default SessionHistory;
