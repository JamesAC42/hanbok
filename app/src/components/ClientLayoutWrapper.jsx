'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { captureAttribution, trackEmailClick } from '@/lib/analytics';
import Interstitials from '@/components/interstitials/Interstitials';
import TrialBanner from '@/components/TrialBanner';
import PaymentFailedBanner from '@/components/PaymentFailedBanner';
import SaleBanner, { isIndexableContentPath } from '@/components/SaleBanner';
import styles from '@/styles/components/trialbanner.module.scss';
import GoogleOneTap from '@/components/GoogleOneTap';
import SignInError from '@/components/SignInError';
import PendingSaves from '@/components/PendingSaves';
import ResumeCheckout from '@/components/ResumeCheckout';
import WelcomeFirstBreakdown from '@/components/WelcomeFirstBreakdown';
import CardTrialOffer from '@/components/CardTrialOffer';
import OnboardingHost from '@/components/onboarding/OnboardingHost';
import { usePlayStoreApp } from '@/lib/pwa';
import { useIsOnPage } from '@/lib/publicHeader';

function ClientLayoutWrapper({ children }) {
  const pathname = usePathname() || '';
  // Content URLs never mount the strips. On app pages they sit in a fixed
  // stack, so a late offer still cannot push the page down. On pages with the
  // public header the stack joins the page flow above the header, because a
  // fixed strip there covered the logo, the nav and the menu button.
  // Nothing is sold inside the Google Play app (Play billing rules), so the
  // sale and trial strips and the checkout resumer stay off there.
  const playApp = usePlayStoreApp();
  const showPromos = !isIndexableContentPath(pathname) && !playApp;
  const publicHeader = useIsOnPage('header');

  useEffect(() => {
    captureAttribution();
    trackEmailClick();
  }, []);

  // Marks the page so globals.scss can hide every link to /pricing and every
  // [data-upsell] button inside the Play app, wherever they sit.
  useEffect(() => {
    if (playApp) document.documentElement.dataset.playApp = '1';
  }, [playApp]);

  return (
    <>
      {showPromos && (
        <div className={`${styles.stack} ${publicHeader ? styles.stackInFlow : ''}`}>
          {/* "Your last payment didn't go through" for a payer whose charge failed */}
          <PaymentFailedBanner />
          {/* "Plus trial: 3 days left" strip for no-card trial users */}
          <TrialBanner />
          {/* Lifetime sale countdown, only while a sale coupon is live */}
          <SaleBanner />
        </div>
      )}
      {children} {/* Render the main layout content passed from layout.jsx */}
      {/* Plans/deal popup and announcements, on a shared budget (lib/interstitials.js) */}
      <Interstitials />
      {/* Google one-tap sign-up for signed-out visitors */}
      <GoogleOneTap />
      {/* Says so when a Google sign-in fails */}
      <SignInError />
      {/* Words saved before signing up land in the new account */}
      <PendingSaves />
      {/* A plan picked before signing up goes on to checkout once signed in */}
      <WelcomeFirstBreakdown />
      {/* First-run plan: three questions, today's lines, keep-a-word nudge, Day 1 */}
      <OnboardingHost />
      {!playApp && <CardTrialOffer />}
      {!playApp && <ResumeCheckout />}
    </>
  );
}

export default ClientLayoutWrapper;
