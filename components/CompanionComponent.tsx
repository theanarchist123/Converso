'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { cn } from "@/lib/utils";
import Image from "next/image";
import { useRouter } from 'next/navigation';
import { CallStatus, useTutorSession } from '@/hooks/useTutorSession';
import type { SessionMode } from '@/lib/classroom/schemas';
import SessionRecapModal from './SessionRecapModal';
import SessionTranscript from './SessionTranscript';

const VisualClassroom = dynamic(() => import('./classroom/VisualClassroom'), {
    ssr: false,
    loading: () => <p role="status" className="relative z-10 mx-auto pt-24 text-center text-white/75">Loading the lesson board…</p>,
});

interface CompanionComponentProps {
    companionId: string;
    subject: string;
    topic: string;
    name: string;
    userName: string;
    userImage: string;
    style: string;
    voice: string;
    duration: number;
    continueFromSession?: boolean;
    classroomEnabled?: boolean;
    initialMode?: SessionMode;
}

// ═══════════════════════════════════════════════════════
// Per-subject immersive theme config
// ═══════════════════════════════════════════════════════
const subjectThemes: Record<string, {
    bg: string;
    accent: string;
    particles: string[];
    gradient: string;
}> = {
    science: {
        bg: 'from-[#0a0015] via-[#110a2e] to-[#0d0020]',
        accent: '#7c3aed',
        particles: ['⚛', '🔬', '⚗', '🧬', '💫', '✦', '◎', '○'],
        gradient: 'from-purple-900/40 via-violet-900/20 to-indigo-900/30',
    },
    maths: {
        bg: 'from-[#0f0a00] via-[#1a1200] to-[#0f0c00]',
        accent: '#f59e0b',
        particles: ['∑', 'π', '∞', '∂', '√', '∫', '≈', 'Δ'],
        gradient: 'from-amber-900/40 via-yellow-900/20 to-orange-900/20',
    },
    coding: {
        bg: 'from-[#000d00] via-[#001500] to-[#000f00]',
        accent: '#22c55e',
        particles: ['</', '{}', '=>', '&&', '[]', '01', '10', '//'],
        gradient: 'from-green-900/40 via-emerald-900/20 to-teal-900/20',
    },
    history: {
        bg: 'from-[#120500] via-[#1a0900] to-[#0f0500]',
        accent: '#f97316',
        particles: ['📜', '⚔', '🏛', '🗺', '👑', '⚓', '🎭', '🗿'],
        gradient: 'from-orange-900/40 via-amber-900/20 to-red-900/20',
    },
    language: {
        bg: 'from-[#000a1a] via-[#000f25] to-[#000814]',
        accent: '#38bdf8',
        particles: ['Aa', '文', 'αβ', '日', '语', '✍', 'ABC', '∴'],
        gradient: 'from-sky-900/40 via-blue-900/20 to-cyan-900/20',
    },
    economics: {
        bg: 'from-[#001008] via-[#001a0f] to-[#000f08]',
        accent: '#10b981',
        particles: ['$', '📈', '💹', '€', '£', '¥', '%', '∝'],
        gradient: 'from-emerald-900/40 via-green-900/20 to-teal-900/20',
    },
};

function getTheme(subject: string) {
    return subjectThemes[subject?.toLowerCase()] ?? subjectThemes['science'];
}

// Extracts up to 3 key words from AI message text
function extractKeywords(text: string): string[] {
    const stop = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
        'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do',
        'does', 'did', 'will', 'would', 'should', 'could', 'can', 'may', 'might', 'this', 'that',
        'these', 'those', 'it', 'its', 'we', 'you', 'i', 'he', 'she', 'they', 'so', 'let', 'just',
        'very', 'what', 'how', 'when', 'where', 'why', 'about', 'from', 'into', 'your', 'our',
        'their', 'now', 'then', 'also', 'as', 'if', 'here', 'there', 'think', 'know', 'see',
        'get', 'make', 'like', 'use', 'which', 'some', 'more', 'than', 'up', 'out', 'all']);
    const words = text.replace(/[^a-zA-Z\s]/g, ' ').split(/\s+/).filter(w => w.length > 4 && !stop.has(w.toLowerCase()));
    const seen = new Set<string>();
    const result: string[] = [];
    for (const w of words) {
        const lower = w.toLowerCase();
        if (!seen.has(lower)) { seen.add(lower); result.push(w); }
        if (result.length >= 3) break;
    }
    return result;
}

// ═══════════════════════════════════════════════════════
// Sub-components
// ═══════════════════════════════════════════════════════

function SubjectBackground({ subject }: { subject: string }) {
    const theme = getTheme(subject);
    const particles = Array.from({ length: 20 }, (_, i) => ({
        symbol: theme.particles[i % theme.particles.length],
        left: `${(i * 37 + 11) % 95}%`,
        animDuration: `${10 + (i * 3.7) % 14}s`,
        animDelay: `${(i * 1.3) % 8}s`,
        size: `${0.7 + (i % 4) * 0.3}rem`,
        opacity: 0.08 + (i % 5) * 0.04,
    }));

    return (
        <div className={cn('absolute inset-0 bg-gradient-to-br overflow-hidden', theme.bg)}>
            {/* Central radial glow */}
            <div className="absolute inset-0 opacity-20" style={{
                background: `radial-gradient(ellipse 60% 50% at 50% 50%, ${theme.accent}33 0%, transparent 70%)`
            }} />
            {/* Subject gradient tint */}
            <div className={cn('absolute inset-0 bg-gradient-to-b opacity-50', theme.gradient)} />

            {/* Rising particles */}
            {particles.map((p, i) => (
                <div key={i} className="absolute bottom-0 select-none pointer-events-none font-mono"
                    style={{
                        left: p.left,
                        fontSize: p.size,
                        color: theme.accent,
                        opacity: p.opacity,
                        animationName: 'particle-rise',
                        animationDuration: p.animDuration,
                        animationDelay: p.animDelay,
                        animationTimingFunction: 'linear',
                        animationIterationCount: 'infinite',
                    }}>
                    {p.symbol}
                </div>
            ))}

            {/* Subtle grid */}
            <div className="absolute inset-0 opacity-[0.03]" style={{
                backgroundImage: `repeating-linear-gradient(0deg,transparent,transparent 40px,${theme.accent}44 40px,${theme.accent}44 41px),
                                   repeating-linear-gradient(90deg,transparent,transparent 40px,${theme.accent}44 40px,${theme.accent}44 41px)`,
            }} />
        </div>
    );
}

function OrbitalAvatar({ subject, isSpeaking, callStatus }: {
    subject: string; isSpeaking: boolean; callStatus: CallStatus;
}) {
    const theme = getTheme(subject);
    const isActive = callStatus === CallStatus.ACTIVE;

    return (
        <div className="relative flex items-center justify-center" style={{ width: 240, height: 240 }}>
            {/* Outer slow dotted ring with orbiting dot */}
            {isActive && (
                <div className="absolute rounded-full border border-dashed" style={{
                    width: 228, height: 228,
                    borderColor: `${theme.accent}33`,
                    animationName: 'orbit-cw',
                    animationDuration: '12s',
                    animationTimingFunction: 'linear',
                    animationIterationCount: 'infinite',
                }}>
                    <div className="absolute rounded-full" style={{
                        width: 8, height: 8,
                        background: theme.accent,
                        top: -4, left: '50%', marginLeft: -4,
                        boxShadow: `0 0 12px ${theme.accent}`,
                    }} />
                </div>
            )}

            {/* Inner ring — speeds up when speaking */}
            {isActive && (
                <div className="absolute rounded-full border" style={{
                    width: 188, height: 188,
                    borderColor: isSpeaking ? `${theme.accent}55` : `${theme.accent}22`,
                    animationName: 'orbit-ccw',
                    animationDuration: isSpeaking ? '3s' : '10s',
                    animationTimingFunction: 'linear',
                    animationIterationCount: 'infinite',
                    transition: 'animation-duration 0.5s',
                }}>
                    <div className="absolute rounded-full" style={{
                        width: 10, height: 10,
                        background: `linear-gradient(135deg, ${theme.accent}, white)`,
                        bottom: -5, left: '50%', marginLeft: -5,
                        boxShadow: `0 0 16px ${theme.accent}, 0 0 32px ${theme.accent}88`,
                    }} />
                </div>
            )}

            {/* Core orb */}
            <div className="relative z-10 rounded-full flex items-center justify-center overflow-hidden" style={{
                width: 152, height: 152,
                background: `radial-gradient(circle at 35% 35%, ${theme.accent}44, ${theme.accent}11 60%, #00000088)`,
                border: `2px solid ${theme.accent}66`,
                ['--session-color' as string]: theme.accent,
                animationName: isSpeaking ? 'speaking-glow' : (isActive ? 'breathe' : 'none'),
                animationDuration: isSpeaking ? '0.8s' : '3s',
                animationTimingFunction: 'ease-in-out',
                animationIterationCount: 'infinite',
            }}>
                <div className="absolute inset-0 rounded-full" style={{
                    background: `radial-gradient(circle at 50% 50%, ${theme.accent}22 0%, transparent 70%)`
                }} />
                <div className="relative z-10">
                    <Image src={`/icons/${subject}.svg`} alt={subject} width={80} height={80}
                        style={{ filter: `drop-shadow(0 0 12px ${theme.accent})` }} />
                </div>
            </div>

            {/* Connecting pulse rings */}
            {callStatus === CallStatus.CONNECTING && (
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="absolute rounded-full border-2 animate-ping" style={{
                        width: 170, height: 170, borderColor: theme.accent, opacity: 0.4
                    }} />
                </div>
            )}
        </div>
    );
}

function LiveCaption({ text, accentColor }: { text: string; accentColor: string }) {
    if (!text) {
        return (
            <p className="text-white/30 text-lg font-light tracking-widest uppercase text-center">
                Listening...
            </p>
        );
    }

    const words = text.split(' ').filter(Boolean);

    return (
        <div className="max-w-3xl mx-auto px-6 text-center">
            <div className="flex flex-wrap justify-center gap-x-2 gap-y-2 leading-snug">
                {words.map((word, i) => (
                    <span
                        key={i}
                        className="inline-block text-white font-semibold transition-opacity duration-150"
                        style={{
                            fontSize: 'clamp(1rem, 2.2vw, 1.5rem)',
                            textShadow: `0 0 20px ${accentColor}88, 0 2px 8px rgba(0,0,0,0.8)`,
                        }}>
                        {word}
                    </span>
                ))}
            </div>
        </div>
    );
}

interface Bubble { id: string; text: string; x: number; }

function FloatingKeywords({ bubbles, accentColor }: { bubbles: Bubble[]; accentColor: string }) {
    return (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
            {bubbles.map(bubble => (
                <div key={bubble.id} className="absolute animate-float-up-fade"
                    style={{ left: `${bubble.x}%`, bottom: '40%' }}>
                    <div className="px-3 py-1.5 rounded-full text-xs font-bold tracking-wide whitespace-nowrap" style={{
                        background: `${accentColor}22`,
                        border: `1px solid ${accentColor}66`,
                        color: accentColor,
                        boxShadow: `0 0 12px ${accentColor}33`,
                    }}>
                        {bubble.text}
                    </div>
                </div>
            ))}
        </div>
    );
}

function WaveformVisualizer({ active, accentColor }: { active: boolean; accentColor: string }) {
    return (
        <div className="flex items-center gap-[3px] h-6">
            {Array.from({ length: 7 }, (_, i) => (
                <div key={i} className="w-[3px] rounded-full origin-bottom" style={{
                    height: '100%',
                    background: accentColor,
                    opacity: active ? 0.9 : 0.25,
                    animationName: active ? 'wave-bar' : 'none',
                    animationDuration: `${0.4 + i * 0.1}s`,
                    animationDelay: `${i * 0.07}s`,
                    animationTimingFunction: 'ease-in-out',
                    animationIterationCount: 'infinite',
                    transform: active ? 'scaleY(1)' : 'scaleY(0.3)',
                    transition: 'transform 0.3s, opacity 0.3s',
                }} />
            ))}
        </div>
    );
}

function TimerPill({ timeRemaining, duration, accentColor }: { timeRemaining: number; duration: number; accentColor: string }) {
    const pct = duration > 0 ? ((duration * 60 - timeRemaining) / (duration * 60)) * 100 : 0;
    const isLow = timeRemaining < 60;
    const mins = Math.floor(timeRemaining / 60);
    const secs = String(timeRemaining % 60).padStart(2, '0');
    const r = 9;
    const circumference = 2 * Math.PI * r;
    return (
        <div className="flex items-center gap-2.5 px-4 py-2 rounded-full frosted-glass flex-shrink-0">
            <svg width="22" height="22" viewBox="0 0 22 22" className="-rotate-90">
                <circle cx="11" cy="11" r={r} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="2" />
                <circle cx="11" cy="11" r={r} fill="none" stroke={isLow ? '#ef4444' : accentColor}
                    strokeWidth="2" strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - pct / 100)} strokeLinecap="round"
                    style={{ transition: 'stroke-dashoffset 1s linear' }} />
            </svg>
            <span className="text-sm font-bold tabular-nums" style={{ color: isLow ? '#ef4444' : 'white' }}>
                {mins}:{secs}
            </span>
        </div>
    );
}

// ═══════════════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════════════
const CompanionComponent = ({
    companionId, subject, topic, name, userName, userImage,
    style, voice, duration, continueFromSession = false, classroomEnabled = false, initialMode = 'voice',
}: CompanionComponentProps) => {
    const [mode, setMode] = useState<SessionMode>(initialMode);
    const [bubbles, setBubbles] = useState<Bubble[]>([]);
    const [transcriptOpen, setTranscriptOpen] = useState(false);
    const bubbleCleanupRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const theme = getTheme(subject);
    const router = useRouter();

    const onAssistantFinal = useCallback((text: string) => {
        const keywords = extractKeywords(text);
        setBubbles(previous => [
            ...previous,
            ...keywords.map((keyword, index) => ({
                id: [Date.now(), index].join('-'),
                text: keyword,
                x: 20 + Math.random() * 60,
            })),
        ]);
        if (bubbleCleanupRef.current) clearTimeout(bubbleCleanupRef.current);
        bubbleCleanupRef.current = setTimeout(() => setBubbles([]), 4000);
    }, []);

    const {
        callStatus, callError, isSpeaking, isMuted, messages, recap, isGeneratingRecap,
        loadingPreviousSession, hasPreviousSession, timeRemaining, liveTranscript, board,
        startCall, endCall, toggleMicrophone, dismissRecap,
    } = useTutorSession({ companionId, name, subject, topic, style, voice, duration, continueFromSession, onAssistantFinal });

    useEffect(() => () => {
        if (bubbleCleanupRef.current) clearTimeout(bubbleCleanupRef.current);
    }, []);

    const visualMode = classroomEnabled && mode === 'classroom';
    const sessionMode = visualMode ? 'classroom' : 'voice';
    const handleCall = () => startCall(sessionMode, continueFromSession && hasPreviousSession ? messages : []);
    const handleRepeat = () => startCall(sessionMode);
    const isActive = callStatus === CallStatus.ACTIVE;
    const isConnecting = callStatus === CallStatus.CONNECTING;
    const isFinished = callStatus === CallStatus.FINISHED;
    const transcript = transcriptOpen ? (
        <SessionTranscript messages={messages} tutorName={name} userName={userName} accent={theme.accent}
            className={visualMode ? 'mt-4 max-h-80 border-t border-white/15 pt-4' : 'max-h-[50vh] p-4'} />
    ) : null;

    // ─── Render ───────────────────────────────────────────────────────────
    return (
        <div className="immersive-session-page">

            {/* ── Animated background ── */}
            <SubjectBackground subject={subject} />

            {/* ── Floating keyword bubbles (above bg, below content) ── */}
            {!visualMode && <FloatingKeywords bubbles={bubbles} accentColor={theme.accent} />}

            {/* ── Back button ── */}
            <button
                onClick={() => {
                    endCall();
                    router.push('/companions');
                }}
                aria-label="Back to companions"
                className="fixed top-4 left-5 z-[10000] flex items-center gap-1.5 px-3 py-2 rounded-xl text-white/60 hover:text-white transition-all frosted-glass text-sm"
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5M12 5l-7 7 7 7" />
                </svg>
                <span className="hidden sm:block">Back</span>
            </button>

            {classroomEnabled && (
                <div role="group" aria-label="Session mode"
                    aria-describedby={isActive || isConnecting ? 'session-mode-help' : undefined}
                    title={isActive || isConnecting ? 'End this call before switching modes.' : undefined}
                    className="fixed right-4 top-4 z-[10000] flex gap-1 rounded-xl p-1 frosted-glass">
                    {(isActive || isConnecting) && <p id="session-mode-help" className="sr-only">End this call before switching modes.</p>}
                    <button type="button" aria-pressed={!visualMode} disabled={isActive || isConnecting}
                        onClick={() => setMode('voice')}
                        className="rounded-lg px-3 py-1.5 text-sm text-white/75 aria-pressed:bg-white/20 aria-pressed:text-white disabled:cursor-default">
                        Voice Mode
                    </button>
                    <button type="button" aria-pressed={visualMode} disabled={isActive || isConnecting}
                        onClick={() => setMode('classroom')}
                        className="rounded-lg px-3 py-1.5 text-sm text-white/75 aria-pressed:bg-white/20 aria-pressed:text-white disabled:cursor-default">
                        Visual Classroom
                    </button>
                </div>
            )}

            {visualMode ? (
                <VisualClassroom
                    name={name}
                    subject={subject}
                    topic={topic}
                    accent={theme.accent}
                    isSpeaking={isSpeaking}
                    tutorStatus={isSpeaking ? 'Tutor is speaking' : isActive ? 'Listening' : isConnecting ? 'Connecting' : isFinished ? 'Session ended' : 'Ready to start'}
                    caption={liveTranscript}
                    captionPlaceholder={isActive ? 'Waiting for your tutor to speak.' : 'Captions appear during the call.'}
                    callError={callError}
                    board={board}
                    transcript={transcript}
                />
            ) : null}

            <div hidden={visualMode} className={cn(
                'relative z-10 flex-col items-center justify-center h-full px-4 pb-28 pt-16 gap-6',
                visualMode ? 'hidden' : 'flex',
            )}>

                {/* Topic pill */}
                <div className="px-5 py-2 rounded-full text-xs font-bold tracking-widest uppercase" style={{
                    background: `${theme.accent}18`,
                    border: `1px solid ${theme.accent}44`,
                    color: theme.accent,
                }}>
                    {subject} · {topic}
                </div>

                {/* Orbital avatar */}
                <OrbitalAvatar
                    subject={subject}
                    isSpeaking={isSpeaking}
                    callStatus={callStatus}
                />

                {/* Companion name + status */}
                <div className="text-center -mt-2">
                    <h2 className="text-white font-bold text-xl tracking-wide">{name}</h2>
                    <p className="text-sm mt-1 h-5 transition-opacity duration-500"
                        style={{ color: theme.accent, opacity: isActive ? 1 : 0 }}>
                        {isSpeaking ? `${name.split(' ')[0]} is teaching...` : (isActive ? 'Listening...' : '')}
                    </p>
                </div>

                {/* Live Caption */}
                {isActive && (
                    <div className="w-full max-w-2xl min-h-[80px] flex items-center justify-center">
                        <LiveCaption text={liveTranscript} accentColor={theme.accent} />
                    </div>
                )}

                {/* Idle / finished text */}
                {!isActive && !isConnecting && (
                    <p className="text-white/40 text-base text-center">
                        {isFinished
                            ? 'Session complete — great work! 🎉'
                            : continueFromSession && hasPreviousSession
                                ? 'Ready to continue your last session'
                                : 'Press Start to begin your lesson'}
                    </p>
                )}

                {/* Connecting dots */}
                {callError && <p role="alert" className="text-red-300 text-sm text-center">{callError}</p>}
                {isConnecting && (
                    <div className="flex items-center gap-3">
                        <div className="flex gap-1.5">
                            {[1, 2, 3].map((num, i) => (
                                <div key={num} className="w-2 h-2 rounded-full animate-bounce"
                                    style={{ background: theme.accent, animationDelay: `${num * 0.1}s` }} />
                            ))}
                        </div>
                        <p className="text-white/60 text-sm">Connecting to {name}...</p>
                    </div>
                )}
            </div>

            {/* ── User avatar pip (bottom-right, only when active) ── */}
            {isActive && !visualMode && (
                <div className="fixed bottom-28 right-5 z-[9997] frosted-glass rounded-2xl flex items-center gap-2 px-3 py-2"
                    style={{ border: `1px solid ${theme.accent}33` }}>
                    <div className="relative">
                        <Image src={userImage} alt={userName} width={36} height={36} className="rounded-lg" />
                        <div className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-black"
                            style={{ background: isMuted ? '#6b7280' : '#22c55e' }} />
                    </div>
                    <span className="text-white text-sm font-medium">{userName}</span>
                </div>
            )}

            {/* ══════════════════════════════════════════════
                Bottom control bar (frosted glass)
            ══════════════════════════════════════════════ */}
            <div className="fixed bottom-0 left-0 right-0 z-[9999] px-4 pb-5 pt-2">
                <div className="frosted-glass rounded-2xl max-w-2xl mx-auto px-5 py-3 flex items-center gap-3 flex-wrap">

                    {/* Timer */}
                    {isActive && (
                        <TimerPill timeRemaining={timeRemaining} duration={duration} accentColor={theme.accent} />
                    )}

                    {/* Waveform */}
                    <WaveformVisualizer active={isSpeaking} accentColor={theme.accent} />

                    <div className="flex-1" />

                    {/* Mic toggle */}
                    <button onClick={toggleMicrophone} disabled={!isActive}
                        aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all disabled:opacity-30"
                        style={{
                            background: isMuted ? 'rgba(239,68,68,0.2)' : `${theme.accent}22`,
                            border: `1px solid ${isMuted ? 'rgba(239,68,68,0.5)' : `${theme.accent}55`}`,
                            color: isMuted ? '#f87171' : 'white',
                        }}>
                        <Image src={isMuted ? '/icons/mic-off.svg' : '/icons/mic-on.svg'} alt="mic" width={18} height={18} />
                        <span className="hidden sm:block">{isMuted ? 'Muted' : 'Mic On'}</span>
                    </button>

                    {/* Transcript toggle */}
                    <button onClick={() => setTranscriptOpen(v => !v)}
                        aria-label="Transcript" aria-expanded={transcriptOpen}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all"
                        style={{
                            background: transcriptOpen ? `${theme.accent}33` : 'rgba(255,255,255,0.07)',
                            border: `1px solid ${transcriptOpen ? `${theme.accent}66` : 'rgba(255,255,255,0.12)'}`,
                            color: 'white',
                        }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round"
                                d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                        </svg>
                        <span className="hidden sm:block">Transcript</span>
                    </button>

                    {/* Repeat (only finished) */}
                    {isFinished && (
                        <button onClick={handleRepeat} aria-label="Repeat"
                            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all"
                            style={{ background: `${theme.accent}22`, border: `1px solid ${theme.accent}55`, color: 'white' }}>
                            <Image src="/icons/repeat.svg" alt="" width={18} height={18} />
                            <span className="hidden sm:block">Repeat</span>
                        </button>
                    )}

                    {/* Main CTA */}
                    <button
                        onClick={isActive ? endCall : handleCall}
                        disabled={loadingPreviousSession || isConnecting}
                        className={cn(
                            'px-5 py-2 rounded-xl font-bold text-sm text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed',
                            isConnecting && 'animate-pulse'
                        )}
                        style={{
                            background: isActive
                                ? 'linear-gradient(135deg, #dc2626, #b91c1c)'
                                : `linear-gradient(135deg, ${theme.accent}, ${theme.accent}cc)`,
                            boxShadow: isActive
                                ? '0 0 20px rgba(220,38,38,0.4)'
                                : `0 0 20px ${theme.accent}44`,
                        }}>
                        {isActive ? 'End Session'
                            : isConnecting ? 'Connecting...'
                                : continueFromSession && hasPreviousSession ? 'Continue'
                                    : 'Start Session'}
                    </button>
                </div>
            </div>

            {/* ══════════════════════════════════════════════
                Transcript drawer (slides up from bottom)
            ══════════════════════════════════════════════ */}
            {!visualMode && transcript && (
                <div className="fixed inset-x-0 bottom-20 z-[9998] mx-auto max-w-2xl overflow-hidden rounded-t-2xl border border-white/15 frosted-dark">
                    {transcript}
                </div>
            )}

            {/* ── Recap generating loader ── */}
            {isGeneratingRecap && (
                <div className="fixed inset-0 z-[10001] flex items-center justify-center">
                    <div className="frosted-dark rounded-3xl p-8 text-center max-w-xs mx-4 border border-white/10">
                        <div className="w-12 h-12 rounded-full border-2 border-t-transparent mx-auto mb-4 animate-spin"
                            style={{ borderColor: `${theme.accent} transparent transparent transparent` }} />
                        <h3 className="text-white font-bold mb-1">Generating Your Recap</h3>
                        <p className="text-white/50 text-sm">Crafting your learning summary...</p>
                    </div>
                </div>
            )}

            {/* ── Session recap modal ── */}
            <SessionRecapModal
                isOpen={recap !== null}
                onClose={dismissRecap}
                recap={recap}
                companionName={name}
                subject={subject}
            />
        </div>
    );
};

export default CompanionComponent;
