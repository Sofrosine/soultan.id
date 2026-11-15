import Reveal from '@/components/Reveal';
import SectionLabel from '@/components/SectionLabel';
import type { Dictionary } from '@/i18n';
import type { Experience as ExperienceItem } from '@/lib/data';

type Props = { t: Dictionary['experience']; experiences: ExperienceItem[] };

const Experience = ({ t, experiences }: Props) => (
    <section id="experience" className="exp">
        <SectionLabel num="03" title={t.title} />

        <div className="exp-list">
            {experiences.map((e, i) => (
                <Reveal className="exp-row" delay={i * 50} key={`${e.company}-${e.duration}`}>
                    <div className="exp-when mono">
                        <div className="exp-dur">{e.duration}</div>
                        <div className="exp-loc dim">{e.location}</div>
                        <div className="exp-type dim">{e.type}</div>
                    </div>
                    <div className="exp-body">
                        <div className="exp-title-row">
                            <h3 className="exp-title">{e.title}</h3>
                            <div className="exp-co">
                                {e.companyUrl ? (
                                    <a href={e.companyUrl} target="_blank" rel="noreferrer">
                                        {e.company} <em>↗</em>
                                    </a>
                                ) : (
                                    <span>{e.company}</span>
                                )}
                            </div>
                        </div>
                        {e.description.length > 0 && (
                            <ul className="exp-desc">
                                {e.description.map((d) => <li key={d}>{d}</li>)}
                            </ul>
                        )}
                    </div>
                </Reveal>
            ))}
        </div>
    </section>
);

export default Experience;
