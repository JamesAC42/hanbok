import styles from '@/styles/pages/adlanding.module.scss';

// The page's word card (its og:image) shown in the body, so search engines see
// it as the page's main image and can use it as a result thumbnail.
export default function WordCardFigure({ src, alt }) {
    return (
        <figure className={styles.wordCard}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} width={1200} height={630} loading="lazy" decoding="async" />
        </figure>
    );
}
