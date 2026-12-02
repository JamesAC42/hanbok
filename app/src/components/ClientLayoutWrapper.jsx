'use client';

import { useEffect } from 'react';
import { captureAttribution } from '@/lib/analytics';
import Interstitials from '@/components/interstitials/Interstitials';
import TrialBanner from '@/components/TrialBanner';
import SaleBanner from '@/components/SaleBanner';
import GoogleOneTap from '@/components/GoogleOneTap';
import PendingSaves from '@/components/PendingSaves';
import ResumeCheckout from '@/components/ResumeCheckout';
import WelcomeFirstBreakdown from '@/components/WelcomeFirstBreakdown';
import CardTrialOffer from '@/components/CardTrialOffer';

function ClientLayoutWrapper({ children }) {
  useEffect(() => {
    captureAttribution();
  }, []);

  return (
    <>
      {/* "Plus trial: 3 days left" strip for no-card trial users */}
      <TrialBanner />
      {/* Lifetime sale countdown, only while a sale coupon is live */}
      <SaleBanner />
      {children} {/* Render the main layout content passed from layout.jsx */}
      {/* Plans/deal popup and announcements, on a shared budget (lib/interstitials.js) */}
      <Interstitials />
      {/* Google one-tap sign-up for signed-out visitors */}
      <GoogleOneTap />
      {/* Words saved before signing up land in the new account */}
      <PendingSaves />
      {/* A plan picked before signing up goes on to checkout once signed in */}
      <WelcomeFirstBreakdown />
      <CardTrialOffer />
      <ResumeCheckout />
    </>
  );
}

export default ClientLayoutWrapper;
