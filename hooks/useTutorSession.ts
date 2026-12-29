import { useCallback, useEffect, useRef, useState } from 'react';
import { generateSessionRecap, getLastSessionTranscript, saveSessionTranscript } from '@/lib/actions/session.actions';
import { applyClassroomMessage, clearBoard, createClassroomBoard, type ClassroomBoard } from '@/lib/classroom/board';
import { asksToClear, createPacer } from '@/lib/classroom/pacing';
import type { SessionMode } from '@/lib/classroom/schemas';
import { configureAssistant } from '@/lib/utils';
import { vapi } from '@/lib/vapi.sdk';
import type { SavedMessage, SessionRecap } from '@/types/messages';

export enum CallStatus {
    INACTIVE = 'INACTIVE',
    CONNECTING = 'CONNECTING',
    ACTIVE = 'ACTIVE',
    FINISHED = 'FINISHED',
}

interface ClientMessage {
    type?: unknown;
    call?: { id?: unknown };
    callId?: unknown;
    role?: unknown;
    transcript?: unknown;
    transcriptType?: unknown;
    input?: unknown;
}

interface TutorCall {
    status: CallStatus.CONNECTING | CallStatus.ACTIVE | CallStatus.FINISHED;
    classroomId: string | null;
    providerId?: string;
    startedAt: number | null;
    messages: SavedMessage[];
    board: ClassroomBoard;
    pendingVisuals: ClientMessage[];
    /** Holds visuals until the tutor's voice reaches them. */
    pacer: ReturnType<typeof createPacer<ClientMessage>>;
}

interface TutorSessionOptions {
    companionId: string;
    name: string;
    subject: string;
    topic: string;
    style: string;
    voice: string;
    duration: number;
    continueFromSession: boolean;
    onAssistantFinal: (text: string) => void;
}

function messageCallId(message: ClientMessage) {
    const id = message.call?.id ?? message.callId;
    return typeof id === 'string' ? id : undefined;
}

export function useTutorSession({
    companionId, name, subject, topic, style, voice, duration, continueFromSession, onAssistantFinal,
}: TutorSessionOptions) {
    const [callStatus, setCallStatus] = useState(CallStatus.INACTIVE);
    const [callError, setCallError] = useState<string | null>(null);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [messages, setMessages] = useState<SavedMessage[]>([]);
    const [recap, setRecap] = useState<SessionRecap | null>(null);
    const [isGeneratingRecap, setIsGeneratingRecap] = useState(false);
    const [loadingPreviousSession, setLoadingPreviousSession] = useState(continueFromSession);
    const [hasPreviousSession, setHasPreviousSession] = useState(false);
    const [timeRemaining, setTimeRemaining] = useState(duration * 60);
    const [liveTranscript, setLiveTranscript] = useState('');
    const [board, setBoard] = useState(createClassroomBoard);
    const callRef = useRef<TutorCall | null>(null);
    const startingRef = useRef(false);

    const finish = useCallback((call: TutorCall) => {
        if (call.status === CallStatus.FINISHED) return;
        call.pacer.flush();
        call.status = CallStatus.FINISHED;
        call.pendingVisuals = [];
        const isCurrent = () => callRef.current === call;
        if (isCurrent()) {
            setCallStatus(CallStatus.FINISHED);
            setIsSpeaking(false);
        }

        const snapshot = call.messages;
        if (call.startedAt === null || snapshot.length === 0) return;
        void (async () => {
            try {
                await saveSessionTranscript(companionId, snapshot);
                if (!isCurrent()) return;
                setIsGeneratingRecap(true);
                const result = await generateSessionRecap(snapshot, name, subject, topic);
                if (isCurrent()) setRecap(result);
            } catch (error) {
                console.error('Unable to finalize the tutor session', error);
            } finally {
                if (isCurrent()) setIsGeneratingRecap(false);
            }
        })();
    }, [companionId, name, subject, topic]);

    const endCall = useCallback(() => {
        const call = callRef.current;
        if (call?.status !== CallStatus.ACTIVE) return;
        // SDK stop may emit call-end as well. Both paths finalize the same call once.
        try {
            vapi.stop();
        } finally {
            finish(call);
        }
    }, [finish]);

    const showVisual = useCallback((call: TutorCall, message: ClientMessage) => {
        const id = messageCallId(message);
        if (callRef.current !== call || call.status !== CallStatus.ACTIVE || !call.classroomId) return;
        if (id && id !== call.providerId) return;
        const updated = applyClassroomMessage(call.board, message, {
            sessionId: call.classroomId,
            offsetMs: Math.round(performance.now() - (call.startedAt ?? 0)),
            coding: subject === 'coding',
        });
        if (updated === call.board) return;
        call.board = updated;
        setBoard(updated);
    }, [subject]);

    const wipe = useCallback((call: TutorCall) => {
        // Drawings still waiting for the voice belong to the old board.
        call.pacer.drop();
        call.board = clearBoard(call.board);
        if (callRef.current === call) setBoard(call.board);
    }, []);

    useEffect(() => {
        if (!continueFromSession) return;
        let current = true;
        setLoadingPreviousSession(true);
        void getLastSessionTranscript(companionId).then(previous => {
            if (current && callRef.current === null && previous.length > 0) {
                setMessages(previous);
                setHasPreviousSession(true);
            }
        }).finally(() => { if (current) setLoadingPreviousSession(false); });
        return () => { current = false; };
    }, [companionId, continueFromSession]);

    useEffect(() => {
        const onCallStart = () => {
            const call = callRef.current;
            if (call?.status !== CallStatus.CONNECTING) return;
            call.status = CallStatus.ACTIVE;
            call.startedAt = performance.now();
            setCallStatus(CallStatus.ACTIVE);
        };

        const onCallEnd = () => {
            const call = callRef.current;
            if (call) finish(call);
        };

        const onMessage = (data: unknown) => {
            const call = callRef.current;
            if (!call || call.status === CallStatus.FINISHED || !data || typeof data !== 'object') return;
            const message = data as ClientMessage;
            const id = messageCallId(message);
            if (id && call.providerId && id !== call.providerId) return;

            if (message.type === 'tool-calls') {
                if (!call.classroomId || call.status !== CallStatus.ACTIVE || call.startedAt === null) return;
                if (!call.providerId) {
                    if (call.pendingVisuals.length < 16) call.pendingVisuals.push(message);
                } else {
                    call.pacer.push(message);
                }
                return;
            }
            if (message.type === 'voice-input' && typeof message.input === 'string') {
                call.pacer.queue(message.input);
                return;
            }
            if (message.type === 'user-interrupted') {
                call.pacer.stopped();
                return;
            }

            const { role, transcript, transcriptType } = message;
            if (message.type !== 'transcript' || typeof transcript !== 'string' || (role !== 'assistant' && role !== 'user')) return;
            if (role === 'assistant') call.pacer.heard(transcript, transcriptType === 'final');
            if (transcriptType === 'final') {
                if (role === 'user' && call.classroomId && asksToClear(transcript)) wipe(call);
                call.messages = [...call.messages, { role, content: transcript }];
                setMessages(call.messages);
                setLiveTranscript(role === 'assistant' ? transcript : '');
                if (role === 'assistant' && !call.classroomId) onAssistantFinal(transcript);
            } else if (transcriptType === 'partial' && role === 'assistant') {
                setLiveTranscript(transcript);
            }
        };

        const onSpeechStart = () => {
            if (callRef.current?.status !== CallStatus.ACTIVE) return;
            callRef.current.pacer.started();
            setIsSpeaking(true);
        };
        const onSpeechEnd = () => {
            if (callRef.current?.status === CallStatus.ACTIVE) callRef.current.pacer.stopped();
            setIsSpeaking(false);
        };
        const onError = (error: Error) => {
            const call = callRef.current;
            if (!call || call.status === CallStatus.FINISHED) return;
            const ejected = error.message?.includes('Meeting ended due to ejection');
            if (ejected || call.status === CallStatus.ACTIVE) {
                finish(call);
                vapi.stop();
                if (!ejected) setCallError('The tutor call disconnected. You can start again.');
            }
            // During startup, the SDK resolves with null after it emits error.
        };

        vapi.on('call-start', onCallStart);
        vapi.on('call-end', onCallEnd);
        vapi.on('message', onMessage);
        vapi.on('speech-start', onSpeechStart);
        vapi.on('speech-end', onSpeechEnd);
        vapi.on('error', onError);

        return () => {
            vapi.off('call-start', onCallStart);
            vapi.off('call-end', onCallEnd);
            vapi.off('message', onMessage);
            vapi.off('speech-start', onSpeechStart);
            vapi.off('speech-end', onSpeechEnd);
            vapi.off('error', onError);
            const call = callRef.current;
            callRef.current = null;
            if (call && call.status !== CallStatus.FINISHED) {
                finish(call);
                if (!startingRef.current) vapi.stop();
            }
        };
    }, [finish, onAssistantFinal, wipe]);

    useEffect(() => {
        const startedAt = callRef.current?.startedAt;
        if (callStatus !== CallStatus.ACTIVE || startedAt == null || duration <= 0) return;
        const timer = setInterval(() => {
            const remaining = Math.max(0, Math.ceil((startedAt + duration * 60_000 - performance.now()) / 1000));
            setTimeRemaining(remaining);
            if (remaining === 0) endCall();
        }, 1000);
        return () => clearInterval(timer);
    }, [callStatus, duration, endCall]);

    async function startCall(mode: SessionMode, previousMessages: SavedMessage[] = []) {
        if (startingRef.current || (callRef.current && callRef.current.status !== CallStatus.FINISHED)) return;
        if (mode === 'classroom' && typeof globalThis.crypto?.randomUUID !== 'function') {
            setCallError('Open Converso over HTTPS or on localhost to start a Visual Classroom session.');
            return;
        }
        const call: TutorCall = {
            status: CallStatus.CONNECTING,
            classroomId: mode === 'classroom' ? crypto.randomUUID() : null,
            startedAt: null,
            messages: previousMessages,
            board: createClassroomBoard(),
            pendingVisuals: [],
            pacer: createPacer<ClientMessage>(message => showVisual(call, message)),
        };
        callRef.current = call;
        startingRef.current = true;
        setCallStatus(CallStatus.CONNECTING);
        setCallError(null);
        setIsMuted(false);
        setIsSpeaking(false);
        setTimeRemaining(duration * 60);
        setRecap(null);
        setIsGeneratingRecap(false);
        setLiveTranscript('');
        setMessages(previousMessages);
        setBoard(call.board);

        try {
            const started = await vapi.start(configureAssistant(voice, style, duration, { name, subject, topic, previousMessages }, mode));
            if (callRef.current !== call) {
                if (started) vapi.stop();
                return;
            }
            if (!started) throw new Error('Tutor call did not start');
            call.providerId = started.id;
            for (const message of call.pendingVisuals) call.pacer.push(message);
            call.pendingVisuals = [];
        } catch (error) {
            if (callRef.current !== call || call.status === CallStatus.FINISHED) return;
            console.error('Unable to start Converso tutor session', error);
            finish(call);
            setCallStatus(CallStatus.INACTIVE);
            setCallError('Unable to connect to your tutor. Please try again.');
        } finally {
            startingRef.current = false;
        }
    }

    function wipeBoard() {
        if (callRef.current) wipe(callRef.current);
    }

    /** A typed reply. Vapi sends no transcript for it, so it is recorded here. */
    function sendText(text: string) {
        const call = callRef.current;
        const content = text.trim();
        if (call?.status !== CallStatus.ACTIVE || !content) return false;
        vapi.send({ type: 'add-message', message: { role: 'user', content } });
        call.messages = [...call.messages, { role: 'user', content }];
        setMessages(call.messages);
        if (call.classroomId && asksToClear(content)) wipe(call);
        return true;
    }

    function toggleMicrophone() {
        if (callRef.current?.status !== CallStatus.ACTIVE) return;
        const muted = !vapi.isMuted();
        vapi.setMuted(muted);
        setIsMuted(muted);
    }

    return {
        callStatus, callError, isSpeaking, isMuted, messages, recap, isGeneratingRecap,
        loadingPreviousSession, hasPreviousSession, timeRemaining, liveTranscript, board,
        startCall, endCall, toggleMicrophone, sendText, wipeBoard, dismissRecap: () => setRecap(null),
    };
}
