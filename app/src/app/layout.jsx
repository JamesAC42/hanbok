
import { AuthProvider } from '@/contexts/AuthContext';
import { AdminProvider } from '@/contexts/AdminContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import "../styles/globals.scss";
import NavBar from '@/components/NavBar';
import { PopupProvider } from '@/contexts/PopupContext';
import Image from 'next/image';
import ClientLayoutWrapper from '@/components/ClientLayoutWrapper';
import { ThemeProvider } from '@/contexts/ThemeContext';
import RedditPixel from '@/components/RedditPixel';
import MetaPixel from '@/components/MetaPixel';
import PwaSetup from '@/components/pwa/PwaSetup';

export const metadata = {
  metadataBase: new URL('https://hanbokstudy.com'),
  // Let Google show large image previews (search thumbnails, Discover).
  robots: { googleBot: { 'max-image-preview': 'large', 'max-snippet': -1 } },
  title: {
    default: "Hanbok - Learn Korean, Japanese & Chinese from Real Sentences",
    template: "%s | Hanbok",
  },
  description: "Learn Korean, Chinese, Japanese, Spanish, and more languages with AI-powered sentence analysis, vocabulary tools, and cultural insights.",
  keywords: "language learning, Korean, Chinese, Japanese, Spanish, Italian, French, German, Dutch, Russian, Turkish, vocabulary, grammar, translation",
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/hanbokicon.png', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180' }
    ],
    shortcut: ['/favicon.ico'],
  },
  // Installable app: see app/manifest.js and components/pwa/.
  applicationName: 'Hanbok',
  appleWebApp: {
    capable: true,
    title: 'Hanbok',
    statusBarStyle: 'default',
  },
  formatDetection: { telephone: false },
  // Pinterest site claim for @hanbokstudy.
  other: { 'p:domain_verify': '8b4f1aa35aeb1711d14be903f2dea85c' },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://hanbokstudy.com/',
    title: 'Hanbok - Multi-Language Learning Tool',
    description: 'Learn Korean, Chinese, Japanese, Spanish, and more languages with AI-powered sentence analysis, vocabulary tools, and cultural insights.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Hanbok Language Learning',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Hanbok - Multi-Language Learning Tool',
    description: 'Learn Korean, Chinese, Japanese, Spanish, and more languages with AI-powered sentence analysis, vocabulary tools, and cultural insights.',
    images: ['/twitter-image.png'],
    creator: '@fifltriggi'
  }
};

export const viewport = {
  themeColor: '#3D64E8',
  width: 'device-width',
  initialScale: 1,
};

// Chrome can offer to install before React has loaded; keep the event for
// lib/pwa.js.
const INSTALL_PROMPT_STASH = "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__hanbokInstallPrompt=e;});";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
        <meta name="mobile-web-app-capable" content="yes" />
        <script dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_STASH }} />
        <link rel="icon" type="image/png" sizes="512x512" href="/hanbokicon-512x512.png" />
        {/* CJK faces are not in the critical CSS. media="print" keeps this
            stylesheet from blocking first paint; the inline script flips it
            to screen as soon as it loads. */}
        <link id="hanbok-cjk-fonts" rel="stylesheet" href="/fonts/fonts-cjk.css" media="print" />
        <script dangerouslySetInnerHTML={{ __html: "(function(){var l=document.getElementById('hanbok-cjk-fonts');if(!l)return;function a(){l.media='all'}l.addEventListener('load',a);if(l.sheet)a();})();" }} />
        <noscript dangerouslySetInnerHTML={{ __html: '<link rel="stylesheet" href="/fonts/fonts-cjk.css" />' }} />
      </head>
      <body>
        <AuthProvider>
          <AdminProvider>
            <LanguageProvider>
              <ThemeProvider>
                <PopupProvider>
                  <ClientLayoutWrapper>
                    {/* Google Sign-In loads from the button (and one-tap off content
                        URLs), not from this layout. data-domains keeps staging
                        and local dev out of the real numbers. */}
                    <script defer src="https://umami.fukuin.dev/script.js" data-website-id="ef4f8c80-9b1d-4d10-87f3-8b3f5c3963e8" data-domains="hanbokstudy.com,www.hanbokstudy.com"></script>
                    <RedditPixel />
                    <MetaPixel />
                    <PwaSetup />
                    {/* No Suspense here. A boundary around every page made React
                        send a "Loading" screen first and reveal the page at
                        least 300 ms later, which was most of the mobile LCP on
                        the Google landing pages. Components that need one
                        (useSearchParams) bring their own. */}
                    {children}
                  </ClientLayoutWrapper>
                </PopupProvider>
              </ThemeProvider>
            </LanguageProvider>
          </AdminProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
