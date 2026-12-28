'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { preload } from 'react-dom'
import { ArrowRight, Mic, MicOff } from 'lucide-react'
import Voiceprint from '@/components/brand/Voiceprint'
import { createPhotoRecord, HISTORY } from '@/lib/photo-record'
import { useScrollProgress } from '@/lib/scroll-progress'
import { subjectLooks } from '@/lib/subjects'
import { cn } from '@/lib/utils'
import { openMicrophone, speechEnvelope } from '@/lib/voice-level'

const worlds: { subject: string; question: string; tint: number; focus: [number, number] }[] = [
    { subject: 'maths', question: 'How do you measure a curve?', tint: 0.92, focus: [0.515, 0.53] },
    { subject: 'science', question: 'How does a star blow a bubble?', tint: 0.12, focus: [0.56, 0.42] },
    { subject: 'coding', question: 'What happens when you press run?', tint: 0.3, focus: [0.55, 0.5] },
    { subject: 'language', question: 'How do you ask the way in Tokyo?', tint: 0.1, focus: [0.5, 0.45] },
    { subject: 'history', question: 'Who gets a statue, and who decides?', tint: 0.18, focus: [0.5, 0.62] },
    { subject: 'economics', question: 'Why do prices move at all?', tint: 0.1, focus: [0.5, 0.5] },
]

/** Scroll distances, in screens: the flight into the record, then each world. */
const FLIGHT = 1.25
const WORLD = 0.8
const CHANGE = 0.45

const photoUrl = (subject: string, small = false) => `/landing/${subject}${small ? '-sm' : ''}.webp`
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (from: number, to: number, v: number) => { const t = clamp01((v - from) / (to - from)); return t * t * (3 - 2 * t) }

export default function RecordStage() {
    preload('/landing/listener.webp', { as: 'image', fetchPriority: 'high' })

    const section = useRef<HTMLElement>(null)
    const screen = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const listener = useRef<HTMLImageElement>(null)
    const intro = useRef<HTMLDivElement>(null)
    const scrolled = useRef(0)
    const level = useRef<number | null>(null)
    const closeMic = useRef<(() => void) | null>(null)
    const redraw = useRef<() => void>(() => {})

    const [active, setActive] = useState(-1)
    const [plain, setPlain] = useState(false)
    const [listening, setListening] = useState(false)
    const [micError, setMicError] = useState('')

    useScrollProgress(section, (_, pixels) => {
        scrolled.current = pixels
        const at = pixels / window.innerHeight
        const world = Math.floor((at - FLIGHT) / WORLD + CHANGE / 2)
        setActive(at < FLIGHT * 0.86 ? -1 : Math.min(worlds.length - 1, Math.max(0, world)))
        redraw.current()
    })

    useEffect(() => () => closeMic.current?.(), [])

    useEffect(() => {
        const canvas = canvasRef.current
        const box = screen.current
        if (!canvas || !box) return
        const record = createPhotoRecord(canvas, worlds.map(world => ({
            seed: world.question, color: subjectLooks[world.subject].color, tint: world.tint, focus: world.focus,
        })))
        if (!record) { setPlain(true); return }

        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const history = Float32Array.from({ length: HISTORY }, (_, i) => speechEnvelope(20 - i * 0.055))
        const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
        let width = box.clientWidth
        let height = box.clientHeight
        let frame = 0
        let last = 0
        let carry = 0
        let time = 20
        let visible = true
        let gone = false

        const draw = (now: number) => {
            frame = 0
            const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
            last = now
            const at = scrolled.current / window.innerHeight
            const raw = clamp01(at / FLIGHT)
            const flight = still ? (raw > 0.5 ? 1 : 0) : raw

            if (!still && flight < 1) {
                time += dt
                carry += dt
                const heard = level.current ?? speechEnvelope(time)
                while (carry > 1 / 60) {
                    history.copyWithin(1, 0)
                    history[0] = history[1] + (heard - history[1]) * 0.35
                    carry -= 1 / 60
                }
                pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 4)
                pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 4)
            }

            const wide = width >= 1024
            const startX = wide ? width * 0.715 : width * 0.5
            const startY = wide ? height * 0.49 : height * 0.77
            const startR = wide ? Math.min(height * 0.475, width * 0.33) : Math.min(width * 0.5, height * 0.29)
            const endR = Math.hypot(width, height) * 0.62
            const travel = smooth(0, 1, flight)
            const calm = 1 - travel

            const place = clamp01((at - FLIGHT) / (WORLD * worlds.length)) * worlds.length
            const from = Math.min(worlds.length - 1, Math.floor(place))
            const to = Math.min(worlds.length - 1, from + 1)
            const local = place - from
            const change = from === to ? 0 : clamp01((local - (1 - CHANGE)) / CHANGE)
            // Each photograph keeps drifting towards you for as long as it is on screen.
            const zoom = (t: number) => 1.02 + 0.12 * t

            record.draw({
                x: startX + (width / 2 - startX) * travel + pointer.x * 10 * calm,
                y: startY + (height / 2 - startY) * travel + pointer.y * 8 * calm,
                radius: startR * Math.pow(endR / startR, Math.pow(flight, 1.25)),
                open: smooth(0.3, 0.95, flight),
                from, to,
                mix: still ? (change > 0.5 ? 1 : 0) : change,
                zoomFrom: zoom((local + CHANGE) / (1 + CHANGE)),
                zoomTo: zoom((local - 1 + CHANGE) / (1 + CHANGE)),
                time, history,
            }, width, height)

            if (listener.current) {
                const past = Math.pow(flight, 1.4)
                listener.current.style.transform = `translate3d(calc(-50% + ${-pointer.x * 14}px), ${past * 78}%, 0) scale(${1 + past * 2.1})`
                listener.current.style.opacity = String(1 - smooth(0.55, 0.8, flight))
            }
            if (intro.current) {
                intro.current.style.transform = `translate3d(0, ${-flight * 160}px, 0)`
                intro.current.style.opacity = String(1 - smooth(0.05, 0.38, flight))
                intro.current.style.visibility = flight > 0.4 ? 'hidden' : 'visible'
            }
            // Only the record itself moves on its own. An open photograph waits for the next scroll.
            if (!still && flight < 1) wake()
            else last = 0
        }
        const wake = () => { if (visible && !gone && !frame && !document.hidden) frame = requestAnimationFrame(draw) }
        redraw.current = wake

        const resize = new ResizeObserver(() => { width = box.clientWidth; height = box.clientHeight; wake() })
        const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake() })
        const onPointer = (event: PointerEvent) => {
            if (event.pointerType !== 'mouse') return
            pointer.tx = (event.clientX / width) * 2 - 1
            pointer.ty = (event.clientY / height) * 2 - 1
        }
        const load = async () => {
            for (const [index, world] of worlds.entries()) {
                const image = new Image()
                image.src = photoUrl(world.subject, width * devicePixelRatio < 900)
                try { await image.decode() } catch { continue }
                if (gone) return
                record.setPhoto(index, image)
                wake()
            }
        }
        void load()
        resize.observe(box)
        watch.observe(box)
        window.addEventListener('pointermove', onPointer, { passive: true })
        document.addEventListener('visibilitychange', wake)
        return () => {
            gone = true
            cancelAnimationFrame(frame)
            resize.disconnect()
            watch.disconnect()
            window.removeEventListener('pointermove', onPointer)
            document.removeEventListener('visibilitychange', wake)
            record.destroy()
        }
    }, [])

    const toggleMic = async () => {
        setMicError('')
        if (listening) {
            closeMic.current?.()
            closeMic.current = null
            level.current = null
            setListening(false)
            return
        }
        try {
            closeMic.current = await openMicrophone(value => { level.current = value })
            setListening(true)
        } catch {
            setMicError('The microphone is blocked. Allow it in your browser to try this.')
        }
    }

    const goTo = (index: number) => {
        const top = section.current!.getBoundingClientRect().top + window.scrollY
        window.scrollTo({ top: top + window.innerHeight * (FLIGHT + WORLD * index + (index ? 0.08 : 0)), behavior: 'smooth' })
    }

    return (
        <section ref={section} id="stage" className="relative" style={{ height: `${(1 + FLIGHT + WORLD * worlds.length) * 100}svh` }}>
            <span id="subjects" className="absolute" style={{ top: `${FLIGHT * 100}svh` }} />
            <div ref={screen} className="sticky top-0 h-[100svh] overflow-hidden">
                {plain
                    ? active < 0
                        ? <Voiceprint seed="Converso" subject="maths" className="absolute left-1/2 top-[52%] w-[90vw] -translate-x-1/2 lg:left-[71.5%] lg:top-[2%] lg:w-[92vh]" />
                        // eslint-disable-next-line @next/next/no-img-element
                        : <img src={photoUrl(worlds[active].subject)} alt="" className="absolute inset-0 size-full object-cover brightness-50" />
                    : <canvas ref={canvasRef} aria-hidden="true" className="shade-in absolute inset-0 size-full" />}

                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img ref={listener} src="/landing/listener.webp" width={1040} height={1270} alt="A person in headphones, seen from behind, facing a record as tall as the room"
                    className="absolute bottom-[-2%] left-1/2 h-[33svh] w-auto max-w-none origin-bottom -translate-x-1/2 will-change-transform lg:left-[71.5%] lg:h-[64svh]" />

                <div ref={intro} className="absolute inset-0 mx-auto flex w-full max-w-[1500px] flex-col px-5 pt-24 sm:px-8 lg:justify-center lg:px-12 lg:pt-10">
                    <h1 className="font-wide relative" style={{ fontSize: 'clamp(3.1rem, 8.1vw, 8.6rem)', lineHeight: 0.88 }}>
                        <span className="rise"><span>Learn it</span></span>
                        <span className="rise"><span style={{ '--d': '0.09s' } as CSSProperties}>out loud.</span></span>
                    </h1>
                    <p className="settle mt-5 max-w-[27rem] text-lg text-foreground/80 lg:mt-8 lg:text-xl" style={{ '--d': '0.3s' } as CSSProperties}>
                        A voice tutor for whatever you are stuck on. Talk, interrupt, ask the dumb question.
                    </p>
                    <div className="settle mt-6 flex flex-wrap items-center gap-3 lg:mt-9" style={{ '--d': '0.42s' } as CSSProperties}>
                        <Link href="/sign-up" className="btn btn-lg btn-main">Start a lesson <ArrowRight className="size-5" aria-hidden="true" /></Link>
                        <button type="button" onClick={toggleMic} aria-pressed={listening} className="btn btn-lg btn-line bg-background/60">
                            {listening ? <MicOff className="size-5" aria-hidden="true" /> : <Mic className="size-5" aria-hidden="true" />}
                            {listening ? 'Stop' : 'Move it with your voice'}
                        </button>
                    </div>
                    <p role="status" className="mt-4 min-h-6 max-w-[26rem] text-[0.95rem] text-foreground/80">
                        {micError || (listening ? 'Say something. Nothing is recorded or sent.' : '')}
                    </p>
                </div>

                <div className={cn('absolute inset-x-0 bottom-0 mx-auto flex w-full max-w-[1500px] items-end justify-between gap-10 px-5 pb-10 transition-opacity duration-300 sm:px-8 lg:px-12 lg:pb-14',
                    active < 0 && 'invisible opacity-0')}>
                    <div className="grid min-w-0 flex-1">
                        <h2 className="sr-only">Subjects</h2>
                        {worlds.map((world, i) => (
                            <div key={world.subject} aria-hidden={active !== i} className={cn('col-start-1 row-start-1 self-end', active !== i && 'invisible')}>
                                {active === i && <>
                                    <p className="settle w-fit rounded-full px-4 py-1.5 text-base font-semibold text-[#17111d]" style={{ background: subjectLooks[world.subject].color }}>{subjectLooks[world.subject].label}</p>
                                    <h3 className="font-wide mt-4 max-w-[13ch] text-white" style={{ fontSize: 'clamp(2.6rem, 6.9vw, 7rem)', lineHeight: 0.94 }}>
                                        <span className="rise"><span>{world.question}</span></span>
                                    </h3>
                                </>}
                            </div>
                        ))}
                    </div>
                    <nav aria-label="Subjects" className="hidden shrink-0 lg:block">
                        <ul className="grid gap-1 text-right">
                            {worlds.map((world, i) => (
                                <li key={world.subject}>
                                    <button type="button" onClick={() => goTo(i)} aria-current={active === i}
                                        className="min-h-9 text-lg font-semibold text-white/75 transition-colors hover:text-white aria-[current=true]:text-[var(--c)]"
                                        style={{ '--c': subjectLooks[world.subject].color } as CSSProperties}>
                                        {subjectLooks[world.subject].label}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>
            </div>
        </section>
    )
}
