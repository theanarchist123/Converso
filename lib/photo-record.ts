import { SLEEVE_INK, voiceSeed } from './subjects';

export const HISTORY = 48;

const VERTEX = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

// A photograph pressed into a record. Opening the record lets the grooves close until only the photograph is left.
// Changing photograph sends one ring of grooves outward from the centre.
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 u_res, u_c, u_sa, u_sb, u_fa, u_fb;
uniform float u_r, u_open, u_mix, u_t, u_ka, u_kb, u_ta, u_tb;
uniform vec3 u_ca, u_cb, u_ink;
uniform vec4 u_w, u_p;
uniform float u_h[${HISTORY}];
uniform sampler2D u_a, u_b;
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
vec3 photo(sampler2D s, vec2 uv, vec3 tone, float tint){
    vec3 c = texture(s, uv).rgb;
    float l = dot(c, vec3(.299, .587, .114));
    vec3 duo = l < .55 ? mix(u_ink * .55, tone, l / .55) : mix(tone, vec3(1., .97, .92), (l - .55) / .45);
    return mix(c, duo, tint);
}
void main(){
    vec2 d = gl_FragCoord.xy - u_c;
    vec2 p = d / u_r;
    float r = length(p), a = atan(p.y, p.x);
    float px = 1. / u_r;
    float shut = 1. - u_open;

    float edge = .945 + .02 * wave(a, .9) * shut;
    float alpha = 1. - smoothstep(edge - px * 1.5, edge, r);
    if (alpha <= 0.) { o = vec4(0.); return; }

    float reach = length(max(u_c, u_res - u_c));
    float rr = length(d) / reach;
    float front = u_mix * 1.4 - .2;
    float moving = smoothstep(0., .06, u_mix) * (1. - smoothstep(.94, 1., u_mix));
    float band = exp(-pow((rr - front) / .15, 2.)) * moving;
    float grooves = max(shut, band);

    float h = height(p) * shut;
    const float e = .012;
    vec3 n = normalize(vec3(h - height(p + vec2(e, 0.)) * shut, h - height(p + vec2(0., e)) * shut, e * 2.6));
    float light = max(dot(n, normalize(vec3(-.55, .6, .62))), 0.);

    vec2 bend = (d / max(length(d), 1.)) * band * sin((rr - front) * 34.) * u_res.y * .035 + n.xy * shut * u_r * .05;
    vec3 col = photo(u_a, u_fa + (d + bend) / (u_ka * u_sa), u_ca, u_ta);
    if (u_mix > 0.) {
        vec3 next = photo(u_b, u_fb + (d + bend) / (u_kb * u_sb), u_cb, u_tb);
        col = mix(col, next, 1. - smoothstep(front - .012, front + .012, rr + .035 * wave(a, rr)));
    }
    // Lift the picture while it is a record: thin lines of it have to carry the whole image.
    vec3 pressed = mix(u_ca, col, .62) * (.38 + .95 * light) + vec3(1., .96, .9) * pow(light, 14.) * .16;
    col = mix(col, pressed, shut);

    float g = r * mix(30., 44., u_open) - h * 2.6 + wave(a, r) * .9;
    float w = fwidth(g);
    float line = 1. - smoothstep(0., w * 1.4, .5 - abs(fract(g) - .5) - mix(-w * 1.5, .145, grooves));
    col = mix(col, u_ink, line * .88 * smoothstep(.215, .24, r + u_open));

    float hub = 1. - smoothstep(.0, .55, u_open);
    col = mix(col, u_ink, (1. - smoothstep(.2, .2 + px * 1.5, r)) * hub);
    col = mix(col, u_ca * .9, (1. - smoothstep(.01, .01 + px * 1.5, abs(r - .165))) * .8 * hub);

    // Shade for the words that sit on the open photograph.
    vec2 at = gl_FragCoord.xy / u_res;
    float shade = 1. - .92 * pow(1. - at.y, 1.45) * mix(1., .88, at.x);
    shade *= 1. - .75 * smoothstep(.76, 1., at.y);
    col *= mix(1., shade, u_open);
    o = vec4(col * alpha, alpha);
}`;

export interface RecordPhoto {
    seed: string;
    color: string;
    /** How far the photo is pulled into the subject colour, 0..1. */
    tint: number;
    /** Point of interest, measured from the bottom left. */
    focus: [number, number];
}

export interface RecordFrame {
    x: number;
    y: number;
    radius: number;
    /** 0 is a record, 1 is the open photograph. */
    open: number;
    from: number;
    to: number;
    mix: number;
    zoomFrom: number;
    zoomTo: number;
    time: number;
    history: Float32Array;
}

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const clamp = (v: number, lo: number, hi: number) => (lo > hi ? 0.5 : Math.min(hi, Math.max(lo, v)));

/** Returns null when WebGL2 is missing, so the caller can show the plain photographs. */
export function createPhotoRecord(canvas: HTMLCanvasElement, photos: RecordPhoto[]) {
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return null;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Photo record shader failed:', gl.getProgramInfoLog(program));
        return null;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    const found = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
        if (!found.has(name)) found.set(name, gl.getUniformLocation(program, name));
        return found.get(name)!;
    };
    gl.uniform3fv(at('u_ink'), rgb(SLEEVE_INK));
    gl.uniform1i(at('u_a'), 0);
    gl.uniform1i(at('u_b'), 1);

    const looks = photos.map(photo => ({ ...photo, rgb: rgb(photo.color), voice: voiceSeed(photo.seed) }));
    const slots = photos.map(photo => {
        const texture = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        // Until the file arrives the record is pressed in the plain subject colour.
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
            new Uint8Array([...rgb(photo.color).map(v => Math.round(v * 150)), 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        return { texture, size: [1600, 1000] as [number, number] };
    });

    return {
        setPhoto(index: number, image: HTMLImageElement) {
            gl.bindTexture(gl.TEXTURE_2D, slots[index].texture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            slots[index].size = [image.naturalWidth, image.naturalHeight];
        },
        /** Positions are in CSS pixels with y down, like the rest of the page. */
        draw(frame: RecordFrame, width: number, height: number) {
            const ratio = Math.min(1.5, devicePixelRatio || 1, 2200 / width);
            const w = Math.round(width * ratio);
            const h = Math.round(height * ratio);
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            gl.viewport(0, 0, w, h);
            const x = frame.x * ratio;
            const y = h - frame.y * ratio;
            const radius = frame.radius * ratio;

            const place = (index: number, unit: number, zoom: number, suffix: 'a' | 'b') => {
                const { size, texture } = slots[index];
                const look = looks[index];
                const cover = Math.max(w / size[0], h / size[1]) * zoom;
                const pressed = (2.02 * radius) / Math.min(size[0], size[1]);
                const scale = pressed + (cover - pressed) * frame.open;
                const halfX = Math.min(radius, Math.max(x, w - x)) / (scale * size[0]);
                const halfY = Math.min(radius, Math.max(y, h - y)) / (scale * size[1]);
                gl.activeTexture(gl.TEXTURE0 + unit);
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.uniform1f(at(`u_k${suffix}`), scale);
                gl.uniform2f(at(`u_s${suffix}`), size[0], size[1]);
                gl.uniform2f(at(`u_f${suffix}`), clamp(look.focus[0], halfX, 1 - halfX), clamp(look.focus[1], halfY, 1 - halfY));
                gl.uniform3fv(at(`u_c${suffix}`), look.rgb);
                gl.uniform1f(at(`u_t${suffix}`), look.tint);
            };
            place(frame.from, 0, frame.zoomFrom, 'a');
            place(frame.to, 1, frame.zoomTo, 'b');

            const { voice } = looks[frame.from];
            gl.uniform2f(at('u_res'), w, h);
            gl.uniform2f(at('u_c'), x, y);
            gl.uniform1f(at('u_r'), radius);
            gl.uniform1f(at('u_open'), frame.open);
            gl.uniform1f(at('u_mix'), frame.mix);
            gl.uniform1f(at('u_t'), frame.time);
            gl.uniform4fv(at('u_w'), voice.weights);
            gl.uniform4fv(at('u_p'), voice.phases);
            gl.uniform1fv(at('u_h'), frame.history);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        destroy() {
            slots.forEach(slot => gl.deleteTexture(slot.texture));
            gl.deleteProgram(program);
        },
    };
}
