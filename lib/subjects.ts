/** One source of truth for how a subject looks anywhere in the product. */
export interface SubjectLook {
    label: string;
    /** Flat field colour. Always carries dark ink, never white text. */
    color: string;
    /** Room tone used behind a live session. */
    deep: string;
}

export const SLEEVE_INK = '#17111d';

export const subjectLooks: Record<string, SubjectLook> = {
    maths: { label: 'Maths', color: '#ffc53d', deep: '#211806' },
    science: { label: 'Science', color: '#ab90ff', deep: '#181130' },
    coding: { label: 'Coding', color: '#ff8fbe', deep: '#290f1e' },
    language: { label: 'Language', color: '#68b8ff', deep: '#0a1b2d' },
    history: { label: 'History', color: '#f0cf9b', deep: '#241a0e' },
    economics: { label: 'Economics', color: '#52d6a0', deep: '#092219' },
};

const fallback: SubjectLook = { label: 'Lesson', color: '#ff6a3d', deep: '#2a1109' };

export function subjectLook(subject?: string | null): SubjectLook {
    const key = subject?.toLowerCase() ?? '';
    return subjectLooks[key] ?? (key ? { ...fallback, label: key[0].toUpperCase() + key.slice(1) } : fallback);
}

export interface VoiceSeed {
    weights: [number, number, number, number];
    phases: [number, number, number, number];
}

/** The same text always produces the same voiceprint. */
export function voiceSeed(text: string): VoiceSeed {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    const next = () => {
        h = Math.imul(h ^ (h >>> 15), 2246822507);
        h = Math.imul(h ^ (h >>> 13), 3266489909);
        h ^= h >>> 16;
        return (h >>> 0) / 4294967296;
    };
    const raw = [0.35 + next(), 0.25 + next(), 0.15 + next() * 0.8, 0.1 + next() * 0.5];
    const total = raw.reduce((sum, value) => sum + value, 0);
    return {
        weights: raw.map(value => value / total) as VoiceSeed['weights'],
        phases: [next(), next(), next(), next()].map(value => value * Math.PI * 2) as VoiceSeed['phases'],
    };
}
