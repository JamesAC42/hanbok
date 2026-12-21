'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import { savePendingImage } from '@/lib/wallImage';
import { track } from '@/lib/analytics';
import PasteBox from '@/components/adlanding/PasteBox';
import styles from './PhotoPick.module.scss';

// Photo-first try box for the photo translator page. The picked photo goes to
// /analyze through the shared handoff (lib/wallImage): it runs there, or waits
// behind the sign-up wall for signed-out visitors and runs after sign-up.
export default function PhotoPick({ lang = 'ko', source, placeholder = 'Or paste Korean text', hint = 'Signs, menus, K-drama screenshots, webtoon panels, chats.' }) {
    const router = useRouter();
    const { setLanguage } = useLanguage();
    const cameraRef = useRef(null);
    const fileRef = useRef(null);
    const [busy, setBusy] = useState(false);
    const [over, setOver] = useState(false);

    const go = async (file, how) => {
        if (!file || (file.type && !/^image\//.test(file.type))) return;
        setBusy(true);
        setLanguage(lang);
        const kept = await savePendingImage(file);
        track('seo_photo_pick', { source: `${source}_top`, kept: kept ? 1 : 0, how });
        router.push('/analyze');
    };

    const onPick = (how) => (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        go(file, how);
    };

    return (
        <div className={styles.pick}>
            <div
                className={`${styles.drop} ${over ? styles.over : ''}`}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); go(e.dataTransfer.files?.[0], 'drop'); }}
            >
                <p className={styles.icon} aria-hidden="true">📷</p>
                <p className={styles.lead}>{busy ? 'Opening your photo…' : 'Drop a photo or screenshot here'}</p>
                <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onPick('camera')} hidden />
                <input ref={fileRef} type="file" accept="image/*" onChange={onPick('file')} hidden />
                <div className={styles.buttons}>
                    <button type="button" className={styles.primary} disabled={busy} onClick={() => fileRef.current?.click()}>
                        Upload a photo
                    </button>
                    <button type="button" className={styles.secondary} disabled={busy} onClick={() => cameraRef.current?.click()}>
                        Take a photo
                    </button>
                </div>
                <p className={styles.fine}>{hint}</p>
            </div>
            <p className={styles.or}>Or type it</p>
            <PasteBox lang={lang} source={`${source}_text`} id={`${source}-text`} placeholder={placeholder} />
        </div>
    );
}
