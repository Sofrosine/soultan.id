import ProjectMedia from '@/components/ProjectMedia';
import Link from 'next/link';
import Reveal from '@/components/Reveal';
import SectionLabel from '@/components/SectionLabel';
import type { Dictionary } from '@/i18n';
import { localePath, type Locale } from '@/i18n/config';
import type { Project } from '@/lib/data';

type Props = {
    lang: Locale;
    t: Dictionary['featured'];
    kinds: Record<string, string>;
    projects: Project[];
};

const FeaturedWork = ({ lang, t, kinds, projects }: Props) => (
    <section id="projects" className="featured">
        <SectionLabel num="06" title={t.title} />
        <div className="feat-grid">
            {projects.slice(0, 4).map((p, i) => (
                <Reveal key={p.slug} delay={i * 80}>
                    <Link className="feat-card" href={localePath(lang, p.slug ? `/projects/${p.slug}` : '/projects')}>
                        <div className="feat-card-img">
                            <ProjectMedia
                                image={p.image}
                                video={p.video}
                                background={p.mediaBg}
                                alt={p.title}
                                sizes="(max-width: 820px) 100vw, 50vw"
                                hoverPlay
                            />
                        </div>
                        <div className="feat-meta mono">
                            <span>{p.year} · {kinds[p.kind] ?? p.kind}</span>
                            <span className="feat-arrow">→</span>
                        </div>
                        <h3 className="feat-title">{p.title}</h3>
                        <p className="feat-desc">{p.description.split(/(?<=[.!?])\s/)[0]}</p>
                    </Link>
                </Reveal>
            ))}
        </div>
        <div className="feat-cta">
            <Link className="btn-ghost" href={localePath(lang, '/projects')}>
                {t.seeAll(projects.length)}
            </Link>
        </div>
    </section>
);

export default FeaturedWork;
