'use client'

import Link from 'next/link'
import { useState, type CSSProperties } from 'react'
import { ArrowRight } from 'lucide-react'
import Voiceprint from '@/components/brand/Voiceprint'
import Wordmark from '@/components/brand/Wordmark'
import { subjectLook } from '@/lib/subjects'

const topics = [
    { name: 'recursion', subject: 'coding' },
    { name: 'calculus', subject: 'maths' },
    { name: 'black holes', subject: 'science' },
    { name: 'small talk', subject: 'language' },
    { name: 'inflation', subject: 'economics' },
    { name: 'the Silk Road', subject: 'history' },
]
const lengths = ['15 minutes', '30 minutes', '5 minutes']
const styles = ['casual', 'formal']

const photos = [
    ['Qiu MinFeng', 'XYi6_1YFMYo'], ['Jorgen Hendriksen', 'QaNVOvD1snk'], ['NASA', 'rTZW4f02zY8'], ['Alexandre Debiève', 'FO7JIlwjOtU'],
    ['Shai Pal', 'Iu4aaGvNrgs'], ['Guilherme Farinha', 'QsUif7GJ7qc'], ['CHUTTERSNAP', 'kyCNGGKCvyw'],
]

function Swap({ label, value, onNext }: { label: string; value: string; onNext: () => void }) {
    return (
        <button type="button" onClick={onNext} aria-label={`${label}: ${value}. Change`}
            className="inline-block whitespace-nowrap [font-stretch:inherit] border-b-[0.07em] border-current text-left transition-opacity hover:opacity-60">
            <span key={value} className="settle inline-block">{value}</span>
        </button>
    )
}

export default function MarketingFooter() {
    const [topic, setTopic] = useState(0)
    const [length, setLength] = useState(0)
    const [style, setStyle] = useState(0)
    const { name, subject } = topics[topic]

    return (
        <footer className="sleeve rounded-none transition-[background-color] duration-700" style={{ '--c': subjectLook(subject).color } as CSSProperties}>
            <div className="pointer-events-none absolute -right-[24%] bottom-44 w-[84%] max-w-[820px] sm:-right-[14%] sm:bottom-[-10%] sm:w-[60%] lg:bottom-[-14%] lg:w-[46%]">
                <div className="spin-slow [animation-duration:60s]"><Voiceprint seed={name} subject={subject} className="block w-full" /></div>
            </div>
            <div className="relative mx-auto flex min-h-[100svh] w-full max-w-[1500px] flex-col px-5 pb-10 pt-28 sm:px-8 lg:px-12">
                <h2 className="font-wide max-w-[13ch]" style={{ fontSize: 'clamp(2.4rem, 6.9vw, 7rem)', lineHeight: 1 }}>
                    Teach me <Swap label="Topic" value={name} onNext={() => setTopic(i => (i + 1) % topics.length)} />{' '}
                    in <Swap label="Length" value={lengths[length]} onNext={() => setLength(i => (i + 1) % lengths.length)} />.{' '}
                    Keep it <Swap label="Style" value={styles[style]} onNext={() => setStyle(i => (i + 1) % styles.length)} />.
                </h2>
                <div className="mt-10"><Link href="/sign-up" className="btn btn-lg btn-ink">Start a lesson <ArrowRight className="size-5" aria-hidden="true" /></Link></div>
                <div className="mt-auto max-w-[31rem] pt-[88vw] sm:pt-32">
                    <Wordmark className="[&>svg>circle:first-child]:fill-white" />
                    <p className="mt-4 text-sm font-medium">
                        © {new Date().getFullYear()} Converso. Photographs from Unsplash by {photos.map(([who, id], i) => (
                            <span key={id}>{i > 0 && ', '}<a className="underline underline-offset-2 hover:no-underline" href={`https://unsplash.com/photos/${id}`} target="_blank" rel="noreferrer">{who}</a></span>
                        ))}.
                    </p>
                </div>
            </div>
        </footer>
    )
}
