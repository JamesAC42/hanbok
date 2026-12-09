import PasteBox from '@/components/adlanding/PasteBox';
import al from '@/styles/pages/adlanding.module.scss';

const NAMES = { ko: 'Korean', ja: 'Japanese' };

// "Paste a line from another song" card for lyric pages: in the sticky rail on
// wide screens, under the lyrics on phones.
export default function LyricTryCard({ lang = 'ko', source, id }) {
    const name = NAMES[lang] || '';
    return (
        <div className={al.railCard}>
            <h2 className={al.railTitle}>Another {name} song stuck in your head?</h2>
            <p className={al.railText}>Paste any line. You get every word and the grammar, like the breakdowns on this page.</p>
            <PasteBox lang={lang} source={source} id={id} placeholder={`Paste a ${name} line`} />
            <p className={al.railFine}>Free, no sign-up for your first breakdowns.</p>
        </div>
    );
}
