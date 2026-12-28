'use client';
import { useLifetimeSale, isIndexableContentPath, INDEXABLE_CONTENT } from '@/lib/lifetimeSale';
import { useIsOnPage } from '@/lib/publicHeader';
import SaleText from '@/components/SaleText';

// Kept here for the components that already import them from this file.
export { isIndexableContentPath, INDEXABLE_CONTENT };

// Strip across the top of every page while a lifetime sale runs (LIFETIME_SALES
// in the flags), with a live countdown to the coupon's end date. It sits in the
// promo stack (components/ClientLayoutWrapper): fixed over app pages, and in
// the page flow above the header on public pages. When the page already drew
// the strip itself (components/SaleStrip, on the landing page) this one stays
// out of the way.
const SaleBanner = () => {
    const publicHeader = useIsOnPage('header');
    const pageStrip = useIsOnPage('saleStrip');
    const sale = useLifetimeSale({ where: publicHeader ? 'header' : 'app', enabled: !pageStrip });
    if (!sale.show) return null;
    return <SaleText {...sale} />;
};

export default SaleBanner;
