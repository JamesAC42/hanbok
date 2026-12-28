import InvitePage from '@/components/invite/InvitePage';

// A friend's personal link (server/utils/invites). The preview people see in a
// chat names nobody; the page fills in the first name once it has loaded.
const title = "You're invited to Hanbok: 14 days of Plus free";
const description = 'Paste any Korean, Japanese or Chinese sentence and see what every word and ending does. Your friend\'s link gives you 14 days of Plus free.';

export const metadata = {
    title,
    description,
    // Personal links: nothing here for a search engine.
    robots: { index: false, follow: false },
    openGraph: { title, description, type: 'website', images: [{ url: '/images/hero/ko-desk.webp', width: 1536, height: 1024 }] },
    twitter: { card: 'summary_large_image', title, description, images: ['/images/hero/ko-desk.webp'] },
};

export default async function Page({ params }) {
    const { code } = await params;
    return <InvitePage code={code} />;
}
