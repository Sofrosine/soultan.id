import Reveal from '@/components/Reveal';
import SectionLabel from '@/components/SectionLabel';
import type { Dictionary } from '@/i18n';
import { getYearsOfExperience } from '@/lib/experience';

const About = ({ t }: { t: Dictionary['about'] }) => (
    <section id="about" className="about">
        <SectionLabel num="01" title={t.title} />
        <div className="about-grid about-solo">
            <Reveal className="about-prose">
                <p>{t.body(getYearsOfExperience())}</p>
            </Reveal>
        </div>
    </section>
);

export default About;
