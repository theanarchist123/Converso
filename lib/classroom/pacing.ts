/** Slightly under normal tutor speed, so an estimate errs towards the drawing arriving with the words. */
const WORDS_PER_SECOND = 2.6;
const LONGEST_WAIT = 20_000;

const count = (text: string) => text.split(/\s+/).filter(Boolean).length;

/**
 * Keeps the board in step with the voice. The tutor's commands arrive as fast as they are thought of, while the
 * sentences before them are still being spoken. Each one waits here until the voice has caught up with it.
 */
export function createPacer<T>(show: (item: T) => void) {
    let queued = 0; // words handed to the voice so far
    let said = 0; // words finished
    let saying = 0; // words of the sentence in progress
    let speaking = false;
    let waiting: { item: T; at: number; timer: ReturnType<typeof setTimeout> }[] = [];

    const releaseWhile = (ready: (at: number) => boolean) => {
        while (waiting.length && ready(waiting[0].at)) {
            const next = waiting.shift()!;
            clearTimeout(next.timer);
            show(next.item);
        }
    };
    // Heard and written words never match exactly, so two words of slack.
    const catchUp = () => releaseWhile(at => said + saying >= at - 2);
    const release = () => releaseWhile(() => true);
    const settle = () => {
        said = queued;
        saying = 0;
        release();
    };

    return {
        push(item: T) {
            const behind = queued - said - saying;
            const busy = behind > 2 || (queued === 0 && speaking);
            if (!waiting.length && !busy) return show(item);
            const wait = Math.min(LONGEST_WAIT, behind > 0 ? (behind / WORDS_PER_SECOND) * 1000 + 1500 : 6000);
            const entry = { item, at: queued, timer: setTimeout(() => {
                // The words never showed up. Release this and anything older, in order.
                const index = waiting.indexOf(entry);
                for (let i = 0; i <= index; i++) releaseWhile(at => at <= entry.at);
            }, wait) };
            waiting.push(entry);
        },
        /** Text was sent to the voice. */
        queue(text: string) { queued += count(text); },
        /** Words the student has heard. */
        heard(text: string, finished: boolean) {
            if (finished) {
                said += count(text);
                saying = 0;
            } else saying = count(text);
            catchUp();
        },
        started() { speaking = true; },
        /** Silence: everything sent to the voice has been said, or was cut off. */
        stopped() {
            speaking = false;
            settle();
        },
        flush: release,
        drop() {
            waiting.forEach(entry => clearTimeout(entry.timer));
            waiting = [];
        },
    };
}

/** The student asked for an empty board. Acting on it here means it works even if the tutor forgets. */
export function asksToClear(text: string) {
    return /\b(clear|erase|wipe|clean|empty|rub)\b[^.?!]{0,30}\b(board|whiteboard|everything|screen)\b/i.test(text)
        && !/\b(don'?t|do not|never|without|why|did you|instead of)\b/i.test(text);
}
