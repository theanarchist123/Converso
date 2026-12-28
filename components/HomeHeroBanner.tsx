'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { Play } from 'lucide-react'
import VoiceDisc from '@/components/brand/VoiceDisc'
import { greetingName } from '@/lib/format'
import { subjectLook } from '@/lib/subjects'

interface HomeHeroBannerProps {
    firstName?: string | null
    latest?: { id: string; name: string; topic: string; subject: string; duration: number }
}

/** The greeting, with the last lesson cued up and ready to play. */
export default function HomeHeroBanner({ firstName, latest }: HomeHeroBannerProps) {
    // The server does not know the visitor's clock, so the time of day is filled in after mount.
    const [greeting, setGreeting] = useState('Welcome back')

    useEffect(() => {
        const hour = new Date().getHours()
        setGreeting(hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening')
    }, [])

    const name = greetingName(firstName)
    const look = subjectLook(latest?.subject)

    return (
        <section className="grid items-center gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div>
                <h1 className="page-title">
                    <span className="rise"><span>{greeting}{name ? ',' : '.'}</span></span>
                    {name && <span className="rise"><span style={{ '--d': '0.08s' } as CSSProperties}>{name}.</span></span>}
                </h1>
                {latest ? (
                    <div className="settle mt-8" style={{ '--d': '0.25s' } as CSSProperties}>
                        <p className="text-muted-foreground">Up next, with {latest.name}</p>
                        <p className="font-wide mt-1 text-2xl sm:text-3xl" style={{ color: look.color }}>{latest.topic}</p>
                        <div className="mt-6 flex flex-wrap gap-3">
                            <Link href={`/companions/${latest.id}?continue=true`} className="btn btn-lg btn-main">
                                <Play className="size-5" fill="currentColor" aria-hidden="true" />Continue lesson
                            </Link>
                            <Link href="/companions" className="btn btn-lg btn-line">Choose another</Link>
                        </div>
                    </div>
                ) : (
                    <div className="settle mt-8" style={{ '--d': '0.25s' } as CSSProperties}>
                        <p className="max-w-[28rem] text-lg text-muted-foreground">Make your first tutor and have a conversation about something you want to understand.</p>
                        <Link href="/companions/new" className="btn btn-lg btn-main mt-6">Make a companion</Link>
                    </div>
                )}
            </div>
            <VoiceDisc seed={latest ? latest.name + latest.topic : 'converso'} subject={latest?.subject} tilt={0.85} idle={0.55}
                className="mx-auto w-full max-w-[460px] max-lg:max-w-[300px]" />
        </section>
    )
}
