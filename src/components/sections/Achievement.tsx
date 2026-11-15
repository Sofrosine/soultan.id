import Reveal from '@/components/Reveal';
import SectionLabel from '@/components/SectionLabel';
import type { Dictionary } from '@/i18n';

/** Same rows as Experience. */
const Achievement = ({ t }: { t: Dictionary['achievement'] }) => (
    <section id="achievement" className="exp">
        <SectionLabel num="04" title={t.title} />

        <div className="exp-list">
            <Reveal className="exp-row">
                <div className="exp-when mono">
                    <div className="exp-dur">{t.year}</div>
                </div>
                <div className="exp-body">
                    <div className="exp-title-row">
                        <h3 className="exp-title">{t.name}</h3>
                    </div>
                    <p className="exp-text">{t.body}</p>
                </div>
            </Reveal>
        </div>
    </section>
);

export default Achievement;
