'use client'

import { useRef } from 'react'
import { useScrollProgress } from '@/lib/scroll-progress'

const lines = ['Say it back.', 'It stays.']

/** The line is spoken as it scrolls: the letter being said is the loudest, so it is the widest and heaviest. */
export default function SayItBack() {
    const section = useRef<HTMLElement>(null)
    const letters = useRef<(HTMLSpanElement | null)[]>([])

    useScrollProgress(section, progress => {
        const voice = -3 + progress * (lines.join('').length + 5)
        letters.current.forEach((node, i) => {
            if (!node) return
            const loud = Math.exp(-(((i - voice) / 2.6) ** 2))
            const said = i < voice ? 1 : 0
            node.style.fontStretch = `${Math.max(62 + 63 * loud, said ? 88 : 62)}%`
            node.style.fontWeight = String(Math.round(330 + 520 * Math.max(loud, said * 0.42)))
            node.style.opacity = String(Math.max(loud, said ? 1 : 0.22))
        })
    })

    let index = 0
    return (
        <section ref={section} className="relative h-[230svh]">
            <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden px-5 sm:px-8 lg:px-12">
                <h2 aria-label={lines.join(' ')} className="mx-auto w-full max-w-[1500px]" style={{ fontSize: 'min(19vw, 36svh)', lineHeight: 0.9, letterSpacing: '-0.035em' }}>
                    {lines.map(line => (
                        <span key={line} aria-hidden="true" className="block whitespace-nowrap">
                            {line.split('').map(letter => {
                                const i = index++
                                return <span key={i} ref={node => { letters.current[i] = node }} className="inline-block whitespace-pre">{letter}</span>
                            })}
                        </span>
                    ))}
                </h2>
                <p className="mx-auto mt-10 w-full max-w-[1500px] text-xl text-muted-foreground sm:text-2xl">
                    <span className="block max-w-[34rem]">Reading feels like understanding. Explaining it to someone is how you find out, so in a lesson you do half the talking.</span>
                </p>
            </div>
        </section>
    )
}
