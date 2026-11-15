'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { GOTO_EVENT, type Spot, spotFor } from './spots';

const OceanScene = dynamic(() => import('./OceanScene'), { ssr: false });

/** The loading screen never holds the page longer than this, whatever is still loading. */
const MAX_WAIT = 15000;

type Props = { name: string; label: string };

/**
 * The 3D ocean behind the homepage, Work, the projects and Contact. It lives in the layout, so moving between
 * those pages keeps the same scene and the camera swims from one spot to the next instead of reloading;
 * it sets off as soon as a page change starts (GOTO_EVENT from PageFrame), before the new page is in.
 * Its presence also switches the page to the ocean theme (see globals.css).
 */
export default function OceanBackground(props: Props) {
    const pathname = usePathname();
    // Where the camera is heading while the current page is on its way out; dropped once the page changes.
    const [heading, setHeading] = useState<{ from: string; spot: Spot } | null>(null);
    if (heading && heading.from !== pathname) setHeading(null); // arrived (or went back): the page decides again
    useEffect(() => {
        const go = (e: Event) => {
            const spot = spotFor((e as CustomEvent<string>).detail);
            // Bound for the homepage, aim for the surface: the dive follows the scroll once the page is there.
            if (spot) setHeading({ from: pathname, spot: spot === 'dive' ? 'surface' : spot });
        };
        window.addEventListener(GOTO_EVENT, go);
        return () => window.removeEventListener(GOTO_EVENT, go);
    }, [pathname]);
    const here = spotFor(pathname);
    if (!here) return null;
    return <Ocean spot={heading?.from === pathname ? heading.spot : here} {...props} />;
}

/**
 * Without WebGL or with reduced motion there is no scene, only the CSS gradient. A loading screen covers the
 * page until every texture is in, every shader is compiled and the fonts are loaded, so the dive starts
 * smooth. It is server-rendered, so it is there from the first paint.
 */
function Ocean({ spot, name, label }: Props & { spot: Spot }) {
    const [enabled, setEnabled] = useState(false);
    const [ready, setReady] = useState(false);
    const [fonts, setFonts] = useState(false);
    const [progress, setProgress] = useState(0);
    const onReady = useCallback(() => setReady(true), []);
    const onProgress = useCallback((share: number) => setProgress((p) => Math.max(p, share)), []);

    useEffect(() => {
        const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const gl = motion && document.createElement('canvas').getContext('webgl2');
        if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
        setEnabled(!!gl);
        if (!gl) setReady(true); // no scene to wait for
        const timer = setTimeout(() => setReady(true), MAX_WAIT);
        document.fonts.ready.then(() => setFonts(true));
        return () => clearTimeout(timer);
    }, []);

    // The dive always starts at the surface: no restoring the last scroll position on reload.
    useEffect(() => {
        if (spot !== 'dive') return;
        const restore = history.scrollRestoration;
        history.scrollRestoration = 'manual';
        window.scrollTo(0, 0);
        return () => {
            history.scrollRestoration = restore;
        };
    }, [spot]);

    const done = ready && fonts;
    // The scene's code arrives first (no count for that), then its textures, then shader compiling.
    const shown = done ? 1 : 0.06 + 0.86 * progress;

    return (
        <>
            <div className={`ocean-bg${ready ? ' is-ready' : ''}`} aria-hidden="true">
                {enabled && <OceanScene spot={spot} onReady={onReady} onProgress={onProgress} />}
            </div>
            <div className={`ocean-loader${done ? ' is-done' : ''}`} role="status" aria-label={label} aria-busy={!done}>
                <noscript dangerouslySetInnerHTML={{ __html: '<style>.ocean-loader{display:none}</style>' }} />
                {[0, 1, 2, 3, 4].map((i) => <span key={i} className="ocean-loader-bubble" aria-hidden="true" />)}
                <p className="ocean-loader-name">{name}</p>
                <div className="ocean-loader-bar" aria-hidden="true">
                    <span style={{ transform: `scaleX(${shown.toFixed(3)})` }} />
                </div>
                <p className="ocean-loader-label mono">{label} · {Math.round(shown * 100)}%</p>
            </div>
        </>
    );
}
