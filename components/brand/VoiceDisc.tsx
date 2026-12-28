'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import { SLEEVE_INK, subjectLook, voiceSeed } from '@/lib/subjects';
import { speechEnvelope } from '@/lib/voice-level';
import Voiceprint from './Voiceprint';

const HISTORY = 48;

const VERTEX = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

// Loudness enters at the label and travels outward, so the surface is a few seconds of speech.
const FRAGMENT = `#version 300 es
precision highp float;
uniform float u_res, u_t, u_tilt;
uniform vec3 u_col, u_ink;
uniform vec4 u_w, u_p;
uniform float u_h[${HISTORY}];
out vec4 o;

float heard(float r){
    float x = clamp(r, 0., .999) * ${HISTORY - 1}.;
    int i = int(x);
    return mix(u_h[i], u_h[min(i + 1, ${HISTORY - 1})], smoothstep(0., 1., fract(x)));
}
float wave(float a, float r){
    return u_w.x * sin(3.*a + u_p.x + r*4. + u_t*.22) + u_w.y * sin(5.*a + u_p.y - r*5. - u_t*.17)
         + u_w.z * sin(8.*a + u_p.z + r*3. + u_t*.3) + u_w.w * sin(2.*a + u_p.w - u_t*.1);
}
float height(vec2 p){
    float r = length(p);
    float body = smoothstep(.2, .36, r) * (1. - smoothstep(.8, .97, r));
    return heard((r - .2) / .75) * (.45 + 1.1 * wave(atan(p.y, p.x), r)) * body;
}
void main(){
    vec2 uv = (gl_FragCoord.xy / u_res) * 2. - 1.;
    float c = cos(u_tilt), s = sin(u_tilt);
    vec2 q = uv * (1. + .22 * s * uv.y);
    vec2 p = vec2(q.x, q.y / c);
    for (int i = 0; i < 6; i++) p.y = mix(p.y, (q.y - height(p) * .26 * s) / c, .75);

    float r = length(p), a = atan(p.y, p.x);
    float px = fwidth(r);
    float edge = .945 + .02 * wave(a, .9);
    float alpha = 1. - smoothstep(edge - px * 1.5, edge, r);
    if (alpha <= 0.) { o = vec4(0.); return; }

    float h = height(p);
    const float e = .012;
    vec3 n = normalize(vec3(h - height(p + vec2(e, 0.)), h - height(p + vec2(0., e)), e * 2.6));
    float light = dot(n, normalize(vec3(-.55, .6, .62)));
    vec3 col = u_col * (.42 + .82 * max(light, 0.));
    col += vec3(1., .96, .9) * pow(max(light, 0.), 14.) * .13;

    float g = r * 30. - h * 2.6 + wave(a, r) * .9;
    float w = fwidth(g);
    float d = abs(fract(g) - .5);
    float line = 1. - smoothstep(.13, .13 + w * 1.4, .5 - d);
    col = mix(col, u_ink, line * .86 * smoothstep(.215, .24, r));

    float label = 1. - smoothstep(.2, .2 + px * 1.5, r);
    col = mix(col, u_ink, label);
    float inner = 1. - smoothstep(.012, .012 + px * 1.5, abs(r - .165));
    col = mix(col, u_col * .9, inner * .8);
    o = vec4(col * alpha, alpha);
}`;

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

interface VoiceDiscProps {
    seed: string;
    subject?: string | null;
    /** Live loudness 0..1. While it holds null the disc hums with its own idle rhythm. */
    level?: RefObject<number | null>;
    /** How strongly the disc moves when nothing is playing. */
    idle?: number;
    /** 0 is face-on, 1.2 lies almost flat. */
    tilt?: number;
    className?: string;
}

export default function VoiceDisc({ seed, subject, level, idle = 1, tilt = 0, className }: VoiceDiscProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const redraw = useRef<() => void>(() => {});
    const [failed, setFailed] = useState(false);
    const target = useRef({ seed: voiceSeed(seed), color: rgb(subjectLook(subject).color), idle, tilt });
    target.current = { seed: voiceSeed(seed), color: rgb(subjectLook(subject).color), idle, tilt };

    useEffect(() => {
        const canvas = canvasRef.current;
        const gl = canvas?.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false });
        if (!canvas || !gl) { setFailed(true); return; }

        const program = gl.createProgram()!;
        for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
            const shader = gl.createShader(type)!;
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.error('VoiceDisc shader failed:', gl.getProgramInfoLog(program));
            setFailed(true);
            return;
        }
        gl.useProgram(program);
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const position = gl.getAttribLocation(program, 'a');
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

        const at = (name: string) => gl.getUniformLocation(program, name);
        const uniforms = { res: at('u_res'), t: at('u_t'), tilt: at('u_tilt'), col: at('u_col'), ink: at('u_ink'), w: at('u_w'), p: at('u_p'), h: at('u_h') };
        gl.uniform3fv(uniforms.ink, rgb(SLEEVE_INK));

        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const history = Float32Array.from({ length: HISTORY }, (_, i) => speechEnvelope(20 - i * 0.055) * target.current.idle);
        const color = [...target.current.color];
        const weights = [...target.current.seed.weights];
        const phases = [...target.current.seed.phases];
        let frame = 0;
        let visible = false;
        let last = 0;
        let carry = 0;
        let time = 20;

        const draw = (now: number) => {
            const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
            last = now;
            time += dt;
            const goal = target.current;
            const ease = still ? 1 : 1 - Math.exp(-dt * 5);
            for (let i = 0; i < 3; i++) color[i] += (goal.color[i] - color[i]) * ease;
            for (let i = 0; i < 4; i++) {
                weights[i] += (goal.seed.weights[i] - weights[i]) * ease;
                phases[i] += (goal.seed.phases[i] - phases[i]) * ease;
            }
            if (!still) {
                carry += dt;
                const live = level?.current;
                const heard = live ?? speechEnvelope(time) * goal.idle;
                while (carry > 1 / 60) {
                    history.copyWithin(1, 0);
                    history[0] = history[1] + (heard - history[1]) * 0.35;
                    carry -= 1 / 60;
                }
            }
            gl.uniform1f(uniforms.res, canvas.width);
            gl.uniform1f(uniforms.t, time);
            gl.uniform1f(uniforms.tilt, goal.tilt);
            gl.uniform3fv(uniforms.col, color);
            gl.uniform4fv(uniforms.w, weights);
            gl.uniform4fv(uniforms.p, phases);
            gl.uniform1fv(uniforms.h, history);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        };
        const loop = (now: number) => {
            draw(now);
            frame = requestAnimationFrame(loop);
        };
        const start = () => {
            cancelAnimationFrame(frame);
            last = 0;
            if (!visible || document.hidden) return;
            frame = requestAnimationFrame(still ? draw : loop);
        };
        const resize = new ResizeObserver(() => {
            const size = Math.min(1400, Math.round(canvas.clientWidth * Math.min(1.5, devicePixelRatio)));
            if (!size) return;
            canvas.width = canvas.height = size;
            gl.viewport(0, 0, size, size);
            start();
        });
        const watch = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            start();
        });
        redraw.current = () => { if (still) start(); };
        resize.observe(canvas);
        watch.observe(canvas);
        document.addEventListener('visibilitychange', start);
        return () => {
            cancelAnimationFrame(frame);
            resize.disconnect();
            watch.disconnect();
            document.removeEventListener('visibilitychange', start);
            gl.deleteProgram(program);
            gl.deleteBuffer(buffer);
        };
        // The loop reads live props from `target`, so only the audio source restarts it.
    }, [level]);

    // With reduced motion there is no loop, so repaint when the record changes.
    useEffect(() => redraw.current(), [seed, subject, tilt]);

    return (
        <div className={cn('relative aspect-square', className)} aria-hidden="true">
            {failed
                ? <Voiceprint seed={seed} subject={subject} className="size-full" />
                : <canvas ref={canvasRef} className="block size-full" />}
        </div>
    );
}
