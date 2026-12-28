'use client'

import { useRef, type CSSProperties } from 'react'
import Voiceprint from '@/components/brand/Voiceprint'
import { useScrollProgress } from '@/lib/scroll-progress'
import { subjectLooks } from '@/lib/subjects'

const lessons = [
    { subject: 'maths', title: 'Area of a triangle', kept: 'A diagonal cuts any rectangle into two equal triangles.', at: '50% 50%' },
    { subject: 'science', title: 'The Bubble Nebula', kept: 'Wind from a hot young star pushes the gas around it into a shell.', at: '55% 60%' },
    { subject: 'coding', title: 'Pressing run', kept: 'Your code becomes small steps the processor already knows how to do.', at: '60% 50%' },
    { subject: 'language', title: 'Asking the way', kept: 'Sumimasen, eki wa doko desu ka? Excuse me, where is the station?', at: '40% 50%' },
    { subject: 'history', title: 'Roman portraits', kept: 'A statue let people far from Rome know the emperor’s face.', at: '45% 45%' },
    { subject: 'economics', title: 'Why prices move', kept: 'A price going up is news: something people want just got scarcer.', at: '50% 50%' },
]

/** Finished lessons as a crate of records. Scrolling down flicks through it sideways. */
export default function LessonShelf() {
    const section = useRef<HTMLElement>(null)
    const track = useRef<HTMLOListElement>(null)

    useScrollProgress(section, progress => {
        const node = track.current
        if (!node) return
        node.style.transform = `translate3d(${-progress * (node.scrollWidth - node.parentElement!.clientWidth)}px, 0, 0)`
        node.style.setProperty('--turn', `${progress * 300}deg`)
    })

    return (
        <section ref={section} id="shelf" className="relative h-[360svh]">
            <div className="sticky top-0 flex h-[100svh] flex-col justify-center gap-10 overflow-hidden pt-[72px] lg:gap-12">
                <h2 className="page-title mx-auto w-full max-w-[1500px] px-5 sm:px-8 lg:px-12">Every lesson stays on your shelf</h2>
                <div className="w-full">
                    <ol ref={track} className="flex w-max gap-[calc(var(--size)*0.44)] pl-5 pr-[calc(var(--size)*0.44)] will-change-transform [--size:min(66vw,46svh)] sm:pl-8 lg:pl-[max(3rem,calc((100vw-1500px)/2+3rem))] lg:[--size:min(34vw,54svh)]">
                        {lessons.map(lesson => (
                            <li key={lesson.subject} className="w-[var(--size)]">
                                <div className="relative aspect-square">
                                    <div className="absolute inset-y-[3%] left-[37%] aspect-square" style={{ transform: 'rotate(var(--turn, 0deg))' }}>
                                        <Voiceprint seed={lesson.title} subject={lesson.subject} className="block size-full" />
                                    </div>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={`/landing/${lesson.subject}-sm.webp`} alt="" decoding="async" fetchPriority="low" className="relative size-full rounded-[6px] object-cover" style={{ objectPosition: lesson.at }} />
                                    <p className="absolute left-4 top-4 rounded-full px-4 py-1.5 font-semibold text-[#17111d]" style={{ background: 'var(--c)', '--c': subjectLooks[lesson.subject].color } as CSSProperties}>
                                        {subjectLooks[lesson.subject].label}
                                    </p>
                                </div>
                                <h3 className="font-wide mt-6 text-2xl leading-tight lg:text-3xl">{lesson.title}</h3>
                                <p className="mt-2 text-lg leading-snug text-muted-foreground">{lesson.kept}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </div>
        </section>
    )
}
