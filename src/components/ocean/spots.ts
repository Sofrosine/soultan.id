import { locales } from '@/i18n/config';

/**
 * The part of the sea each page shows. The homepage dives with its scroll; the others rest on the dive
 * path. 'surface' is only a destination: where the camera heads while leaving for the homepage.
 */
export type Spot = 'dive' | 'surface' | 'work' | 'contact';

const LOCALE_PREFIX = new RegExp(`^/(${locales.join('|')})(?=/|$)`);
const stripLocale = (pathname: string) => pathname.replace(LOCALE_PREFIX, '') || '/';

/** Which spot a page shows, or null for pages outside the sea (404, blog). */
export function spotFor(pathname: string): Spot | null {
    const path = stripLocale(pathname);
    if (path === '/') return 'dive';
    if (path === '/projects' || path.startsWith('/projects/')) return 'work'; // a project sits among the jellyfish
    if (path === '/contact') return 'contact';
    return null;
}

/** How deep a page is, to tell whether moving to another page goes down or up. */
export function depthOf(pathname: string): number {
    const path = stripLocale(pathname);
    if (path === '/') return 0;
    if (path === '/projects') return 1;
    if (path.startsWith('/projects/')) return 1.5;
    if (path === '/contact') return 2;
    return -1;
}

/** Fired with the destination path as a page change starts, so the camera sets off before the page swaps. */
export const GOTO_EVENT = 'ocean:goto';
