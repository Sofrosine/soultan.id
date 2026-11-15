'use client';

import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { depthOf, GOTO_EVENT } from './ocean/spots';

/** How long the old page takes to drift off before the new one is loaded in. */
const LEAVE_MS = 380;

/**
 * Page changes as moves within one sea. A click on an internal link first lets the current page drift away
 * (up when the next page is deeper, down when it is shallower) while the camera sets off (GOTO_EVENT), then
 * changes the URL; the new page drifts in from the direction of travel. Back/forward and reduced motion
 * change pages straight away, with only the entrance.
 */
export default function PageFrame({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const [leaving, setLeaving] = useState(false);
    const [dir, setDir] = useState<'down' | 'up'>('down');
    // The first page shows as it is (under the loading screen); every page after it drifts in.
    const [path, setPath] = useState(pathname);
    const [moved, setMoved] = useState(false);
    if (path !== pathname) {
        setDir(depthOf(pathname) >= depthOf(path) ? 'down' : 'up');
        setPath(pathname);
        setMoved(true);
        setLeaving(false);
    }

    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        let timer = 0;
        // Capture phase, ahead of next/link, which then sees defaultPrevented and leaves the navigation to us.
        const onClick = (e: MouseEvent) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const a = (e.target as Element | null)?.closest?.('a');
            if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
            const url = new URL(a.href, window.location.href);
            if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
            e.preventDefault();
            const from = depthOf(window.location.pathname);
            const to = depthOf(url.pathname);
            setDir(to >= from ? 'down' : 'up');
            setLeaving(true);
            window.dispatchEvent(new CustomEvent(GOTO_EVENT, { detail: url.pathname }));
            window.clearTimeout(timer);
            timer = window.setTimeout(() => router.push(url.pathname + url.search + url.hash), LEAVE_MS);
        };
        window.addEventListener('click', onClick, true);
        return () => {
            window.removeEventListener('click', onClick, true);
            window.clearTimeout(timer);
        };
    }, [router]);

    return (
        <div
            key={pathname}
            className={`page-frame${moved ? ' is-entering' : ''}${leaving ? ' is-leaving' : ''}`}
            data-dir={dir}
        >
            {children}
        </div>
    );
}
