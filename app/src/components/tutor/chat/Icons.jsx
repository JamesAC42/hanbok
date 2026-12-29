const PATHS = {
    chats: 'M4 6h16M4 12h16M4 18h10',
    plus: 'M12 5v14M5 12h14',
    notebook: 'M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3v-12Zm0 12a3 3 0 0 1 3-3h11M9 8.5h6',
    send: 'M12 19V5M6 11l6-6 6 6',
    close: 'M6 6l12 12M18 6 6 18',
};

export default function Icon({ name }) {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}
