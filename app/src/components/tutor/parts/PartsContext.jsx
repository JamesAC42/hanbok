'use client';
import { createContext, useContext } from 'react';

// What a part needs from the chat it sits in.
//   language      code of the language being learned
//   play(text, en) says a sentence or word aloud; null hides the speaker buttons
//   playing       the text being said right now
//   send(text, from) sends a message as the learner; from: 'next' or 'write'
//   canSend       false while Horang is writing, or once a limit is reached
//   save(words)   adds words to the learner's word list
//   saved         Set of words already saved
//   onDone(kind, right)  an exercise was finished on its first try or not
const PartsContext = createContext({
    language: 'ko', play: null, playing: null, send: null, canSend: false, save: null, saved: new Set(), onDone: () => {},
});

export const PartsProvider = PartsContext.Provider;
export const useParts = () => useContext(PartsContext);
