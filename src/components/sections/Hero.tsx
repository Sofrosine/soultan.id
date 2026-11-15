'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Reveal from '@/components/Reveal';
import type { Dictionary } from '@/i18n';
import { localePath, type Locale } from '@/i18n/config';

const ROLES = ['Product Engineer', 'Software Engineer'];

type Props = {
    /** `lede` is a function in the dictionary, so it arrives already filled in. */
    t: Omit<Dictionary['hero'], 'lede'>;
    lede: string;
    lang: Locale;
};

const Hero = ({ t, lede, lang }: Props) => {
    const [idx, setIdx] = useState(0);
    const [text, setText] = useState('');
    const [del, setDel] = useState(false);

    useEffect(() => {
        const target = ROLES[idx];
        const speed = del ? 40 : 75;
        const t = setTimeout(() => {
            if (!del) {
                if (text.length < target.length) setText(target.slice(0, text.length + 1));
                else setTimeout(() => setDel(true), 1400);
            } else {
                if (text.length > 0) setText(target.slice(0, text.length - 1));
                else { setDel(false); setIdx((idx + 1) % ROLES.length); }
            }
        }, speed);
        return () => clearTimeout(t);
    }, [text, del, idx]);

    return (
        <section className="hero">
            <div className="hero-grid">
                <div className="hero-left">
                    <Reveal as="div" className="hero-tagline mono">
                        <span className="dot" /> {t.location}
                    </Reveal>

                    <Reveal as="h1" className="hero-h" delay={80}>
                        <span className="hero-line">Soultan</span>
                        <span className="hero-line">Muhammad</span>
                        <span className="hero-line">
                            <em className="serif-it">Albar</em>
                            <span className="hero-amp">.</span>
                        </span>
                    </Reveal>

                    <Reveal as="div" className="hero-role" delay={220}>
                        <span className="mono dim">role&nbsp;=</span>
                        {/* Zero-width space keeps the line box the same height while the text is fully erased. */}
                        <span className="role-text">{text || '​'}</span>
                        <span className="caret" />
                    </Reveal>

                    <Reveal className="hero-lede" delay={320}>
                        <p>{lede}</p>
                    </Reveal>

                    <Reveal className="hero-cta" delay={420}>
                        <Link className="btn-prim" href={localePath(lang, '/projects')}>
                            {t.browse}
                        </Link>
                        <Link className="btn-ghost" href={localePath(lang, '/contact')}>
                            {t.talk}
                        </Link>
                    </Reveal>
                </div>

                <div className="hero-right">
                    <Reveal className="hero-card" delay={150}>
                        <div className="hero-card-img">
                            <Image
                                src="/images/profile.JPG"
                                alt="Soultan Muhammad Albar"
                                fill
                                priority
                                sizes="(max-width: 920px) 100vw, 30vw"
                            />
                        </div>
                    </Reveal>
                </div>
            </div>
        </section>
    );
};

export default Hero;
