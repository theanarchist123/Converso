'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import { ArrowLeft, MessageSquare, Mic, MicOff, Phone, PhoneOff, RotateCcw, SendHorizontal } from 'lucide-react';
import { cn } from "@/lib/utils";
import { useRouter } from 'next/navigation';
import { CallStatus, useTutorSession } from '@/hooks/useTutorSession';
import type { SessionMode } from '@/lib/classroom/schemas';
import { subjectLook } from '@/lib/subjects';
import { vapi } from '@/lib/vapi.sdk';
import VoiceDisc from './brand/VoiceDisc';
import SessionRecapModal from './SessionRecapModal';
import SessionTranscript from './SessionTranscript';

const VisualClassroom = dynamic(() => import('./classroom/VisualClassroom'), {
    ssr: false,
    loading: () => <p role="status" className="mx-auto pt-24 text-center text-white/75">Loading the lesson board…</p>,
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

interface Bubble { id: string; text: string; x: number; }

// ═══════════════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════════════
const CompanionComponent = ({
    companionId, subject, topic, name, userName,
    style, voice, duration, continueFromSession = false, classroomEnabled = false, initialMode = 'voice',
}: CompanionComponentProps) => {
    const [mode, setMode] = useState<SessionMode>(initialMode);
    const [bubbles, setBubbles] = useState<Bubble[]>([]);
    const [transcriptOpen, setTranscriptOpen] = useState(false);
    const [draft, setDraft] = useState('');
    const bubbleCleanupRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const look = subjectLook(subject);
    const level = useRef<number | null>(null);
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
        startCall, endCall, toggleMicrophone, sendText, wipeBoard, dismissRecap,
    } = useTutorSession({ companionId, name, subject, topic, style, voice, duration, continueFromSession, onAssistantFinal });

    // The record follows the tutor's actual loudness while a call is live.
    useEffect(() => {
        const onVolume = (volume: number) => { level.current = volume; };
        vapi.on('volume-level', onVolume);
        return () => { vapi.removeListener('volume-level', onVolume); };
    }, []);

    useEffect(() => {
        level.current = callStatus === CallStatus.ACTIVE ? 0 : null;
    }, [callStatus]);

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
        <SessionTranscript messages={messages} tutorName={name} userName={userName} accent={look.color}
            className={visualMode ? 'mt-4 flex-1 border-t border-white/15 pt-4' : 'max-h-[50vh] p-4'} />
    ) : null;

    const minutes = Math.floor(timeRemaining / 60);
    const seconds = String(timeRemaining % 60).padStart(2, '0');
    const played = duration > 0 ? 1 - timeRemaining / (duration * 60) : 0;
    const words = liveTranscript.split(' ').filter(Boolean);
    const control = 'btn border border-white/25 text-white hover:border-white max-md:size-11 max-md:px-0';

    return (
        <div className="dark fixed inset-0 z-[60] overflow-hidden text-white transition-[background-color] duration-700 [color-scheme:dark]"
            style={{ background: look.deep }}>
            <button type="button" onClick={() => { endCall(); router.push('/companions'); }}
                aria-label="Back to companions"
                className="btn absolute left-4 top-4 z-30 border border-white/25 text-white hover:border-white">
                <ArrowLeft className="size-4" aria-hidden="true" />
                <span className="max-sm:hidden">Back</span>
            </button>

            {classroomEnabled && (
                <div role="group" aria-label="Session mode"
                    aria-describedby={isActive || isConnecting ? 'session-mode-help' : undefined}
                    title={isActive || isConnecting ? 'End this call before switching modes.' : undefined}
                    className="absolute right-4 top-4 z-30 flex gap-1 rounded-full bg-black/35 p-1">
                    {(isActive || isConnecting) && <p id="session-mode-help" className="sr-only">End this call before switching modes.</p>}
                    <button type="button" aria-pressed={!visualMode} disabled={isActive || isConnecting}
                        onClick={() => setMode('voice')}
                        className="min-h-9 rounded-full px-4 text-sm font-medium text-white/75 aria-pressed:bg-white aria-pressed:text-[#17111d] disabled:cursor-default">
                        Voice Mode
                    </button>
                    <button type="button" aria-pressed={visualMode} disabled={isActive || isConnecting}
                        onClick={() => setMode('classroom')}
                        className="min-h-9 rounded-full px-4 text-sm font-medium text-white/75 aria-pressed:bg-white aria-pressed:text-[#17111d] disabled:cursor-default">
                        Visual Classroom
                    </button>
                </div>
            )}

            {visualMode ? (
                <VisualClassroom
                    name={name}
                    subject={subject}
                    topic={topic}
                    accent={look.color}
                    isSpeaking={isSpeaking}
                    tutorStatus={isSpeaking ? 'Tutor is speaking' : isActive ? 'Listening' : isConnecting ? 'Connecting' : isFinished ? 'Session ended' : 'Ready to start'}
                    caption={liveTranscript}
                    captionPlaceholder={isActive ? 'Waiting for your tutor to speak.' : 'Captions appear during the call.'}
                    callError={callError}
                    board={board}
                    onClear={wipeBoard}
                    transcript={transcript}
                />
            ) : null}

            <div hidden={visualMode} className={cn('h-full flex-col items-center px-4 pb-28 pt-20 text-center', visualMode ? 'hidden' : 'flex')}>
                <h1 className="font-wide max-w-3xl break-words text-2xl leading-tight sm:text-4xl">{topic}</h1>
                <p className="mt-2 font-medium" style={{ color: look.color }}>{look.label} with {name}</p>

                <div className="relative flex min-h-0 w-full flex-1 items-center justify-center py-4">
                    <VoiceDisc seed={name + topic} subject={subject} level={level}
                        idle={isConnecting ? 1 : 0.4} tilt={isActive ? 0.2 : 0.75}
                        className="h-full max-h-[560px] max-w-full" />
                    {bubbles.map(bubble => (
                        <span key={bubble.id} className="drift-word pointer-events-none absolute bottom-1/4 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold text-[#17111d]"
                            style={{ left: `${bubble.x}%`, background: look.color }}>
                            {bubble.text}
                        </span>
                    ))}
                </div>

                <div className="flex min-h-[5.5rem] w-full max-w-3xl flex-col items-center justify-end">
                    {callError && <p role="alert" className="mb-2 rounded-lg bg-black/40 px-4 py-2 text-red-300">{callError}</p>}
                    {isActive ? (
                        words.length > 0 ? (
                            <p className="line-clamp-3 text-xl font-semibold leading-snug sm:text-2xl">
                                {words.map((word, i) => <span key={i} className="settle mr-[0.28em] inline-block">{word}</span>)}
                            </p>
                        ) : <p className="text-lg text-white/70">{isSpeaking ? `${name} is teaching` : 'Listening'}</p>
                    ) : (
                        <p role="status" className="text-lg text-white/70">
                            {isConnecting ? `Connecting to ${name}…`
                                : isFinished ? 'Lesson finished. Nice work.'
                                    : continueFromSession && hasPreviousSession ? 'Ready to continue your last session'
                                        : 'Press Start when you are ready'}
                        </p>
                    )}
                </div>
            </div>

            <div className="absolute inset-x-0 bottom-0 z-20 px-3 pb-4">
                <div className="relative mx-auto flex max-w-3xl items-center gap-2 overflow-hidden rounded-full border border-white/15 bg-black/60 p-2">
                    {isActive && (
                        <>
                            <span className="pl-3 font-mono text-lg tabular-nums" style={{ color: timeRemaining < 60 ? '#ff7a85' : undefined }}>
                                {minutes}:{seconds}
                            </span>
                            <span aria-hidden="true" className="absolute bottom-0 left-0 h-[3px] w-full origin-left transition-transform duration-1000 ease-linear"
                                style={{ background: look.color, transform: `scaleX(${played})` } as CSSProperties} />
                        </>
                    )}

                    <form className="flex min-w-0 flex-1 items-center gap-1"
                        onSubmit={event => {
                            event.preventDefault();
                            if (!sendText(draft)) return;
                            setDraft('');
                            setTranscriptOpen(true);
                        }}>
                        <input value={draft} onChange={event => setDraft(event.target.value)} disabled={!isActive}
                            aria-label="Type a message" maxLength={1000} autoComplete="off"
                            placeholder={isActive ? 'Type a reply' : 'Chat'}
                            className="min-h-11 w-full min-w-0 rounded-full bg-transparent px-3 text-base text-white placeholder:text-white/55 focus:bg-white/10 focus:outline-none focus-visible:outline-none disabled:cursor-not-allowed" />
                        {draft.trim() && isActive && (
                            <button type="submit" aria-label="Send message" className="btn btn-icon shrink-0 text-[#17111d]" style={{ background: look.color }}>
                                <SendHorizontal className="size-4" aria-hidden="true" />
                            </button>
                        )}
                    </form>

                    <button type="button" onClick={toggleMicrophone} disabled={!isActive}
                        aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                        className={cn(control, isMuted && '!border-red-400 !text-red-300')}>
                        {isMuted ? <MicOff className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
                        <span className="max-md:hidden">{isMuted ? 'Muted' : 'Mic On'}</span>
                    </button>

                    <button type="button" onClick={() => setTranscriptOpen(v => !v)}
                        aria-label="Transcript" aria-expanded={transcriptOpen}
                        className={cn(control, transcriptOpen && '!border-white bg-white/15')}>
                        <MessageSquare className="size-4" aria-hidden="true" />
                        <span className="max-md:hidden">Transcript</span>
                    </button>

                    {isFinished && (
                        <button type="button" onClick={handleRepeat} aria-label="Repeat" className={control}>
                            <RotateCcw className="size-4" aria-hidden="true" />
                            <span className="max-md:hidden">Repeat</span>
                        </button>
                    )}

                    <button type="button" onClick={isActive ? endCall : handleCall}
                        disabled={loadingPreviousSession || isConnecting}
                        className={cn('btn text-[#17111d] hover:brightness-110', isConnecting && 'animate-pulse')}
                        style={{ background: isActive ? '#ff7a85' : look.color }}>
                        {isActive ? <PhoneOff className="size-4" aria-hidden="true" /> : <Phone className="size-4" aria-hidden="true" />}
                        {isActive ? 'End Session'
                            : isConnecting ? 'Connecting...'
                                : continueFromSession && hasPreviousSession ? 'Continue'
                                    : 'Start Session'}
                    </button>
                </div>
            </div>

            {!visualMode && transcript && (
                <div className="sheet-in absolute inset-x-3 bottom-24 z-20 mx-auto max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#120d18]">
                    {transcript}
                </div>
            )}

            {isGeneratingRecap && (
                <div role="status" className="shade-in absolute inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-black/85 px-6 text-center">
                    <VoiceDisc seed={name + topic} subject={subject} className="w-40" />
                    <p className="font-wide text-2xl">Writing your recap</p>
                </div>
            )}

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
