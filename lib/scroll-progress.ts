import { useEffect, useRef, type RefObject } from 'react';

/**
 * Reports how far a tall section has scrolled past, in pixels and as 0..1.
 * The value trails the scrollbar slightly, so wheel steps read as one movement without taking over scrolling.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, onChange: (progress: number, pixels: number) => void) {
    const callback = useRef(onChange);
    callback.current = onChange;

    useEffect(() => {
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let current = -1;
        let frame = 0;
        let last = 0;

        const tick = (now: number) => {
            frame = 0;
            const node = ref.current;
            if (!node) return;
            const box = node.getBoundingClientRect();
            const length = Math.max(1, box.height - window.innerHeight);
            const goal = Math.min(length, Math.max(0, -box.top));
            const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
            last = now;
            // Jumps (anchors, reloads) land directly instead of replaying the whole section.
            const jump = current < 0 || Math.abs(goal - current) > window.innerHeight * 1.5;
            current = still || jump ? goal : current + (goal - current) * (1 - Math.exp(-dt * 11));
            if (Math.abs(goal - current) < 0.4) current = goal;
            callback.current(current / length, current);
            if (current !== goal) frame = requestAnimationFrame(tick);
            else last = 0;
        };
        const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

        wake();
        window.addEventListener('scroll', wake, { passive: true });
        window.addEventListener('resize', wake);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', wake);
            window.removeEventListener('resize', wake);
        };
    }, [ref]);
}
