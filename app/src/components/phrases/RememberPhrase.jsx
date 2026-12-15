'use client';
import { useEffect } from 'react';
import { rememberPhrase } from '@/lib/lastPhrase';

// Renders nothing. Notes which phrase page this is, for the sign-up ask under
// the breakdown (components/analysis/PhraseKeep).
export default function RememberPhrase({ ko, en, lang = 'ko' }) {
    useEffect(() => { rememberPhrase({ ko, en, lang }); }, [ko, en, lang]);
    return null;
}
