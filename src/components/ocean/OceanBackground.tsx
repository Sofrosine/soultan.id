'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';

const OceanScene = dynamic(() => import('./OceanScene'), { ssr: false });

/**
 * Fixed 3D ocean behind the homepage. Its presence also switches the page to the ocean theme (see globals.css);
 * without WebGL or with reduced motion the page keeps the CSS gradient underneath instead.
 */
export default function OceanBackground() {
    const [enabled, setEnabled] = useState(false);
    const [ready, setReady] = useState(false);
    const onReady = useCallback(() => setReady(true), []);

    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const gl = document.createElement('canvas').getContext('webgl2');
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
        setEnabled(!!gl);
    }, []);

    return (
        <div className={`ocean-bg${ready ? ' is-ready' : ''}`} aria-hidden="true">
            {enabled && <OceanScene onReady={onReady} />}
        </div>
    );
}
