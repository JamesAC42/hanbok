'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Button from '@/components/Button';
import { drawToJpeg } from '@/lib/imageShrink';
import styles from '@/styles/components/sentenceanalyzer/cameracapture.module.scss';

// Webcam viewfinder for computers. Phones use the native camera through
// <input capture>, so this only opens where that isn't available.
export default function CameraCapture({ open, onClose, onCapture, onUnavailable, maxBytes, t }) {
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        if (!open) return undefined;
        let cancelled = false;
        setReady(false);
        (async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
                    audio: false
                });
                if (cancelled) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }
                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play().catch(() => {});
                }
            } catch {
                if (!cancelled) onUnavailable();
            }
        })();
        return () => {
            cancelled = true;
            streamRef.current?.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        };
    }, [open]);

    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open || typeof document === 'undefined') return null;

    const snap = () => {
        const video = videoRef.current;
        if (!video || !video.videoWidth) return;
        const url = drawToJpeg(video, video.videoWidth, video.videoHeight, maxBytes);
        if (url) onCapture(url);
    };

    return createPortal(
        <div className={styles.backdrop} onClick={onClose}>
            <div
                className={styles.dialog}
                role="dialog"
                aria-modal="true"
                aria-label={t('sentenceForm.camera.title')}
                onClick={(e) => e.stopPropagation()}>
                <div className={styles.head}>
                    <h2>{t('sentenceForm.camera.title')}</h2>
                    <p>{t('sentenceForm.camera.hint')}</p>
                </div>
                <div className={styles.viewfinder}>
                    <video
                        ref={videoRef}
                        playsInline
                        muted
                        onLoadedData={() => setReady(true)} />
                    {!ready && <span className={styles.starting}>{t('sentenceForm.camera.starting')}</span>}
                </div>
                <div className={styles.actions}>
                    <Button variant="secondary" onClick={onClose}>{t('sentenceForm.camera.cancel')}</Button>
                    <Button variant="primary" onClick={snap} disabled={!ready}>{t('sentenceForm.camera.snap')}</Button>
                </div>
            </div>
        </div>,
        document.body
    );
}
