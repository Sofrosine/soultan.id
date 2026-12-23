import { ReactNode } from 'react';
import Reveal from './Reveal';

type SectionLabelProps = {
    kicker?: string;
    title: ReactNode;
    lede?: ReactNode;
};

const SectionLabel = ({ kicker, title, lede }: SectionLabelProps) => (
    <Reveal className="section-head">
        {kicker && <div className="section-head-row"><span className="kicker">{kicker}</span></div>}
        <h2 className="section-title">{title}</h2>
        {lede && <p className="section-lede">{lede}</p>}
    </Reveal>
);

export default SectionLabel;
