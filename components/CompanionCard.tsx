'use client'

import { useState, useEffect, type CSSProperties } from 'react'
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bookmark, Play, Trash2 } from "lucide-react";
import { addBookmark, removeBookmark, deleteCompanion } from "@/lib/actions/companion.client";
import Voiceprint from "@/components/brand/Voiceprint";
import { subjectLook } from "@/lib/subjects";

interface CompanionCardProps {
    id: string;
    name: string;
    topic: string;
    subject: string;
    duration: number;
    bookmarked?: boolean;
}

const iconButton = "btn btn-icon border border-[#17111d]/30 text-[#17111d] hover:bg-[#17111d] hover:text-white";

const CompanionCard = ({ id, name, topic, subject, duration, bookmarked }: CompanionCardProps) => {
    const pathname = usePathname();
    const router = useRouter();
    const [isDeleted, setIsDeleted] = useState(false);
    const [hasPreviousSession, setHasPreviousSession] = useState(false);
    const look = subjectLook(subject);

    useEffect(() => {
        const checkPreviousSession = async () => {
            try {
                const response = await fetch(`/api/session/last?companionId=${id}`);
                const data = await response.json();
                setHasPreviousSession(data.hasHistory && data.messages && data.messages.length > 0);
            } catch { /* silent */ }
        };
        checkPreviousSession();
    }, [id]);

    if (isDeleted) return null;

    const toggleBookmark = async () => {
        try {
            await (bookmarked ? removeBookmark(id) : addBookmark(id, pathname));
            router.refresh();
        } catch { /* silent */ }
    };

    const handleDelete = async () => {
        if (confirm(`Delete ${name}? This cannot be undone.`)) {
            try {
                await deleteCompanion(id);
                setIsDeleted(true);
                router.refresh();
            } catch {
                alert('Could not delete the companion. Please try again.');
            }
        }
    };

    return (
        <article className="sleeve group flex min-h-[25rem] flex-col p-5" style={{ '--c': look.color } as CSSProperties}>
            <div className="relative flex items-center justify-between gap-3">
                <span className="text-[0.95rem] font-semibold">{look.label} · {duration} min</span>
                <div className="flex gap-2">
                    <button type="button" className={iconButton} onClick={toggleBookmark}
                        aria-pressed={!!bookmarked} aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark'}>
                        <Bookmark className="size-[18px]" fill={bookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
                    </button>
                    <button type="button" className={iconButton} onClick={handleDelete} aria-label={`Delete ${name}`}>
                        <Trash2 className="size-[18px]" aria-hidden="true" />
                    </button>
                </div>
            </div>

            {/* The record has its own band, so it never runs under the title. */}
            <div className="relative h-60">
                <span aria-hidden="true" className="pointer-events-none absolute -right-8 top-3 w-56">
                    <Voiceprint seed={name + topic} subject={subject} className="sleeve-disc block w-full" />
                </span>
            </div>

            <div className="relative mt-auto">
                <h2 className="font-wide break-words text-3xl leading-[1.05]">{name}</h2>
                <p className="mt-2 line-clamp-2 font-medium">{topic}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                    {hasPreviousSession ? (
                        <>
                            <Link href={`/companions/${id}?continue=true`} className="btn btn-ink flex-1">
                                <Play className="size-4" fill="currentColor" aria-hidden="true" />Continue
                            </Link>
                            <Link href={`/companions/${id}`} className="btn border border-[#17111d]/40 text-[#17111d] hover:border-[#17111d]" style={{ background: look.color }}>
                                Start new
                            </Link>
                        </>
                    ) : (
                        <Link href={`/companions/${id}`} className="btn btn-ink flex-1">
                            <Play className="size-4" fill="currentColor" aria-hidden="true" />Start lesson
                        </Link>
                    )}
                </div>
            </div>
        </article>
    )
}
export default CompanionCard
