import Reveal from '@/components/Reveal';
import SectionLabel from '@/components/SectionLabel';
import type { Dictionary } from '@/i18n';

/** Same rows as Experience. */
const Education = ({ t }: { t: Dictionary['education'] }) => (
    <section id="education" className="exp">
        <SectionLabel num="05" title={t.title} />

        <div className="exp-list">
            {t.items.map((e, i) => (
                <Reveal className="exp-row" delay={i * 50} key={e.school}>
                    <div className="exp-when mono">
                        <div className="exp-dur">{e.duration}</div>
                    </div>
                    <div className="exp-body">
                        <div className="exp-title-row">
                            <h3 className="exp-title">{e.school}</h3>
                            <div className="exp-co"><span>{e.program}</span></div>
                        </div>
                    </div>
                </Reveal>
            ))}
        </div>
    </section>
);

export default Education;
