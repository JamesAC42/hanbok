import { spotArt } from '@/lib/spotArt';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

// Section header for the phrase / grammar / how-to-say hubs: spot art beside the title and dek.
export default function GroupHead({ hub, group }) {
    const src = spotArt(hub, group.key);
    return (
        <div className={own.groupHead}>
            {src && <img src={src} alt="" width="160" height="128" loading="lazy" decoding="async" className={own.groupArt} />}
            <div>
                <h2 className={styles.sectionTitle}>{group.title}</h2>
                <p className={own.groupDek}>{group.dek}</p>
            </div>
        </div>
    );
}
