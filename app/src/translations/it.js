import { FREE_WEEKLY } from '../lib/freePlan.js';
export const it = {
    languagePicker: {
        changeNative: 'Cambia la tua lingua madre:',
        changeLearning: 'Cambia la lingua che stai imparando:',
        tooltip: 'Tocca qui per cambiare lingua'
    },
    languages: {
        korean: 'Coreano',
        english: 'Inglese',
        chinese: 'Cinese (semplificato)',
        chineseTraditional: 'Cinese (tradizionale)',
        japanese: 'Giapponese',
        spanish: 'Spagnolo',
        italian: 'Italiano',
        french: 'Francese',
        german: 'Tedesco',
        dutch: 'Olandese',
        russian: 'Russo',
        turkish: 'Turco'
    },
    dashboard: {
        searchPlaceholder: 'Search (coming soon)',
        openSettings: 'Open settings',
        settingsTitle: 'Settings',
        closeSettings: 'Close settings',
        themeHeading: 'Theme',
        languageHeading: 'Language'
    },
    about: {
        pageTitle: 'Hanbok - Chi Siamo',
        title: 'Chi Siamo',
        whatIsHanbok: 'Cos\'è hanbok?',
        description: 'Hanbok è uno strumento completo per l\'apprendimento delle lingue progettato per aiutarti a comprendere e padroneggiare le frasi in più lingue. Hanbok scompone le frasi nelle loro parti componenti, fornendo un\'analisi dettagliata dei modelli grammaticali, del vocabolario e dell\'uso per coreano, giapponese, cinese, spagnolo, italiano e francese.',
        screenshotAlt: 'screenshot',
        exampleAnalysis: 'Esempio di analisi della frase',
        registeredFeatures: 'Gli account registrati hanno accesso a esempi audio di madrelingua sia maschili che femminili, aiutandoti a perfezionare la tua pronuncia e a comprendere i modelli naturali del parlato. Forniamo anche note culturali per darti contesto e una comprensione più profonda dell\'uso della lingua.',
        culturalNotes: 'Note culturali e varianti per diversi contesti',
        benefitsDescription: 'Che tu sia un principiante o uno studente avanzato, il nostro strumento ti aiuta a comprendere le sfumature della grammatica, del vocabolario e del contesto culturale tutto in un unico posto.',
        saveFeature: 'Salva le frasi che trovi interessanti o stimolanti per riferimento futuro. Presto, potrai creare mazzi di studio personalizzati dalle parole e dai modelli grammaticali che incontri, permettendo un apprendimento efficiente attraverso tecniche di ripetizione spaziata.',
        upcomingFeatures: 'Funzionalità in Arrivo',
        updateHistory: 'Cronologia Aggiornamenti',
        contactLinks: 'Contatti e Collegamenti',
        twitter: {
            label: 'Twitter',
            text: 'Segui gli aggiornamenti di sviluppo'
        },
        github: {
            label: 'GitHub',
            text: 'Visualizza codice sorgente'
        },
        email: {
            label: 'Email',
            text: 'Domande e feedback'
        },
        discord: {
            label: 'Discord',
            text: 'Unisciti alla nostra comunità Discord'
        },
        updates: [
            {
                date: '2025-03-31',
                content: 'Sito ridisegnato e aggiunta modalità "Come si dice...".'
            },
            {
                date: '2025-03-23',
                content: 'Aggiunto programma di flashcard integrato ed esportazione Anki.'
            },
            {
                date: '2025-03-11',
                content: 'Risolto problema con l\'audio vecchio che non si aggiornava dopo la scadenza del link.'
            },
            {
                date: '2025-03-10',
                content: 'Aggiunto interruttore per la visualizzazione della pronuncia nell\'analisi delle frasi.'
            },
            {
                date: '2025-03-09',
                content: 'Migliorata l\'analisi per cinese, russo e giapponese.'
            },
            {
                date: '2025-03-03',
                content: 'Migliore accessibilità da tastiera.'
            },
            {
                date: '2025-03-01',
                content: 'Aggiunti effetti sonori.'
            },
            {
                date: '2025-02-28',
                content: 'Aggiunta funzione di estrazione immagini.'
            },
            {
                date: '2025-02-26',
                content: 'Aggiunto supporto per tedesco, olandese, russo e turco.'
            },
            {
                date: '2025-02-23',
                content: 'Aggiunto supporto per giapponese, cinese, spagnolo, italiano e francese.'
            },
            {
                date: '2025-02-20',
                content: 'Aggiunto forum di feedback per gli utenti per inviare feedback e suggerimenti.'
            },
            {
                date: '2025-02-19',
                content: 'Aggiunte relazioni tra parole per utenti Plus e risolti vari problemi minori.'
            },
            {
                date: '2025-02-16',
                content: 'Rilascio iniziale beta'
            }
        ],
        upcomingFeaturesList: [
            'Mazzi di vocabolario personalizzati con apprendimento a ripetizione spaziata',
            'Carica o incolla screenshot di testo da analizzare',
            'Ascolta l\'audio per singole parole',
            'Esercizi di grammatica interattivi basati sulle frasi salvate',
            'Funzionalità community per condividere e discutere le frasi',
            'Più lingue!',
            'Più funzionalità per gli utenti premium!'
        ],
        supportedLanguages: 'Lingue Supportate',
        languageSupportDescription: 'Hanbok ora supporta più lingue, permettendoti di analizzare e imparare frasi in una qualsiasi delle seguenti lingue:'
    },
    feedback: {
        pageTitle: 'Hanbok - Feedback',
        title: 'Forum di Feedback',
        description: 'Condividi con noi i tuoi feedback e suggerimenti. Apprezziamo il tuo contributo e cerchiamo sempre modi per migliorare il nostro servizio.',
        submitPlaceholder: 'Condividi i tuoi pensieri o suggerimenti...',
        replyPlaceholder: 'Scrivi una risposta...',
        submitButton: 'Invia Feedback',
        loginPrompt: 'Per favore accedi per condividere il tuo feedback',
        loading: 'Caricamento...',
        emptyState: 'Ancora nessun commento. Sii il primo a condividere i tuoi pensieri!',
        actions: {
            reply: 'Rispondi',
            delete: 'Elimina',
            submit: 'Invia',
            cancel: 'Annulla',
            previous: 'Precedente',
            next: 'Successivo'
        },
        pagination: {
            page: 'Pagina {current} di {total}'
        },
        youBadge: 'Tu',
        errors: {
            loadFailed: 'Impossibile caricare i feedback',
            submitFailed: 'Impossibile inviare il feedback. Per favore riprova.',
            deleteFailed: 'Impossibile eliminare il feedback'
        }
    },
    profile: {
        pageTitle: 'Hanbok - Profilo',
        title: 'Profilo',
        userInfo: 'Informazioni Utente',
        name: 'Nome',
        email: 'Email',
        tier: 'Livello',
        tierTypes: {
            free: 'Gratuito',
            basic: 'Base',
            plus: 'Plus',
            unknown: 'Sconosciuto'
        },
        remainingAudioGenerations: 'Generazioni Audio Rimanenti',
        remainingImageExtracts: 'Estrazioni Immagini Rimanenti',
        remainingSentenceAnalyses: 'Analisi di Frasi Rimanenti',
        extendedTextAnalyses: 'Extended Text Analyses This Week',
        weekSentencesRemaining: 'Analisi di Frasi Settimanali Rimanenti',
        unlimited: 'Illimitato',
        maxSavedSentences: 'Massimo Frasi Salvate',
        maxSavedWords: 'Massimo parole salvate',
        manageSubscription: 'Gestisci abbonamento',
        manageSubscriptionLink: 'Clicca qui per gestire il tuo abbonamento',
        bonusAlert: {
            title: 'Ottieni 15 Generazioni Audio Gratuite! 🎉',
            description: 'Condividi il tuo feedback sulla nostra pagina di feedback e ricevi 15 generazioni audio aggiuntive come ringraziamento!'
        },
        tierInfo: {
            free: {
                title: "Vantaggi Utente Gratuito",
                description: "Hai analisi delle frasi, generazione audio, estrazione immagini e salvataggi limitati. Aggiorna a Base per ottenere analisi e salvataggi illimitati!"
            },
            basic: {
                title: 'Vantaggi Utente Base',
                description: "Goditi analisi e salvataggi illimitati. Aggiorna a Plus per ottenere generazione audio e estrazione immagini illimitate!"
            },
            plus: {
                title: 'Vantaggi Utente Plus',
                description: 'Goditi analisi delle frasi, generazione audio, estrazione immagini, salvataggi e supporto prioritario illimitati!'
            },
            moreDetails: 'Per maggiori dettagli, visita'
        },
        signOut: "Esci",
        settings: "Impostazioni:",
        settingsMoved: "Theme and language settings now live under the settings icon at the top right of the dashboard.",
        themes: {
            theme: "Tema",
            light: "Chiaro",
            dark: "Scuro",
            sepia: "Seppia",
            neopolitan: "Napoli",
            forest: "Foresta",
            wiiu: "WiiU",
            edo: "Edo",
            rocket: "Razzo",
            miku: "Miku",
            frutiger: "Frutiger",
            lizard: "Lucertola",
            sunrise: "Sunrise",
            midnight: "Midnight",
            ocean: "Ocean",
            lavender: "Lavender",
            candy: "Candy",
            citrus: "Citrus",
            slate: "Slate",
            matrix: "Matrix",
            sand: "Sand",
            aurora: "Aurora"
        }
    },
    login: {
        pageTitle: 'Hanbok - Accedi',
        title: 'Accedi',
        description: 'Accedi con Google per sbloccare potenti funzionalità per il tuo percorso di apprendimento del coreano. Non hai un account? Ne verrà creato uno automaticamente.',
        features: {
            save: 'Salva frasi e parole per rivederle più tardi',
            flashcards: 'In arrivo: Flashcard con ripetizione spaziata',
            audio: '15 generazioni audio gratuite di frasi',
            premium: 'Accesso alle prossime funzionalità premium'
        },
        freeAccount: '✨ Account Gratuito',
        secureSignIn: '🔐 Accesso Sicuro con Google',
        girlImageAlt: 'Illustrazione di una ragazza'
    },
    pricing: { 
        pageTitle: 'Hanbok - Prezzi',
        title: 'Prezzi',
        upgradeOptions: 'Opzioni di Aggiornamento',
        limitedTimeOffer: 'Tempo Limitato - SCONTO DEL 50%',
        oneTimePurchase: 'Acquisto Una Tantum',
        monthlySubscriptionBasic: 'Abbonamento Mensile - Livello Base',
        monthlySubscriptionPlus: 'Abbonamento Mensile - Livello Plus',
        bestValue: 'Miglior Valore',
        perMonth: '/ mese',
        subtitle: 'Scegli il piano perfetto per il tuo percorso di apprendimento del coreano',

        plans: {
            free: 'Gratis',
            basic: 'Base',
            plus: 'Plus'
        },

        pricing: {
            currency: '$',
            forever: 'per sempre',
            perMonth: 'al mese',
            perMonthBilled: 'al mese, fatturato annualmente'
        },
        
        billing: {
            monthly: 'Mensile',
            yearly: 'Annuale',
            saveUp: 'Risparmia fino al 42%',
            billedAs: 'Fatturato come',
            annually: 'annualmente'
        },

        features: {
            free: {
                analyses: `${FREE_WEEKLY} analisi di frasi a settimana`,
                extendedText: '2 analisi di testo esteso a settimana (fino a 1.000 caratteri)',
                conversations: '5 conversazioni gratuite al mese',
                messages: '5 messaggi per conversazione',
                bookmarks: 'Massimo 30 frasi salvate',
                flashcards: 'Massimo 60 flashcard',
                support: 'Supporto della community'
            },
            basic: {
                analyses: 'Analisi di frasi illimitate',
                extendedText: 'Analisi di testo esteso illimitate (fino a 5.000 caratteri)',
                conversations: '50 conversazioni al mese',
                messages: '15 messaggi per conversazione',
                bookmarks: 'Frasi salvate illimitate',
                flashcards: 'Flashcard illimitate',
                support: 'Supporto prioritario'
            },
            plus: {
                everythingInBasic: 'Tutto incluso nel piano Base',
                extendedText: 'Analisi di testo esteso illimitate (fino a 20.000 caratteri)',
                imageExtraction: 'Estrazione di testo da immagini illimitata',
                audioGeneration: 'Generazione audio illimitata',
                conversations: '200 conversazioni al mese',
                messages: '50 messaggi per conversazione',
                support: 'Supporto premium'
            }
        },

        badges: {
            mostPopular: 'Il più Popolare',
            limitedOffer: 'Offerta Limitata',
            save: 'Risparmia'
        },

        planButtons: {
            getStartedFree: 'Inizia Gratis'
        },

        oneTime: {
            title: 'Migliora la tua Esperienza',
            subtitle: 'Hai bisogno di crediti o funzionalità extra? Acquistali una sola volta.',
            products: {
                extraSentences: {
                    name: 'Frasi Extra',
                    price: '$1',
                    description: '100 analisi di frasi aggiuntive'
                },
                basicUpgrade: {
                    name: 'Upgrade Base',
                    price: '$4',
                    description: 'Aumenta i limiti giornalieri: 30→150 frasi, 60→200 parole'
                },
                audioPack: {
                    name: 'Pacchetto Audio',
                    price: '$6',
                    description: '50 generazioni audio aggiuntive per esercizi di pronuncia'
                },
                imagePack: {
                    name: 'Pacchetto Immagini',
                    price: '$5',
                    description: '150 estrazioni di testo da immagini per imparare da contenuti reali'
                }
            }
        },

        support: {
            title: 'Sostieni il Progetto'
        },
        buttons: {
            buyNow: 'Acquista Ora',
            subscribe: 'Abbonati'
        },
        donate: {
            text: '— OPPURE DONA PER SUPPORTARE IL SITO! —'
        }
    },
    success: {
        processing: {
            title: 'Elaborazione Pagamento...',
            description: 'Attendere mentre confermiamo il pagamento.'
        },
        completed: {
            title: 'Grazie!',
            description: 'Il pagamento è andato a buon fine e il tuo account è stato aggiornato.',
            viewProfile: 'Visualizza Profilo',
            startLearning: 'Inizia ad Imparare'
        }
    },
    home: {
        pageTitle: 'Hanbok - Home',
        title: 'hanbok',
        subtitle: 'Padroneggia il {language}. Una frase alla volta.',
        description: 'Scomponi le frasi coreane nei loro componenti e comprendi modelli grammaticali, vocabolario e utilizzo.',
        tryExample: 'Oppure prova una frase di esempio:',
        stats: {
            sentencesAnalyzed: 'Frasi Analizzate',
            wordsLearned: 'Parole in Apprendimento',
            activeUsers: 'Utenti che Imparano Ora'
        },
        exampleSentences: [
            "Che tempo fa oggi?",
            "Mi piace molto studiare le lingue.",
            "A che ora inizia il film?",
            "Ieri sono andato al supermercato."
        ],
        about: {
            exampleBreakdown: "Esempio di analisi",
            features: "Funzionalità",
            breakdownHeader: "Analisi e traduzione delle frasi",
            imageToTextHeader: "Riconoscimento testo da immagini",
            flashcardsHeader: "Flashcard con ripetizione spaziata",
            whatUsersSayHeader: "Cosa dicono gli utenti",
            callToActionHeader: "Pronto ad accelerare il tuo apprendimento linguistico?",
            callToAction: "Unisciti a centinaia di studenti che usano Hanbok per padroneggiare coreano, cinese, giapponese e altro.",
            breakdownParagraph1: "Analizza le frasi parola per parola con spiegazioni grammaticali dettagliate. Perfetto per comprendere la struttura delle frasi e imparare nuovo vocabolario nel contesto.",
            breakdownParagraph2: "Hai bisogno di dire qualcosa di specifico? Usa la nostra modalità 'Come si dice' - basta inserire la tua frase in italiano (o nella tua lingua madre), specificare il contesto desiderato o il livello di formalità, e ti aiuteremo a esprimerlo naturalmente. Impara il modo perfetto di dire le cose comprendendo esattamente come funziona la traduzione.",
            imageToTextParagraph: "Carica semplicemente un'immagine contenente testo, e lo estrarremo e analizzeremo per te. Ottimo per imparare da materiali del mondo reale come manga, manhwa, anime, programmi TV, insegne, menu o post sui social media.",
            flashcardsParagraph: "Salva parole e frasi che vuoi ricordare. Il nostro sistema intelligente di flashcard ti aiuta a rivederle al momento ottimale per massimizzare il tuo apprendimento.",
            whatUsersSayParagraph: "Unisciti a centinaia di studenti che usano Hanbok per padroneggiare coreano, cinese, giapponese e altro.",
            multiLanguageHeader: "Supporto multilingue",
            multiLanguageParagraph: "Traduci tra coreano e italiano, inglese, cinese, giapponese e altro. La nostra piattaforma supporta un'ampia gamma di lingue, rendendo facile imparare qualsiasi lingua tu desideri.",
            mobileSupportHeader: "Supporto mobile",
            mobileSupportParagraph: "Hanbok è completamente responsive e funziona su tutti i dispositivi. Che tu sia sul tuo telefono, tablet o desktop, puoi usare Hanbok per imparare!"
        }
    },
    sentenceForm: {
        placeholder: 'Inserisci una frase in {language}...',
        placeholderNative: 'Frase in {language} da tradurre...',
        placeholderContext: '(Opzionale) Contesto desiderato, destinatario, livello di formalità, ecc.',
        analyze: 'Analizza',
        analyzing: 'Analisi in corso...',
        processing_image: 'Elaborazione immagine...',
        text_disabled_with_image: 'L\'inserimento di testo è disabilitato quando viene caricata un\'immagine.',
        loading: {
            structure: 'Analisi della struttura della frase...',
            grammar: 'Identificazione dei punti grammaticali...',
            pronunciation: 'Verifica dei modelli di pronuncia...',
            kimchi: 'Mangiando kimchi...',
            elements: 'Elaborazione degli elementi linguistici...',
            breakdown: 'Preparazione dell\'analisi dettagliata...'
        },
        errors: {
            not_korean: 'Inserisci una frase utilizzando i caratteri coreani (Hangul).',
            invalid_grammar: 'Questa frase sembra contenere errori grammaticali.',
            nonsensical: 'Questo input non forma una frase coreana significativa.',
            timeout: 'La richiesta ha impiegato troppo tempo. Riprova.',
            other: 'Si è verificato un errore durante l\'analisi dell\'input.',
            empty: 'Inserisci una frase.',
            file_too_large: 'Il file immagine è troppo grande. La dimensione massima è di 2MB.',
        },
        translateMode: {
            analysis: 'Analizza frase in {language}',
            translate: 'Come si dice...',
        },
        mode: "Modalità",
        howDoISay: "Come si dice...?",
        gotASentence: "Hai una frase? Analizziamola.",
    },
    analysis: {
        pageTitle: 'Hanbok - Frase: ',
        original: 'Originale',
        translation: 'Traduzione',
        words: 'Parole',
        synonyms: 'Sinonimi',
        antonyms: 'Antonimi',
        showRelatedWords: 'Mostra parole correlate',
        hideRelatedWords: 'Nascondi parole correlate',
        wordInfo: {
            function: 'Funzione',
            notes: 'Note',
            role: 'Il ruolo di questa parola nella frase è',
            particles: 'Particelle',
            structure: 'Questa parola appare nel ',
            aspect: 'L\'aspetto di questo verbo è ',
            form: 'La forma di questa parola è ',
            politeness: 'Livello di cortesia',
            case: 'Il caso di questa parola è ',
            poeticMeaning: 'Significato Poetico'
        },
        hoverExplanation: 'Passa il mouse su una parola per la spiegazione.',
        conjugation: {
            tense: 'Tempo',
            formality: 'Formalità',
            steps: 'Passi di Coniugazione',
            person: 'Persona',
            number: 'Numero',
            gender: 'Genere',
            mood: 'Modo',
            dictionaryForm: 'Forma del dizionario',
            takeOff: 'Togli {ending}',
            stem: 'radice',
            play: 'Riproduci i passaggi',
            pause: 'Pausa'
        },
        variants: {
            title: 'Varianti',
            whenToUse: 'Quando usare'
        },
        sentenceNotes: {
            title: 'Sulla Frase',
            formality: 'Formalità:',
            context: 'Contesto di Esempio:'
        },
        saveButton: {
            save: "Salva frase",
            remove: "Rimuovi dai salvati"
        },
        settingsButton: {
            title: "Impostazioni",
            showPronunciations: "Mostra pronunce",
            playSoundEffects: "Riproduci effetti sonori"
        },
        grammar: 'Grammatica',
        examples: 'Esempi',
        askAI: 'Chiedi all\'IA',
        askAIHelp: "Chiedi al tutor IA su questa frase",
    },
    limitReached: {
        storageTitle: 'Limite di Archiviazione Raggiunto',
        plusFeatureTitle: 'Funzionalità Plus',
        imageExtractsTitle: 'Limite di Estrazioni Immagini Raggiunto',
        imageExtractsMessage: 'Hai utilizzato tutte le tue estrazioni di immagini gratuite per questo mese. Aggiorna il tuo account per elaborare più immagini o visualizza le opzioni di prezzo per acquistarne altre.',
        relatedWordsMessage: 'La visualizzazione delle parole correlate è una funzionalità Plus. Aggiorna il tuo account per vedere sinonimi, contrari e ampliare il tuo vocabolario!',
        storageMessage: 'Hai raggiunto il numero massimo di {type} salvati per il tuo piano attuale.',
        viewPricing: 'Vedi Prezzi',
        maybeLater: 'Forse Dopo',
        sentenceAnalysesTitle: 'Limite di analisi frase settimanale raggiunto',
        sentenceAnalysesMessage: `Hai esaurito i tuoi ${FREE_WEEKLY} analisi gratuite di frasi di questa settimana. Ottieni analisi illimitate per $9.99/mese, o acquista 100 analisi aggiuntive per solo $1.`,
        firstFiveUsedTitle: 'Utilizzo analisi frase settimanale',
        firstFiveUsedMessage: 'Hai utilizzato 5 delle tue 10 analisi gratuite di frasi di questa settimana. Ottieni analisi illimitate per $4/mese, o acquista 100 analisi aggiuntive per solo $1.',
        fifteenRemainingTitle: 'Aggiornamento analisi frase settimanale',
        fifteenRemainingMessage: 'Ti rimangono 15 analisi di frasi questa settimana. Ottieni analisi illimitate per $4/mese, o acquista 100 analisi aggiuntive per solo $1.',
        fiveRemainingTitle: 'Avviso analisi frase settimanale',
        fiveRemainingMessage: 'Ti rimangono solo 5 analisi di frasi questa settimana. Ottieni analisi illimitate per $4/mese, o acquista 100 analisi aggiuntive per solo $1.'
    },
    loginRequired: {
        title: 'Login Richiesto',
        messages: {
            'related-words': {
                main: 'Crea un account gratuito per accedere alle relazioni tra le parole e ampliare il tuo vocabolario!',
                sub: 'Unisciti a migliaia di studenti che usano Hanbok per migliorare le loro abilità linguistiche.'
            },
            'audio': {
                main: 'Crea un account gratuito per generare audio e ascoltare la pronuncia nativa!',
                sub: 'Unisciti a migliaia di studenti che usano Hanbok per migliorare la loro capacità di parlare e ascoltare.'
            },
            'image-extracts': {
                main: 'Crea un account gratuito per estrarre testo dalle immagini!',
                sub: 'Gli account gratuiti ottengono 20 estrazioni di immagini gratuite per aiutarti ad analizzare testo da qualsiasi fonte.'
            },
            'default': {
                main: 'Crea un account gratuito per iniziare a salvare {type} e tracciare i tuoi progressi!',
                sub: 'Unisciti a migliaia di studenti che usano Hanbok per migliorare le loro abilità linguistiche.'
            }
        },
        createAccount: 'Crea Account',
        maybeLater: 'Forse Dopo'
    },
    audioPlayer: {
        generateAudio: 'Genera Audio',
        generating: 'Generazione...',
        playAudio: 'Riproduci Audio',
        speakerImages: {
            female: 'ragazza',
            male: 'ragazzo'
        },
        loginRequired: {
            title: 'Accedi per generare campioni audio e ascoltare la frase pronunciata da un madrelingua.',
            cta: 'Crea un account gratuito',
        },
        noCredits: {
            title: 'Non hai crediti audio rimanenti.',
            cta: 'Ottieni di Più',
        }
    },
    saves: {
        title: 'Elementi Salvati',
        sentences: 'Frasi',
        words: 'Parole',
        loading: 'Caricamento...',
        noSentences: 'Nessuna frase salvata trovata.',
        noWords: 'Nessuna parola salvata trovata.',
        clickBookmark: 'Clicca l\'icona',
        clickAdd: 'Clicca l\'icona',
        toSave: 'per salvare.',
        savedOn: 'Salvato il',
        deleteWord: 'Elimina parola',
        prev: 'Precedente',
        next: 'Successivo',
        pageOf: 'Pagina {current} di {total}',
        flashcardsComingSoon: 'Flashcard in arrivo!',
        fetchError: 'Errore nel caricamento di {type} salvati.'
    },
        announcement: {
        new: 'New',
        newFeatures: 'Fresh updates to try now',
        extendedTextTitle: 'Extended Text: analyze more than one sentence',
        extendedTextDesc: 'The Extended Text page now handles paragraphs and multi-sentence passages so you can see context-aware breakdowns in one go.',
        extendedTextFeatures: 'Paste longer inputs to get sentence-by-sentence analysis, an overall summary, key grammar patterns, and vocab highlights together.',
        tryExtendedText: 'Try Extended Text',
        themesTitle: 'Minor update: new themes',
        themesDesc: 'We added more visual themes so you can match Hanbok to your vibe.',
        themesHint: 'Open the settings icon on the dashboard to swap themes anytime.',
        pickTheme: 'Browse themes',
        upcomingTitle: 'Coming soon',
        upcomingGrammar: 'Grammar lesson articles with clear explanations and examples.',
        upcomingQuizzes: "Personalized daily quizzes and lessons tailored to what you've been studying.",
        communityTitle: 'Join Our Growing Community',
        communityDesc: "If you're enjoying using Hanbok, we'd love for you to join our community! Share your experience with friends and help us grow.",
        discordInvite: 'Join our Discord community for updates, give feedback, and to connect with other learners!',
        leaveFeedback: 'Leave Feedback',
        joinDiscord: 'Join Our Discord',
        shareWebsite: 'Share With Friends',
        linkCopied: 'Link copied to clipboard! Share it with your friends.'
    },
    subscriptionPrompt: {
        title: 'Sostieni lo sviluppo di Hanbok!',
        description: 'Ti piace Hanbok? Per favore, considera di sostenere il sito così posso continuare a sviluppare nuove funzionalità, migliorare quelle esistenti e mantenere il sito attivo!',
        basicTierTitle: 'Livello Base - $4/mese',
        basicTierDesc: 'Ottieni analisi illimitate delle frasi, salvataggi illimitati delle frasi e flashcard illimitate per tutte le tue esigenze di apprendimento.',
        plusTierTitle: 'Livello Plus - $10/mese',
        plusTierDesc: 'Sblocca tutto! Analisi, salvataggi, generazioni audio, estrazioni di immagini, approfondimenti sulle parole illimitati e supporto prioritario.',
        callToAction: 'Il tuo supporto fa un\'enorme differenza!',
        viewPricing: 'Visualizza Piani o Dona',
        maybeLater: 'Forse più tardi'
    },
    history: {
        pageTitle: 'Hanbok - Storico',
        title: 'Storico',
        loading: 'Caricamento...',
        noSentences: 'Nessuna frase trovata.',
        generateSentences: 'Genera alcune frasi per vederle qui!',
        createdOn: 'Creato il',
        prev: 'Precedente',
        next: 'Successivo',
        pageOf: 'Pagina {current} di {total}',
        fetchError: 'Errore nel recupero delle frasi.'
    },
    tutor: {
        pageTitle: 'Hanbok - Tutor IA',
        chatHistory: 'Storico chat',
        newChat: '+ Nuova chat',
        collapseSidebar: 'Comprimi barra laterale',
        showSidebar: 'Mostra barra laterale',
        loadingConversations: 'Caricamento conversazioni...',
        noConversations: 'Nessuna conversazione ancora',
        deleteConversation: 'Elimina conversazione',
        deleteConfirm: 'Sei sicuro di voler eliminare questa conversazione?',
        deleteFailed: 'Impossibile eliminare la conversazione',
        linkedTo: 'Collegato a:',
        sentencePreview: {
            title: 'Domanda sull\'analisi della frase:',
            conversationsUsed: 'conversazioni usate',
            limitWarning: 'Hai raggiunto il limite di conversazioni per questa frase. Aggiorna per crearne altre.',
            limitReached: 'Hai raggiunto il limite di conversazioni per questa frase ({count}/{maxAllowed}). Aggiorna il tuo piano o usa una conversazione esistente.'
        },
        activeSentence: {
            discussing: 'Discussione sulla frase:',
            viewAnalysis: 'Vedi analisi completa →'
        },
        messages: {
            aiTutor: 'Tutor IA',
            writing: 'Scrivendo',
            aiThinking: 'L\'IA sta pensando',
            typePlaceholder: 'Scrivi il tuo messaggio...',
            startPlaceholder: 'Inizia una nuova conversazione...',
            send: 'Invia'
        },
        intro: {
            title: 'Domande? - Chiedi qualsiasi cosa!',
            chooseLanguage: 'Scegli la lingua di destinazione:',
            description: 'Sono qui per aiutarti a imparare! Chiedimi di regole grammaticali, significati delle parole, pronuncia, contesto culturale o qualsiasi altra cosa ti incuriosisca.',
            tryAsking: 'Prova a chiedere:'
        },
        errors: {
            createFailed: 'Impossibile creare la conversazione',
            sendFailed: 'Impossibile inviare il messaggio'
        },
        limits: {
            monthlyConversations: 'Conversazioni mensili',
            freeUserRestriction: 'Gli utenti gratuiti possono avviare conversazioni solo dalle pagine di analisi delle frasi. Passa a un piano superiore per iniziare conversazioni da zero.',
            monthlyLimitReached: 'Hai raggiunto il limite mensile di conversazioni.',
            freeUserNotice: 'Gli utenti gratuiti possono iniziare conversazioni solo dalle frasi.',
            monthlyLimitReachedWarning: 'Limite mensile raggiunto. Passa al piano superiore per avere più conversazioni.',
            messageLimitReached: 'Hai raggiunto il limite di messaggi ({limit}) per questa conversazione. Inizia una nuova conversazione o esegui l\'upgrade.'
        }
    },
    lessons: {
        comingSoon: "Prossimamente"
    },
    sidebar: {
        myAccount: "Il mio account",
        analyzeText: "Analizza testo",
        savedSentences: "Frasi salvate",
        flashcards: "Flashcard",
        koreanTyping: "Digitazione Coreana",
        learnHangeul: "Impara Hangeul",
        tutor: "Tutor",
        history: "Storico",
        lyrics: "Testi",
        lessons: "Lezioni",
        feedback: "Feedback",
        viewPlans: "Vedi piani",
        navigation: "Navigazione"
    },
    extended_text: {
        open_walkthrough: "Vedi Tutorial"
    },
}; 
