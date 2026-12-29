'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import ContentPage from '@/components/ContentPage';
import Footer from '@/components/Footer';
import TutorApp from '@/components/tutor/chat/TutorApp';
import useTutorChat, { waitingSentenceId } from '@/components/tutor/chat/useTutorChat';
import TutorLanding from '@/components/tutor/public/TutorLanding';
import { TUTOR_APP_CLASS } from '@/lib/accountHint';
import { isPlayStoreApp } from '@/lib/pwa';
import { tutorEvent } from '@/lib/tutorEvents';
import { hasTutorTry } from '@/lib/tutorTry';

export default function TutorPage() {
  const { user, isAuthenticated, loading } = useAuth();
  const { t } = useLanguage();
  // The sales page (components/tutor/public) on the server and while auth is
  // still loading (user is null). Free accounts get it too, with their own free
  // question, unless they came to open a chat (appEntry, read after mount).
  // Paid plans get the chat app.
  const [appEntry, setAppEntry] = useState(null);
  const isFreeAccount = !!user && (user.tier || 0) === 0;
  const isPublic = !user || (isFreeAccount && appEntry === false);

  // A chat, a sentence from a breakdown, a free question to claim, or the
  // "Your chats" link: open the app rather than the sales page. Runs before
  // useTutorChat's own effects, which use up the first three.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setAppEntry(!!(params.get('conversation') || params.get('view') === 'chats' || waitingSentenceId() || hasTutorTry()));
  }, []);

  const chat = useTutorChat({ user, t });

  // The session is known, so whichever view is right is now on screen: undo
  // the first-paint hide from app/tutor/layout.jsx.
  useEffect(() => {
    if (!loading) document.documentElement.classList.remove(TUTOR_APP_CLASS);
  }, [loading]);

  // Signed-in tab title. The public page keeps the layout title.
  useEffect(() => {
    if (!isAuthenticated) return;
    document.title = t('tutor.pageTitle');
  }, [isAuthenticated, t]);

  useEffect(() => {
    if (loading || !isAuthenticated) return;
    const params = new URLSearchParams(window.location.search);
    tutorEvent('page_view', { from: waitingSentenceId() ? 'sentence' : params.get('conversation') ? 'conversation' : 'direct' });
  }, [loading, isAuthenticated]);

  // Signed out (and the server HTML), or a free account on a bare visit: the
  // page that sells Horang, with one free question.
  if (isPublic) {
    const trialDays = typeof window !== 'undefined' && isPlayStoreApp() ? 0 : (user?.plusCardTrialDays || 0);
    return (
      <ContentPage>
        <TutorLanding account={isFreeAccount ? { trialDays, chats: chat.chats?.length ?? null } : null} />
        <Footer />
      </ContentPage>
    );
  }

  return <TutorApp chat={chat} user={user} />;
}
