import styles from '@/styles/components/footer.module.scss';
import Link from 'next/link';
import Mascot from '@/components/Mascot';
import { IcTwotoneDiscord } from '@/components/icons/DiscordIcon';
import { FOOTER_COLUMNS } from '@/components/footerLinks';

const DISCORD = 'https://discord.gg/EQVvphzctc';

function Footer() {
    return (
        <footer className={styles.footer}>
            <div className={styles.inner}>
                <div className={styles.discord}>
                    <Mascot pose="speak" size={84} label="" className={styles.discordMascot} />
                    <div className={styles.discordText}>
                        <strong>Study with other learners</strong>
                        <span>Ask questions, share what you are reading and tell us what to build next.</span>
                    </div>
                    <a href={DISCORD} target="_blank" rel="noopener noreferrer" className={styles.discordButton}>
                        <IcTwotoneDiscord /> Join the Discord
                    </a>
                </div>

                <div className={styles.grid}>
                    <div className={styles.brand}>
                        <Link href="/" className={styles.wordmark}>
                            <Mascot pose="head" size={34} label="" />
                            <span>hanbok</span>
                        </Link>
                        <p>Understand Korean, Japanese and Chinese sentences word by word, then keep what you learn.</p>
                    </div>
                    {FOOTER_COLUMNS.map((col) => (
                        <nav key={col.title} className={styles.column} aria-label={col.title}>
                            <h2>{col.title}</h2>
                            <ul>
                                {col.links.map((l) => (
                                    <li key={l.href}>
                                        {l.external
                                            ? <a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
                                            : <Link href={l.href}>{l.label}</Link>}
                                    </li>
                                ))}
                            </ul>
                        </nav>
                    ))}
                </div>

                <div className={styles.bottom}>
                    <span>© {new Date().getFullYear()} Hanbok Study</span>
                    <span lang="ko">한국어 · 日本語 · 中文</span>
                </div>
            </div>
        </footer>
    );
}

export default Footer;
