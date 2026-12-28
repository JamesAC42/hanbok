'use client';
import { useLifetimeSale, HIDE_IF_DISMISSED_SCRIPT } from '@/lib/lifetimeSale';
import { useMarkOnPage } from '@/lib/publicHeader';
import SaleText from '@/components/SaleText';
import styles from '@/styles/components/trialbanner.module.scss';

// The Lifetime sale strip above the public header, drawn on the server from
// the signed-out offer the page fetched (`initial`). It is part of the page
// from the first paint, so it never covers the nav and never pushes the page
// down after load. The fixed strip (components/SaleBanner) stands down while
// this one is mounted.
const SaleStrip = ({ initial }) => {
    useMarkOnPage('saleStrip');
    const sale = useLifetimeSale({ initial, where: 'header' });
    if (!sale.show) return null;
    return (
        <>
            {/* Hides the strip before paint for anyone who closed it today. */}
            <script dangerouslySetInnerHTML={{ __html: HIDE_IF_DISMISSED_SCRIPT }} />
            <SaleText {...sale} className={`${styles.inFlow} ${styles.pageStrip}`} />
        </>
    );
};

export default SaleStrip;
