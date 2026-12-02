'use client';
import { useEffect, useState } from 'react';

// Compose shows a "New" tag (sidebar, the link after a breakdown, the home card)
// until this date, then the tags drop off by themselves.
export const COMPOSE_NEW_UNTIL = Date.parse('2027-01-01T00:00:00Z');

// False on the server and the first render so both match, then the real answer.
export const useComposeNew = () => {
    const [isNew, setIsNew] = useState(false);
    useEffect(() => { setIsNew(Date.now() < COMPOSE_NEW_UNTIL); }, []);
    return isNew;
};
