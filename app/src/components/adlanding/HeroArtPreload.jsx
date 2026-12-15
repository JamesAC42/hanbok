import { preload } from 'react-dom';
import styles from '@/styles/pages/adlanding.module.scss';

// Phone LCP image. The desktop hero stays a CSS background, requested only on
// wide screens (43.75rem matches adlanding.module.scss). The <img> is in the
// server HTML so a phone discovers the small file with the first bytes. The
// wide-screen <source> is a 1px gif, so desktops do not download the phone
// file at high priority ahead of the desk photo.
const DESK_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const PHONE_MAX = '(max-width: 43.749rem)';
const DESK_MIN = '(min-width: 43.75rem)';

export default function HeroArtPreload({ scene = 'ko' }) {
    const name = scene === 'ja' || scene === 'zh' ? scene : 'ko';
    const phone = `/images/hero/${name}-phone-sm.webp`;
    preload(phone, { as: 'image', fetchPriority: 'high', media: PHONE_MAX });
    preload(`/images/hero/${name}-desk.webp`, { as: 'image', fetchPriority: 'high', media: DESK_MIN });
    return (
        <>
            <picture className={styles.heroPicture}>
                <source media={DESK_MIN} srcSet={DESK_PIXEL} />
                <img
                    className={styles.heroPhone}
                    src={phone}
                    alt=""
                    width={480}
                    height={720}
                    fetchPriority="high"
                    decoding="async"
                />
            </picture>
            <div className={styles.heroScrim} aria-hidden="true" />
        </>
    );
}
