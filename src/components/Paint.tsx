'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { HIDDEN, makeLayers, outline, type Strand } from './drips';
import { INTRO_DONE, INTRO_OPENING } from './Intro';

const PICTURES = '.hero-card-img, .feat-card-img, .proj-card-img';

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
/**
 * The paint behind the page. It melts down from the top as far as the reader has scrolled; every drip
 * follows at its own pace, so the paint keeps running for a moment after the scroll stops. Pictures turn
 * from grey to colour as it reaches them.
 */
export default function Paint() {
    const ref = useRef<SVGSVGElement>(null);
    const pathname = usePathname();

    useEffect(() => {
        const svg = ref.current!;
        const main = svg.parentElement!;
        const paths = [...svg.querySelectorAll('path')];
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let width = 0;
        let height = 0;
        let layers: Strand[][] = [];
        let pictures: { el: HTMLElement; top: number; height: number }[] = [];
        let line = HIDDEN; // where the paint has got to, down the page
        let raf = 0;
        let before = 0;

        const measure = () => {
            const box = main.getBoundingClientRect();
            height = box.height;
            if (box.width !== width) {
                width = box.width;
                layers = makeLayers(width, window.innerHeight);
                layers.flat().forEach((s) => { s.y = line; });
            }
            pictures = [...main.querySelectorAll<HTMLElement>(PICTURES)].map((el) => {
                const r = el.getBoundingClientRect();
                return { el, top: r.top - box.top, height: r.height };
            });
        };

        const goal = () => {
            if (still) return height + 100;
            const view = window.innerHeight;
            // Sits low in the window, and drops to its foot where the page runs out of scroll.
            const rest = document.documentElement.scrollHeight - view - window.scrollY;
            const at = view * (0.72 + 0.28 * clamp01(1 - rest / (view * 0.4))) - main.getBoundingClientRect().top;
            return at >= height ? height + 100 : at;
        };

        const draw = () => {
            layers.forEach((strands, i) => paths[i].setAttribute('d', outline(strands)));
            for (const p of pictures) {
                p.el.style.setProperty('--grey', (1 - clamp01((line - p.top) / p.height)).toFixed(2));
            }
        };

        const tick = (now: number) => {
            if (!still && document.querySelector('.intro')) {
                raf = 0; // INTRO_DONE wakes it
                return;
            }
            const dt = Math.min(0.05, (now - before) / 1000);
            before = now;
            const to = goal();
            // Unhurried while the page opens; quick enough to keep up once the reader scrolls.
            const most = (window.scrollY > 8 ? 4000 : 300) * dt;
            // After a long jump the paint picks up just above the window instead of running the whole way.
            const near = -main.getBoundingClientRect().top - 200;
            if (line < near) {
                line = near;
                layers.flat().forEach((s) => { s.y = Math.max(s.y, near); });
            }
            line = still ? to : line + Math.max(-most, Math.min(most, to - line));
            let moving = Math.abs(to - line) > 0.5;
            layers.forEach((strands) => {
                for (const s of strands) {
                    const gap = line + s.lead - s.y;
                    s.y += still ? gap : gap * (1 - Math.exp(-dt * s.pace));
                    if (Math.abs(gap) > 0.5) moving = true;
                }
            });
            draw();
            raf = moving ? requestAnimationFrame(tick) : 0;
        };
        const wake = () => {
            if (raf) return;
            before = performance.now();
            raf = requestAnimationFrame(tick);
        };

        // The intro has already covered the screen in paint, so its light opens onto a painted page.
        const settle = () => {
            line = goal();
            layers.flat().forEach((s) => { s.y = line + s.lead; });
            draw();
        };

        const resized = new ResizeObserver(() => {
            measure();
            wake();
        });
        resized.observe(main);
        window.addEventListener('scroll', wake, { passive: true });
        window.addEventListener('resize', wake);
        window.addEventListener(INTRO_OPENING, settle);
        window.addEventListener(INTRO_DONE, wake);
        return () => {
            cancelAnimationFrame(raf);
            resized.disconnect();
            window.removeEventListener('scroll', wake);
            window.removeEventListener('resize', wake);
            window.removeEventListener(INTRO_OPENING, settle);
            window.removeEventListener(INTRO_DONE, wake);
        };
    }, [pathname]); // every page starts out unpainted

    return (
        <svg ref={ref} className="paint" aria-hidden>
            <path className="paint-thin" />
            <path />
        </svg>
    );
}
