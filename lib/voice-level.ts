/** A believable speaking rhythm (0..1): phrases, syllables and pauses. Used when no real audio is playing. */
export function speechEnvelope(t: number) {
    const phrase = Math.max(0, Math.sin(t * 0.85) + 0.6) / 1.6;
    const syllable = Math.pow(Math.abs(Math.sin(t * 3.7 + Math.sin(t * 1.6) * 1.3)), 1.4);
    return 0.1 + phrase * syllable * 0.75;
}

/** Reads loudness from the visitor's microphone. Audio is measured in the page and never recorded or sent. */
export async function openMicrophone(onLevel: (level: number) => void) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    let smooth = 0;
    let frame = 0;
    const read = () => {
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += ((sample - 128) / 128) ** 2;
        const loud = Math.min(1, Math.sqrt(sum / samples.length) * 6);
        smooth += (loud - smooth) * (loud > smooth ? 0.5 : 0.12);
        onLevel(smooth);
        frame = requestAnimationFrame(read);
    };
    read();
    return () => {
        cancelAnimationFrame(frame);
        stream.getTracks().forEach(track => track.stop());
        void context.close();
    };
}
