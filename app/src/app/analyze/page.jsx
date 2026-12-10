'use client';
import SentenceAnalyzer from '@/components/SentenceAnalyzer';
import Dashboard from '@/components/Dashboard';

export default function Home() {
  return (
    <Dashboard>
      <SentenceAnalyzer />
    </Dashboard>
  );
}
