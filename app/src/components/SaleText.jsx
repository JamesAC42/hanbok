'use client';
import Link from 'next/link';
import { formatPrice } from '@/lib/plans';
import styles from '@/styles/components/trialbanner.module.scss';

// What the Lifetime sale strip says. Phones get the short form
// ("Lifetime Plus $149 ~~$199~~ · 4d 10:02:07"). The clock keeps its width
// before the countdown starts (`left` is null on the server and during
// hydration), so nothing moves when it fills in.
const SaleText = ({ sale, lifetime, left, dismiss, click, className = '' }) => (
    <div className={`${styles.banner} ${styles.offer} ${className}`} role="status">
        <p className={styles.text}>
            {sale.name ? <span className={styles.wide}>{sale.name}: </span> : null}
            <strong>Lifetime Plus {formatPrice(sale.price)}</strong>
            <span className={styles.wide}>, was {formatPrice(lifetime.amount)}.</span>
            <span className={styles.narrow}> <s>{formatPrice(lifetime.amount)}</s></span>
            {sale.endsAt && (
                <>
                    <span className={styles.wide}> Ends in </span>
                    {/* On phones "ends in 4d 10:02:07" stays together on its own line. */}
                    <span className={styles.ends}>
                        <span className={styles.narrow}>Ends in </span>
                        <span className={`${styles.clock} ${left ? '' : styles.clockWaiting}`}>{left || '0d 00:00:00'}</span>
                    </span>
                </>
            )}
        </p>
        <Link href="/pricing#lifetime" className={styles.cta} onClick={click}>
            See the deal
        </Link>
        <button type="button" className={styles.close} onClick={dismiss} aria-label="Hide until tomorrow">×</button>
    </div>
);

export default SaleText;
