'use client';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

// Marketing URLs only. Content templates (phrases, how-to-say, grammar,
// learn, lyrics, Japanese guides) do not load the pixel.
const ALLOW = new Set(['/', '/pricing', '/about', '/app', '/extension']);

export default function RedditPixel() {
  const pathname = usePathname() || '';
  const { user } = useAuth();
  if (!ALLOW.has(pathname)) return null;

  return (
    <Script id="reddit-pixel">
      {`!function(w,d){if(!w.rdt){var p=w.rdt=function(){p.sendEvent?p.sendEvent.apply(p,arguments):p.callQueue.push(arguments)};p.callQueue=[];var t=d.createElement("script");t.src="https://www.redditstatic.com/ads/pixel.js",t.async=!0;var s=d.getElementsByTagName("script")[0];s.parentNode.insertBefore(t,s)}}(window,document);
      rdt('init', 'a2_glnsm3gon198'${user?.email ? `, {
        email: '${user.email}'
      }` : ''});
      rdt('track', 'PageVisit');`}
    </Script>
  );
}
