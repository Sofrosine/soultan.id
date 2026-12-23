'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { HIDDEN, makeLayers, outline } from './drips';
import { buildFrames, DARK_AT, END, type Frame, frameAt, IRIS_AT, TARGET_X } from './introMotion';

const LETTERS: [string, number][] = [['S', 142], ['O', 287], ['U', 450], ['L', TARGET_X], ['T', 721], ['A', 868], ['N', 1032]];
const FLOOR = 362;
const BONE = 50;
const SHOULDER = -17;
/** Lampshade profile from the back of the cap to the rim: distance along its axis, radius. */
const SHADE: [number, number][] = [[-15, 8], [-13, 10], [2, 10.5], [5, 13], [12, 17], [22, 23], [32, 29.5], [40, 34]];
const [RIM, RIM_R] = SHADE[SHADE.length - 1];
const BULB_AT = 27;
const BLOOM_R = 62;

/** How far down the screen each stomp brings the paint. The last goes well past the foot, so all of it is covered. */
const COATS = [0.1, 0.32, 0.58, 1.5];

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const deg = (rad: number) => (rad * 180) / Math.PI;

function createRig(root: HTMLElement) {
    const el = Object.fromEntries(
        [...root.querySelectorAll<SVGElement>('[data-part]')].map((e) => [e.dataset.part!, e]),
    );
    const set = (part: string, attrs: Record<string, string | number>) => {
        for (const k in attrs) el[part].setAttribute(k, String(attrs[k]));
    };

    const svg = root.querySelector<SVGSVGElement>('.intro-stage')!;

    return (f: Frame, t: number) => {
        set('lamp', { transform: `translate(${f.x} ${FLOOR - f.y}) rotate(${f.tilt})`, visibility: 'visible' });
        const lift = clamp01(f.y / 170);
        set('shadow', { transform: `translate(${f.x} ${FLOOR + 2}) scale(${1 - lift * 0.45} 1)`, opacity: 1 - lift * 0.8 });

        // Two-bone arm from shoulder to head, elbow always behind.
        const dist = Math.min(Math.hypot(f.lean, f.reach), BONE * 2 - 0.5);
        const aim = Math.atan2(f.lean, f.reach);
        const bend = Math.acos(dist / 2 / BONE);
        const lower = aim + bend;
        const upper = aim - bend;
        const ex = Math.sin(lower) * BONE;
        const ey = SHOULDER - Math.cos(lower) * BONE;
        const hx = ex + Math.sin(upper) * BONE;
        const hy = ey - Math.cos(upper) * BONE;
        set('lower', { transform: `translate(0 ${SHOULDER}) rotate(${deg(lower)})` });
        set('upper', { transform: `translate(${ex} ${ey}) rotate(${deg(upper)})` });
        set('elbow', { transform: `translate(${ex} ${ey})` });
        set('head', { transform: `translate(${hx} ${hy}) rotate(${f.pitch})` });

        // The shade is a turned solid: each circle along its axis projects to an ellipse at this yaw.
        const yaw = (f.yaw * Math.PI) / 180;
        const along = Math.cos(yaw);
        const open = Math.abs(Math.sin(yaw));
        const side = SHADE.map(([a, r]) => `${-a * along} ${-r}`);
        const back = SHADE.map(([a, r]) => `${-a * along} ${r}`).reverse();
        set('shade', { d: `M${side.join('L')}L${back.join('L')}Z` });
        set('cap', { cx: 13 * along, rx: 10 * open + 2.5 * along, ry: 10 });
        const rimX = -RIM * along;
        set('rim', { cx: rimX, rx: RIM_R * open, ry: RIM_R });
        set('inside', { cx: rimX, rx: (RIM_R - 2.4) * open, ry: RIM_R - 2.4 });
        set('mouth', { cx: rimX, rx: (RIM_R - 2.4) * open, ry: RIM_R - 2.4 });
        set('bulb', { cx: -BULB_AT * along });

        set('letter', { transform: `scale(${1 + (1 - f.letter) * 0.22} ${f.letter})` });

        // The room goes dark around the lamp's own pool of light.
        const dark = clamp01((t - DARK_AT) / 0.6);
        const lx = f.x + hx - BULB_AT * along;
        const ly = FLOOR - f.y + hy;
        const light = `translate(${lx} ${ly})`;
        set('dusk', { opacity: dark * dark * (3 - 2 * dark), transform: light });

        // Iris: the light draws in for a beat, then rushes at the screen, and the page opens up inside it.
        const u = clamp01((t - IRIS_AT) / (END - IRIS_AT));
        const breath = 1 - 0.3 * Math.sin(Math.PI * clamp01(u / 0.25));
        let bloom = breath;
        if (u > 0) {
            const m = svg.getScreenCTM()!;
            const cx = m.a * lx + m.e;
            const cy = m.d * ly + m.f;
            const corner = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
            const edge = corner * 1.7 * u ** 3;
            // The page starts late and trails the light with a wide soft rim, so it surfaces out of white.
            const page = corner * 1.7 * clamp01((u - 0.3) / 0.7) ** 2.4;
            root.style.maskImage = `radial-gradient(circle at ${cx}px ${cy}px, transparent ${page * 0.6}px, #000 ${page}px)`;
            bloom = Math.max(breath, (edge * 1.15) / (BLOOM_R * 0.22 * m.a));
        }
        set('bloom', { opacity: dark, transform: `${light} scale(${bloom})` });
    };
}

/** Sent on window when the light starts to open onto the page; not sent if the intro is skipped before that. */
export const INTRO_OPENING = 'intro:opening';
/** Sent on window once the intro has left the page. */
export const INTRO_DONE = 'intro:done';

/** Paint melting down the backdrop: each stomp sets it running further, fast at first and then oozing. */
function createPaint(svg: SVGSVGElement, stomps: number[]) {
    const { clientWidth: width, clientHeight: height } = svg;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const paths = [...svg.querySelectorAll('path')];
    const layers = makeLayers(width, height);
    return (t: number) => {
        if (t < stomps[0]) return;
        layers.forEach((strands, i) => {
            for (const s of strands) {
                s.y = HIDDEN;
                stomps.forEach((at, n) => {
                    const ran = Math.min(t, stomps[n + 1] ?? t) - at;
                    if (ran > 0) s.y += (COATS[n] * height + s.lead - s.y) * (1 - Math.exp(-ran * s.pace));
                });
            }
            paths[i].setAttribute('d', outline(strands));
        });
    };
}

// Switching language remounts the root layout; the intro belongs to the page load only.
let played = false;

/** Opening animation on every full page load, after Pixar's ident. A click or any key skips it. */
export default function Intro({ skip }: { skip: string }) {
    const ref = useRef<HTMLDivElement>(null);
    const [done, setDone] = useState(played);
    const finish = useCallback(() => {
        played = true;
        setDone(true);
    }, []);

    useEffect(() => {
        if (done) window.dispatchEvent(new Event(INTRO_DONE));
    }, [done]);

    useEffect(() => {
        const root = ref.current;
        if (done || !root) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
        const { frames, stomps } = buildFrames();
        const draw = createRig(root);
        const melt = createPaint(root.querySelector<SVGSVGElement>('.intro-paint')!, stomps);
        let opening = false;
        // Changes nothing by itself: it is the clock, which pauses with the tab and reports the end.
        const clock = root.animate([{ opacity: 1 }, { opacity: 1 }], END * 1000);
        clock.onfinish = finish;
        let raf = 0;
        const tick = () => {
            const t = Number(clock.currentTime ?? 0) / 1000;
            draw(frameAt(frames, t), t);
            melt(t);
            if (!opening && t >= IRIS_AT) {
                opening = true;
                window.dispatchEvent(new Event(INTRO_OPENING));
            }
            raf = requestAnimationFrame(tick);
        };
        tick();
        window.addEventListener('keydown', finish);
        return () => {
            cancelAnimationFrame(raf);
            clock.cancel();
            window.removeEventListener('keydown', finish);
        };
    }, [done, finish]);

    if (done) return null;
    return (
        <div ref={ref} className="intro" onClick={finish}>
            <noscript><style>{'.intro{display:none!important}body{overflow:auto!important}'}</style></noscript>
            <svg className="paint intro-paint" preserveAspectRatio="none" aria-hidden>
                <path className="paint-thin" />
                <path />
            </svg>
            <svg className="intro-stage" viewBox="0 0 1200 600" aria-hidden>
                <defs>
                    {/* Across a round bar or shade: lit from the upper left, with bounce light on the far edge. */}
                    <linearGradient id="in-shade" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#b4b6b9" />
                        <stop offset="0.14" stopColor="#e9eaec" />
                        <stop offset="0.3" stopColor="#ffffff" />
                        <stop offset="0.52" stopColor="#cfd1d4" />
                        <stop offset="0.82" stopColor="#85888c" />
                        <stop offset="0.94" stopColor="#74777b" />
                        <stop offset="1" stopColor="#a2a4a8" />
                    </linearGradient>
                    <linearGradient id="in-rod" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0" stopColor="#9b9ea2" />
                        <stop offset="0.35" stopColor="#ffffff" />
                        <stop offset="1" stopColor="#6d7074" />
                    </linearGradient>
                    <linearGradient id="in-side" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0" stopColor="#8d9094" />
                        <stop offset="0.28" stopColor="#f4f5f6" />
                        <stop offset="0.6" stopColor="#a9acb0" />
                        <stop offset="1" stopColor="#5f6266" />
                    </linearGradient>
                    <linearGradient id="in-top" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#ffffff" />
                        <stop offset="1" stopColor="#b9bcc0" />
                    </linearGradient>
                    <radialGradient id="in-inside">
                        <stop offset="0" stopColor="#ffffff" />
                        <stop offset="0.45" stopColor="#f1f1f1" />
                        <stop offset="0.85" stopColor="#c3c5c8" />
                        <stop offset="1" stopColor="#97999d" />
                    </radialGradient>
                    <radialGradient id="in-bulb" cx="0.4" cy="0.36">
                        <stop offset="0.3" stopColor="#ffffff" />
                        <stop offset="1" stopColor="#dcdee0" />
                    </radialGradient>
                    <radialGradient id="in-shadow">
                        <stop offset="0" stopColor="#000" stopOpacity="0.42" />
                        <stop offset="0.5" stopColor="#000" stopOpacity="0.16" />
                        <stop offset="1" stopColor="#000" stopOpacity="0" />
                    </radialGradient>
                    <radialGradient id="in-dusk" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="330">
                        <stop offset="0" stopOpacity="0.12" />
                        <stop offset="0.16" stopOpacity="0.38" />
                        <stop offset="0.4" stopOpacity="0.74" />
                        <stop offset="0.7" stopOpacity="0.94" />
                        <stop offset="1" stopOpacity="1" />
                    </radialGradient>
                    <radialGradient id="in-bloom">
                        <stop offset="0" stopColor="#fff" />
                        <stop offset="0.22" stopColor="#fff" stopOpacity="0.9" />
                        <stop offset="0.45" stopColor="#fff" stopOpacity="0.3" />
                        <stop offset="1" stopColor="#fff" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="in-fade" gradientUnits="userSpaceOnUse" x1="0" y1={FLOOR} x2="0" y2={FLOOR + 90}>
                        <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
                        <stop offset="1" stopColor="#fff" stopOpacity="0" />
                    </linearGradient>
                    <mask id="in-gloss" maskUnits="userSpaceOnUse" x="-2000" y={FLOOR} width="5200" height="200">
                        <rect x="-2000" y={FLOOR} width="5200" height="200" fill="url(#in-fade)" />
                    </mask>
                    <clipPath id="in-mouth"><ellipse data-part="mouth" /></clipPath>
                </defs>

                {/* Glossy floor: the whole stage mirrored, fading out. */}
                <g mask="url(#in-gloss)">
                    <use href="#in-stage" transform={`translate(0 ${FLOOR * 2}) scale(1 -1)`} />
                </g>
                <ellipse data-part="shadow" rx="58" ry="7" fill="url(#in-shadow)" opacity="0" />

                <g id="in-stage">
                    {LETTERS.map(([char, x]) => (
                        <g key={char} transform={`translate(${x} ${FLOOR})`}>
                            <text data-part={x === TARGET_X ? 'letter' : undefined} className="intro-letter" textAnchor="middle">{char}</text>
                        </g>
                    ))}

                    <g data-part="lamp" visibility="hidden">
                        <g data-part="lower">
                            <rect x="2.5" y={-BONE} width="4" height={BONE} rx="2" fill="#7d8084" />
                            <path d="M-1 -6l3 -1.6l-6 -1.6l6 -1.6l-6 -1.6l6 -1.6l-6 -1.6l6 -1.6l-6 -1.6l6 -1.6l-6 -1.6l3 -1.6V-45" fill="none" stroke="#8b8e92" strokeWidth="1.1" strokeLinejoin="round" />
                            <rect x="-6.5" y={-BONE} width="4.6" height={BONE} rx="2.3" fill="url(#in-rod)" />
                        </g>
                        <g data-part="upper">
                            <rect x="2.5" y={-BONE} width="4" height={BONE} rx="2" fill="#7d8084" />
                            <rect x="-6.5" y={-BONE} width="4.6" height={BONE} rx="2.3" fill="url(#in-rod)" />
                        </g>
                        <g data-part="elbow">
                            <circle r="8" fill="url(#in-side)" />
                            <circle r="5.6" fill="url(#in-top)" />
                            <circle r="1.7" fill="#75787c" />
                        </g>

                        {/* Base: a weighted disc with a hub. */}
                        <path d="M-37 -6V-3A37 6.5 0 0 0 37 -3V-6Z" fill="url(#in-side)" />
                        <ellipse cy="-6" rx="37" ry="6.5" fill="url(#in-top)" />
                        <path d="M-15 -7Q-11 -9 -9 -17A9 3 0 0 1 9 -17Q11 -9 15 -7A15 3 0 0 1 -15 -7Z" fill="url(#in-side)" />

                        <g data-part="head">
                            <ellipse data-part="cap" fill="url(#in-shade)" />
                            <path data-part="shade" fill="url(#in-shade)" />
                            <ellipse data-part="rim" fill="url(#in-shade)" />
                            <ellipse data-part="inside" fill="url(#in-inside)" />
                            <g clipPath="url(#in-mouth)">
                                <circle data-part="bulb" r="13" fill="url(#in-bulb)" stroke="#b9bbbe" strokeWidth="0.6" />
                            </g>
                        </g>
                    </g>
                </g>

                <rect data-part="dusk" x="-5000" y="-5000" width="10000" height="10000" fill="url(#in-dusk)" opacity="0" />
                <circle data-part="bloom" r={BLOOM_R} fill="url(#in-bloom)" opacity="0" />
            </svg>
            <button type="button" className="intro-skip">{skip}</button>
        </div>
    );
}
