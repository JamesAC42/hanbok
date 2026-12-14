// Pages whose URL carries a secret: a password-reset token in the path,
// an email-verification code, or a creator's private stats token.
// Third-party ad pixels must never load or send events on these pages,
// because every pixel event reports the full page URL.
const PRIVATE_PREFIXES = ['/reset-password', '/verify', '/partners/stats'];

export const isPrivatePath = (pathname) => {
    if (!pathname) return false;
    return PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
};

export const onPrivatePage = () =>
    typeof window !== 'undefined' && isPrivatePath(window.location.pathname);
