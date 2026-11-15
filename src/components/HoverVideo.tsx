'use client';

import { type CSSProperties, useEffect, useRef } from 'react';

type Props = { src: string; poster: string; alt: string; style?: CSSProperties };

/**
 * A project video that rests on its poster frame until the pointer (or keyboard focus) is on its card.
 * On the homepage several videos playing at once under the 3D scene halved its frame rate, and this
 * also leaves them undownloaded until wanted.
 */
export default function HoverVideo({ src, poster, alt, style }: Props) {
    const ref = useRef<HTMLVideoElement>(null);
    useEffect(() => {
        const video = ref.current;
        const card = video?.closest('a') ?? video?.parentElement;
        if (!video || !card) return;
        const play = () => void video.play().catch(() => {});
        const stop = () => video.pause();
        card.addEventListener('pointerenter', play);
        card.addEventListener('pointerleave', stop);
        card.addEventListener('focusin', play);
        card.addEventListener('focusout', stop);
        return () => {
            card.removeEventListener('pointerenter', play);
            card.removeEventListener('pointerleave', stop);
            card.removeEventListener('focusin', play);
            card.removeEventListener('focusout', stop);
        };
    }, []);
    return (
        <video ref={ref} className="media-fill" style={style} src={src} poster={poster} aria-label={alt} muted loop playsInline preload="none" />
    );
}
