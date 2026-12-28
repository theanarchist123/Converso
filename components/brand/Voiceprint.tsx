import { SLEEVE_INK, subjectLook, voiceSeed } from '@/lib/subjects';

interface VoiceprintProps {
    seed: string;
    subject?: string | null;
    /** Fewer rings for small sizes. */
    rings?: number;
    className?: string;
}

const POINTS = 60;

/** Static record whose grooves are derived from the companion's name. Decorative, so hidden from assistive tech. */
export default function Voiceprint({ seed, subject, rings = 13, className }: VoiceprintProps) {
    const { color } = subjectLook(subject);
    const { weights: w, phases: p } = voiceSeed(seed);
    const wave = (a: number, r: number) =>
        w[0] * Math.sin(3 * a + p[0] + r * 4) + w[1] * Math.sin(5 * a + p[1] - r * 5)
        + w[2] * Math.sin(8 * a + p[2] + r * 3) + w[3] * Math.sin(2 * a + p[3]);

    const ring = (radius: number, strength: number) => {
        let d = '';
        for (let i = 0; i < POINTS; i++) {
            const a = (i / POINTS) * Math.PI * 2;
            const r = 200 * (radius + strength * wave(a, radius));
            d += `${i ? 'L' : 'M'}${Math.round(200 + r * Math.cos(a))} ${Math.round(200 + r * Math.sin(a))}`;
        }
        return `${d}Z`;
    };

    return (
        <svg viewBox="0 0 400 400" className={className} aria-hidden="true" focusable="false">
            <path d={ring(0.94, 0.05)} fill={SLEEVE_INK} strokeLinejoin="round" suppressHydrationWarning />
            <g fill="none" stroke={color} strokeLinejoin="round">
                {Array.from({ length: rings }, (_, i) => {
                    const t = i / (rings - 1);
                    return (
                        <path key={i} d={ring(0.32 + t * 0.55, 0.05 + 0.085 * Math.sin(t * Math.PI))}
                            strokeWidth={(rings < 9 ? 7 : 2.4) + 2.2 * Math.sin(t * Math.PI)} suppressHydrationWarning />
                    );
                })}
            </g>
            <circle cx="200" cy="200" r="42" fill={color} />
            <circle cx="200" cy="200" r="6" fill={SLEEVE_INK} />
        </svg>
    );
}
