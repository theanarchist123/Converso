'use client'

import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useScrollProgress } from '@/lib/scroll-progress'
import { cn } from '@/lib/utils'

const turns: { who: 'Tutor' | 'You'; text: string }[] = [
    { who: 'Tutor', text: 'What do you already know about triangles?' },
    { who: 'You', text: 'Three sides. I never got the area part.' },
    { who: 'Tutor', text: 'Then start with a rectangle. Six across, four up.' },
    { who: 'You', text: 'Okay, so that one is twenty-four.' },
    { who: 'Tutor', text: 'Now cut it corner to corner.' },
    { who: 'You', text: 'Oh. Two the same. So it’s half. Twelve!' },
    { who: 'Tutor', text: 'That’s the whole formula, and you got there first.' },
]
const words = turns.map(turn => turn.text.split(' '))
const starts = words.map((_, i) => words.slice(0, i).reduce((sum, list) => sum + list.length, 0))
const total = starts[turns.length - 1] + words[turns.length - 1].length

/** 0..1 while the given turn is spoken, driven by --turn on the board. */
const during = (turn: number, length = 1) => `clamp(0, calc((var(--turn) - ${turn}) / ${length}), 1)`

export default function LessonScene() {
    const section = useRef<HTMLElement>(null)
    const board = useRef<SVGSVGElement>(null)
    const list = useRef<HTMLOListElement>(null)
    const [said, setSaid] = useState(1)
    const turn = starts.findLastIndex(start => start < said)

    useScrollProgress(section, progress => {
        // The last stretch holds the finished board.
        const spoken = Math.min(total, (progress / 0.92) * total)
        setSaid(Math.max(1, Math.ceil(spoken)))
        const now = Math.max(0, starts.findLastIndex(start => start <= spoken))
        board.current?.style.setProperty('--turn', String(now + Math.min(1, (spoken - starts[now]) / words[now].length)))
    })

    useLayoutEffect(() => {
        const node = list.current
        const item = node?.children[turn] as HTMLElement | undefined
        if (node && item) {
            // Keep the spoken line near the middle, but never scroll past either end of the conversation.
            const room = node.parentElement!.clientHeight
            const centred = item.offsetTop + item.offsetHeight / 2 - room / 2
            node.style.transform = `translateY(${-Math.max(0, Math.min(node.offsetHeight - room, centred))}px)`
        }
    }, [turn])

    return (
        <section ref={section} id="lesson" className="relative h-[480svh]">
            <div className="sticky top-0 mx-auto flex h-[100svh] w-full max-w-[1500px] flex-col gap-6 overflow-hidden px-5 pb-8 pt-24 sm:px-8 lg:gap-8 lg:px-12 lg:pb-12 lg:pt-28">
                <h2 className="page-title">A lesson sounds like this</h2>
                <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_minmax(0,1.1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:grid-rows-1 lg:gap-14">
                    <div className="relative order-2 min-h-0 overflow-hidden lg:order-1">
                        <ol ref={list} className="absolute inset-x-0 top-0 transition-transform duration-700 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)]">
                            {turns.map((item, i) => (
                                <li key={i} className={cn('pb-7 transition-opacity duration-500 last:pb-0 lg:pb-10', i < turn && 'opacity-40')}>
                                    <p className="text-lg font-semibold text-muted-foreground">{item.who}</p>
                                    <p className={cn('font-wide mt-1', item.who === 'You' && 'text-[#ffc53d]')} style={{ fontSize: 'clamp(1.55rem, 3.1vw, 3rem)', lineHeight: 1.08 }}>
                                        {words[i].map((word, w) => (
                                            <span key={w} className="transition-opacity duration-200" style={{ opacity: starts[i] + w < said ? 1 : 0.18 }}>{word} </span>
                                        ))}
                                    </p>
                                </li>
                            ))}
                        </ol>
                    </div>

                    <div className="sleeve order-1 flex min-h-0 flex-col p-4 sm:p-7 lg:order-2" style={{ '--c': '#ffc53d' } as CSSProperties}>
                        <svg ref={board} viewBox="50 22 532 440" className="min-h-0 w-full flex-1" role="img" style={{ '--turn': 0 } as CSSProperties}
                            aria-label="The board: a six by four rectangle is drawn, cut along its diagonal, and half of it is the triangle's area, twelve.">
                            <g fill="none" stroke="#17111d" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
                                {/* The triangle the question starts from. */}
                                <path d="M170 330L470 330L380 110Z" strokeDasharray="4 16" style={{ opacity: `calc(1 - ${during(2, 0.3)})` }} />
                                <g style={{ opacity: `calc(${during(3, 0.5)} * .3)` }} strokeWidth="2.5">
                                    {[1, 2, 3, 4, 5].map(i => <path key={i} d={`M${110 + i * 70} 60V340`} />)}
                                    {[1, 2, 3].map(i => <path key={i} d={`M110 ${60 + i * 70}H530`} />)}
                                </g>
                                <path d="M110 340L530 340L110 60Z" fill="#17111d" stroke="none" style={{ opacity: during(5, 0.5) }} />
                                <g style={{ transform: `translate(calc(${during(5, 0.6)} * 38px), calc(${during(5, 0.6)} * -26px))` }}>
                                    <path d="M110 60H530V340" pathLength={1} strokeDasharray="1.01" style={{ strokeDashoffset: `calc(1.01 - 1.01 * ${during(2, 0.55)})` }} />
                                    <path d="M530 340L110 60" pathLength={1} strokeDasharray="1.01" style={{ strokeDashoffset: `calc(1.01 - 1.01 * ${during(4, 0.8)})`, opacity: during(4, 0.05) }} />
                                </g>
                                <path d="M530 340H110V60" pathLength={1} strokeDasharray="1.01" style={{ strokeDashoffset: `calc(1.01 - 1.01 * ${during(2.3, 0.6)})` }} />
                            </g>
                            <g fill="#17111d" className="font-wide" fontSize="34" textAnchor="middle">
                                <text x="320" y="384" style={{ opacity: during(2.6, 0.2) }}>6</text>
                                <text x="80" y="212" style={{ opacity: during(2.8, 0.2) }}>4</text>
                                <text x="320" y="222" fontSize="84" style={{ opacity: `calc(${during(3.3, 0.3)} - ${during(4, 0.2)})` }}>24</text>
                                <text x="235" y="306" fontSize="84" fill="#ffc53d" style={{ opacity: during(5.6, 0.2) }}>12</text>
                                <text x="320" y="446" fontSize="46" style={{ opacity: during(6, 0.4) }}>A = ½ × 6 × 4</text>
                            </g>
                        </svg>
                    </div>
                </div>
                <p className="text-base text-muted-foreground lg:text-lg">
                    The board draws while your tutor talks. Coding lessons get a terminal. Every lesson leaves a transcript and a recap.
                </p>
            </div>
        </section>
    )
}
