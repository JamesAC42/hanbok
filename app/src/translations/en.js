import { FREE_WEEKLY } from '../lib/freePlan.js';

export const en = {
    languagePicker: {
        language: 'Language',
        changeNative: 'Change your native language:',
        changeLearning: 'Change the language you\'re learning:',
        tooltip: 'Tap here to change language'
    },
    languages: {
        korean: 'Korean',
        english: 'English',
        chinese: 'Chinese (Simplified)',
        chineseTraditional: 'Chinese (Traditional)',
        japanese: 'Japanese',
        spanish: 'Spanish',
        italian: 'Italian',
        french: 'French',
        german: 'German',
        dutch: 'Dutch',
        russian: 'Russian',
        turkish: 'Turkish',
        indonesian: 'Indonesian',
        vietnamese: 'Vietnamese',
        hindi: 'Hindi'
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
        pageTitle: 'Hanbok - About',
        title: 'About',
        whatIsHanbok: 'What is hanbok?',
        description: 'Hanbok is a comprehensive language learning tool designed to help you understand and master sentences in multiple languages. Hanbok breaks down sentences into their component parts, providing detailed analysis of grammar patterns, vocabulary, and usage for Korean, Japanese, Chinese, Spanish, Italian, and French.',
        screenshotAlt: 'screenshot',
        exampleAnalysis: 'Example sentence analysis',
        registeredFeatures: 'Registered accounts get access to audio examples from both male and female speakers, helping you perfect your pronunciation and understand natural speech patterns. We also provide cultural notes to give you context and deeper understanding of language usage.',
        culturalNotes: 'Cultural notes and variants for different contexts',
        benefitsDescription: 'Whether you\'re a beginner or an advanced learner, our tool helps you understand the nuances of grammar, vocabulary, and cultural context all in one place.',
        saveFeature: 'Save sentences that you find interesting or challenging for later reference. Soon, you\'ll be able to create personalized study decks from the words and grammar patterns you encounter, enabling efficient learning through spaced repetition techniques.',
        upcomingFeatures: 'Upcoming Features',
        updateHistory: 'Update History',
        contactLinks: 'Contact & Links',
        twitter: {
            label: 'Twitter',
            text: 'Follow development updates'
        },
        github: {
            label: 'GitHub',
            text: 'View source code'
        },
        email: {
            label: 'Email',
            text: 'Questions and feedback'
        },
        discord: {
            label: 'Discord',
            text: 'Join our Discord community'
        },
        updates: [
            {
                date: '2025-03-31',
                content: 'Redesigned site and add "How do I say..." mode.'
            },
            {
                date: '2025-03-23',
                content: 'Add built in flashcard program and Anki export.'
            },
            {
                date: '2025-03-11',
                content: 'Fixed issue with old audio not refreshing after link expires.'
            },
            {
                date: '2025-03-10',
                content: 'Added toggle for pronunciation display in sentence analysis.'
            },
            {
                date: '2025-03-09',
                content: 'Improved analysis for Chinese, Russian, and Japanese.'
            },
            {
                date: '2025-03-03',
                content: 'Better keyboard accessibility.'
            },
            {
                date: '2025-03-01',
                content: 'Added sound effects.'
            },
            {
                date: '2025-02-28',
                content: 'Added image extraction feature.'
            },
            {
                date: '2025-02-26',
                content: 'Added support for German, Dutch, Russian, and Turkish languages.'
            },
            {
                date: '2025-02-23',
                content: 'Added support for Japanese, Chinese, Spanish, Italian, and French languages.'
            },
            {
                date: '2025-02-20',
                content: 'Added feedback forum for users to submit feedback and suggestions.'
            },
            {
                date: '2025-02-19',
                content: 'Added word relations for plus users and fixed various minor issues.'
            },
            {
                date: '2025-02-16',
                content: 'Initial beta release'
            }
        ],
        upcomingFeaturesList: [
            'Long form input support',
            'Song lyrics analysis',
            'Hear audio for individual words',
            'Interactive grammar exercises based on saved sentences',
            'Community features for sharing and discussing sentences',
            'More languages!',
            'More features for premium users!'
        ],
        supportedLanguages: 'Supported Languages',
        languageSupportDescription: 'Hanbok now supports multiple languages, allowing you to analyze and learn sentences in any of the following languages:'
    },
    feedback: {
        pageTitle: 'Hanbok - Feedback',
        title: 'Feedback Forum',
        description: 'Please share your feedback and suggestions with us. We value your input and are always looking for ways to improve our service.',
        submitPlaceholder: 'Share your thoughts or suggestions...',
        replyPlaceholder: 'Write a reply...',
        submitButton: 'Submit Feedback',
        loginPrompt: 'Please log in to share your feedback',
        loading: 'Loading...',
        emptyState: 'No comments yet. Be the first to share your thoughts!',
        actions: {
            reply: 'Reply',
            delete: 'Delete',
            submit: 'Submit',
            cancel: 'Cancel',
            previous: 'Previous',
            next: 'Next'
        },
        pagination: {
            page: 'Page {current} of {total}'
        },
        youBadge: 'You',
        errors: {
            loadFailed: 'Failed to load feedback',
            submitFailed: 'Failed to submit feedback. Please try again.',
            deleteFailed: 'Failed to delete feedback'
        }
    },
    profile: {
        pageTitle: 'Hanbok - Profile',
        title: 'Profile',
        userInfo: 'User Info',
        name: 'Name',
        email: 'Email',
        tier: 'Tier',
        tierTypes: {
            free: 'Free',
            basic: 'Basic',
            plus: 'Plus',
            unknown: 'Unknown'
        },
        signOut: "Sign Out",
        remainingAudioGenerations: 'Remaining Audio Generations',
        remainingImageExtracts: 'Remaining Image Extracts',
        remainingSentenceAnalyses: 'Remaining Sentence Analyses',
        extendedTextAnalyses: 'Extended Text Analyses This Week',
        weekSentencesRemaining: 'Weekly Sentence Analyses Remaining',
        unlimited: 'Unlimited',
        maxSavedSentences: 'Max Saved Sentences',
        maxSavedWords: 'Max Saved Words',
        manageSubscription: 'Manage Subscription',
        manageSubscriptionLink: 'Click here to manage your subscription',
        bonusAlert: {
            title: 'Get 15 Free Audio Generations! 🎉',
            description: 'Share your feedback with us on our feedback page and receive 15 additional audio generations as a thank you!'
        },
        tierInfo: {
            free: {
                title: "Free User Benefits",
                description: "You have limited sentence analyses, audio generations, image extractions, and saves. Upgrade to Basic for unlimited sentence analyses and saves!"
            },
            basic: {
                title: 'Basic User Benefits',
                description: "Enjoy unlimited sentence analyses and saves. Upgrade to Plus for unlimited audio generations and image extractions!"
            },
            plus: {
                title: 'Plus User Benefits',
                description: 'Enjoy unlimited sentence analyses, audio generations, image extractions, saves, and priority support!'
            },
            moreDetails: 'For more details, visit our'
        },
        settings: "Settings:",
        settingsMoved: "Theme and language settings now live under the settings icon at the top right of the dashboard.",
        themes: {
            theme: "Theme",
            light: "Light",
            dark: "Dark",
            sepia: "Sepia",
            neopolitan: "Neopolitan",
            forest: "Forest",
            wiiu: "WiiU",
            edo: "Edo",
            rocket: "Rocket",
            miku: "Miku",
            frutiger: "Frutiger",
            lizard: "Lizard",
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
        pageTitle: 'Hanbok - Login',
        title: 'Login',
        description: 'Log in with Google to unlock powerful features for your language learning learning journey. Don\'t have an account? One will be created for you automatically.',
        features: {
            save: 'Bookmark sentences and save words directly to your flashcard deck for later review',
            audio: '15 free audio sentence generations',
            premium: 'Access to upcoming premium features'
        },
        freeAccount: '✨ Free Account',
        secureSignIn: '🔐 Secure Google Sign In',
        girlImageAlt: 'Illustration of a girl'
    },
    pricing: {
        pageTitle: 'Hanbok pricing | Hanbok',
        title: 'Understand what you read. Check what you write.',
        subtitle: `Free gives you ${FREE_WEEKLY} breakdowns a week. Plus has no limit, so you can work through a whole episode or chapter and check every sentence you write.`,
        
        // Plan names
        plans: {
            free: 'Starter',
            basic: 'Basic',
            plus: 'Plus'
        },
        
        // Plan pricing
        pricing: {
            currency: '$',
            forever: 'forever',
            perMonth: 'per month',
            perMonthBilled: 'per month, billed annually'
        },
        
        // Billing options
        billing: {
            monthly: 'Monthly',
            yearly: 'Yearly',
            saveUp: 'SAVE 42%',
            billedAs: 'Billed as',
            annually: 'annually'
        },
        
        // Plan features
        features: {
            free: {
                analyses: `${FREE_WEEKLY} sentence breakdowns a week`,
                conversations: 'Limited AI conversations',
                limitations: 'Limited dictionary access',
                support: 'Community support'
            },
            basic: {
                analyses: 'Unlimited sentence analyses',
                extendedText: 'Unlimited extended text',
                conversations: '50 conversations per month',
                saves: 'Unlimited saves',
                support: 'Priority support'
            },
            plus: {
                unlimited: 'Unlimited sentence breakdowns',
                audio: 'Hear any sentence read aloud',
                image: 'Break down text from photos and screenshots',
                support: 'Priority support',
                subtext: 'For learners who read, watch and write in the language every day.'
            }
        },
        
        // Badges and labels
        badges: {
            mostPopular: 'Most Popular',
            limitedOffer: 'Limited Offer',
            save: 'Save',
            guarantee: '30-day money-back guarantee'
        },
        
        // Plan buttons
        planButtons: {
            stayFree: 'Stay on Free',
            getPlus: 'Get Plus Access',
            getBasic: 'Subscribe to Basic'
        },
        
        // Why Upgrade section
        whyUpgrade: {
            title: 'What people use Plus for',
            read: {
                title: 'Understand what you watch and read',
                desc: 'Paste a line from a drama, webtoon, YouTube video or song and see how each part works, including the casual forms textbooks skip.'
            },
            write: {
                title: 'Check your own writing',
                desc: 'Break down a sentence you wrote in Korean or Japanese. Hanbok marks what to fix and why. Even when it’s correct, it shows how a native speaker would say it.'
            },
            image: {
                title: 'Snap a page',
                desc: 'Take a photo of a manga page, menu or screenshot and break down the text in it. Then hear every sentence read aloud.'
            }
        },
        
        // Support section (Footer CTA)
        finalCta: {
            title: 'Pick up where the free breakdowns stop',
            button: 'See the plans'
        },
        
        upgradeOptions: 'Upgrade Options',
        limitedTimeOffer: 'Limited Time Only - 50% OFF',
        oneTimePurchase: 'One-Time Purchase',
        monthlySubscriptionBasic: 'Monthly Subscription - Basic Tier',
        monthlySubscriptionPlus: 'Monthly Subscription - Plus Tier',
        bestValue: 'Best Value',
        perMonth: '/ month',
        buttons: {
            buyNow: 'Buy Now',
            subscribe: 'Subscribe'
        }
    },
    success: {
        processing: {
            title: 'Processing Payment...',
            description: 'Please wait while we confirm your payment.'
        },
        completed: {
            title: 'Thank You!',
            description: 'Your payment was successful and your account has been upgraded.',
            viewProfile: 'View Profile',
            startLearning: 'Start Learning'
        }
    },
    home: {
        pageTitle: 'Hanbok - Home',
        title: 'hanbok',
        subtitle: 'Master {language}. One sentence at a time.',
        description: 'Break down Korean sentences into their components and understand grammar patterns, vocabulary, and usage.',
        tryExample: 'Or try an example sentence:',
        stats: {
            sentencesAnalyzed: 'Sentences Analyzed',
            wordsLearned: 'Words Being Learned',
            activeUsers: 'Users Learning Now'
        },
        exampleSentences: [
            "I will go to the library tomorrow to study Korean.",
            "I have been learning Korean for three years, but I'm still not fluent.",
            "Could you please tell me where the nearest subway station is?",
            "If it rains tomorrow, I will stay home and watch a movie instead of going to the park."
        ],
        about: {
            exampleBreakdown: "Example Breakdown",
            features: "Features",
            breakdownHeader: "Sentence Breakdown and Translation",
            imageToTextHeader: "Image to Text Recognition",
            flashcardsHeader: "Spaced Repetition Flashcards",
            whatUsersSayHeader: "What Users Are Saying",
            callToActionHeader: "Ready to accelerate your language learning?",
            callToAction: "Join hundreds of learners using Hanbok to master Korean, Chinese, Japanese and more.",
            breakdownParagraph1: "Break down sentences word by word with detailed grammar explanations. Perfect for understanding sentence structure and learning new vocabulary in context.",
            breakdownParagraph2: "Need to say something specific? Use our 'How do I say' mode - just enter your sentence in English (or your native language), specify the desired context or formality level, and we'll help you express it naturally. Learn the perfect way to say things while understanding exactly how the translation works.",
            imageToTextParagraph: "Simply upload an image containing text, and we'll extract and analyze it for you. Great for learning from real-world materials like manga, manhwa, anime, TV shows, signs, menus, or social media posts.",
            flashcardsParagraph: "Save words and phrases you want to remember. Our smart flashcard system helps you review them at the optimal time to maximize your learning.",
            whatUsersSayParagraph: "Join hundreds of learners using Hanbok to master Korean, Chinese, Japanese and more.",
            multiLanguageHeader: "Multi-Language Support",
            multiLanguageParagraph: "Translate between Korean and English, Chinese, Japanese, and more. Our platform supports a wide range of languages, making it easy to learn any language you want.",
            mobileSupportHeader: "Mobile Support",
            mobileSupportParagraph: "Hanbok is fully responsive and works on all devices. Whether you're on your phone, tablet, or desktop, you can use Hanbok to learn!",
        }
    },
    sentenceForm: {
        placeholder: '{language} sentence to analyze...',
        placeholderNative: '{language} sentence to translate...',
        placeholderContext: '(Optional) Desired context, recipient, formality level, etc.',
        analyze: 'Analyze',
        analyzing: 'Analyzing...',
        opening: 'Done! Opening your breakdown...',
        processing_image: 'Processing image...',
        text_disabled_with_image: 'Text input is disabled when an image is uploaded.',
        camera: {
            open: 'Take a photo',
            upload: 'Upload an image',
            title: 'Take a photo',
            hint: 'Hold the text steady and fill the frame. You can check it before analyzing.',
            starting: 'Starting camera...',
            snap: 'Take photo',
            cancel: 'Cancel',
            unavailable: "We couldn't open your camera. Check the browser's camera permission, or upload an image instead.",
        },
        loading: {
            structure: 'Analyzing sentence structure...',
            grammar: 'Identifying grammar points...',
            pronunciation: 'Checking pronunciation patterns...',
            kimchi: 'Eating kimchi...',
            elements: 'Processing language elements...',
            breakdown: 'Preparing detailed breakdown...'
        },
        sayingIt: 'Putting that into {language}...',
        errors: {
            not_korean: 'Please enter a sentence using Korean characters (Hangul).',
            invalid_grammar: 'This sentence appears to have grammatical errors.',
            nonsensical: "This input doesn't form a meaningful Korean sentence.",
            cannot_say: "We couldn't read that. Try a word or sentence in {language} or English.",
            timeout: 'The request took too long. Please try again.',
            other: 'There was an error analyzing your input.',
            empty: 'Please enter a sentence.',
            file_too_large: "We couldn't read that image. Try a different photo or a screenshot.",
            invalid_file: 'Please choose an image file.',
            server: 'Something went wrong on our end. Please try again in a moment.',
        },
        translateMode: {
            analysis: 'Analyze {language} sentence',
            translate: 'How do I say...',
        },
        mode: "Mode",
        translate: "Translate",
        analyze: "Analyze",
        askAI: "Ask AI",
        askAIHelp: "Ask AI tutor about this sentence",
        howDoISay: "How Do I Say...?",
        gotASentence: "Got a sentence? Let's dissect it.",
    },
    analysis: {
        pageTitle: 'Hanbok - Sentence: ',
        typedIn: '“{text}” in {language}:',
        original: 'Original',
        translation: 'Translation',
        words: 'Words',
        synonyms: 'Synonyms',
        antonyms: 'Antonyms',
        showRelatedWords: 'Show related words',
        hideRelatedWords: 'Hide related words',
        wordInfo: {
            function: 'Function',
            notes: 'Notes',
            role: 'The role of this word in the sentence is',
            particles: 'Particles',
            structure: 'This word appears in the ',
            aspect: 'The aspect of this verb is ',
            form: 'The form of this word is ',
            politeness: 'Politeness level',
            case: 'The case of this word is ',
            poeticMeaning: 'Poetic meaning',
            aspectMarker: 'Aspect marker',
            tense: 'Tense',
            mood: 'Mood',
            aspectSteps: 'Aspect steps',
            affixationStructure: 'Affixation structure',
            voice: 'Voice',
            affixationSteps: 'Affixation steps',
            postpositions: 'Postpositions',
        },
        conjugation: {
            tense: 'Tense',
            formality: 'Formality',
            steps: 'Conjugation Steps',
            person: 'Person',
            number: 'Number',
            gender: 'Gender',
            mood: 'Mood',
            dictionaryForm: 'Dictionary form',
            takeOff: 'Take off {ending}',
            stem: 'stem',
            play: 'Play the steps',
            pause: 'Pause'
        },
        hoverExplanation: 'Hover over a word for explanation.',
        sentenceNotes: {
            title: 'About the Sentence',
            formality: 'Formality:',
            context: 'Example Context:'
        },
        variants: {
            title: 'Variants',
            whenToUse: 'When to use'
        },
        saveButton: {
            save: "Save sentence",
            remove: "Remove from saved"
        },
        settingsButton: {
            title: "Settings",
            showPronunciations: "Show pronunciations",
            playSoundEffects: "Play sound effects"
        },
        grammar: 'Grammar',
        examples: 'Examples',
        askAI: 'Ask AI',
        askAIHelp: "Ask AI tutor about this sentence"
    },
    limitReached: {
        storageTitle: 'Storage Limit Reached',
        plusFeatureTitle: 'Plus Feature',
        imageExtractsTitle: 'Image Extract Limit Reached',
        imageExtractsMessage: 'You\'ve used all your free image extractions for this month. Upgrade your account to process more images or view pricing options to purchase more.',
        relatedWordsMessage: 'Viewing related words is a Plus feature. Upgrade your account to see synonyms, antonyms, and expand your vocabulary!',
        storageMessage: 'You\'ve reached the maximum number of saved {type} for your current plan.',
        viewPricing: 'View Pricing',
        maybeLater: 'Maybe Later',
        sentenceAnalysesTitle: 'Weekly Sentence Analysis Limit Reached',
        sentenceAnalysesMessage: `You have used all ${FREE_WEEKLY} of your free weekly sentence analyses. Get unlimited analyses for only $9.99/month, or purchase an additional 100 analyses for just $1.`,
        firstFiveUsedTitle: 'Weekly Sentence Analysis Usage',
        firstFiveUsedMessage: 'You have used 5 out of your 10 free weekly sentence analyses. Get unlimited analyses for only $4/month, or purchase an additional 100 analyses for just $1.',
        fifteenRemainingTitle: 'Weekly Sentence Analysis Update',
        fifteenRemainingMessage: 'You have 15 sentence analyses remaining for this week. Get unlimited analyses for only $4/month, or purchase an additional 100 analyses for just $1.',
        fiveRemainingTitle: 'Weekly Sentence Analysis Alert',
        fiveRemainingMessage: 'You only have 5 sentence analyses remaining for this week. Get unlimited analyses for only $4/month, or purchase an additional 100 analyses for just $1.'
    },
    loginRequired: {
        title: 'Login Required',
        messages: {
            'related-words': {
                main: 'Create a free account to access word relationships and expand your vocabulary!',
                sub: 'Join thousands of learners using Hanbok to improve their language skills.'
            },
            'audio': {
                main: 'Create a free account to generate audio and hear lifelike pronunciation!',
                sub: 'Join thousands of learners using Hanbok to improve their speaking and listening.'
            },
            'sentence-analyses': {
                title: 'Keep going with a free account',
                main: `You've used this week's free tries. A free account gets ${FREE_WEEKLY} breakdowns a week and keeps every one in your Library.`,
                sub: 'No card needed. The sentences you just broke down come with you.'
            },
            'image-extracts': {
                main: 'Create a free account to extract text from images!',
                sub: 'Free accounts get 20 free image extractions to help you analyze text from any source.'
            },
            'default': {
                main: 'Create a free account to start saving {type} and track your learning progress!',
                sub: 'Join thousands of learners using Hanbok to improve their language skills.'
            }
        },
        createAccount: 'Create Account',
        signUpWithEmail: 'Sign up with email',
        maybeLater: 'Maybe Later'
    },
    audioPlayer: {
        generateAudio: 'Generate Audio',
        generating: 'Generating...',
        playAudio: 'Play Audio',
        slow: 'Slow',
        slowOff: 'Play at slow speed (0.7x)',
        slowOn: 'Slow speed is on (0.7x) and stays on. Tap for normal speed.',
        speakerImages: {
            female: 'girl',
            male: 'boy'
        },
        loginRequired: {
            title: 'Sign in to generate audio samples and hear the sentence spoken by lifelike speakers.',
            cta: 'Make a free account',
        },
        slowLoginRequired: {
            title: 'Sign in to listen to slow audio.',
            cta: 'Sign In',
        },
        lengthLimit: {
            title: 'Audio for sentences over 50 characters is a paid feature.',
            cta: 'View Plans',
        },
        noCredits: {
            title: 'You have no remaining audio credits.',
            cta: 'Get More',
        }
    },
    bookmarks: {
        pageTitle: 'Hanbok - Bookmarks',
        title: 'Bookmarks',
        libraryBlurb: 'Save your favorite breakdowns and return to them anytime.',
        searchPlaceholder: 'Search bookmarks',
        showAll: 'All items',
        showSentences: 'Sentences',
        showExtended: 'Extended texts',
        extendedBadge: 'Extended text',
        extendedNoSummary: 'Open to view the full breakdown',
        untitledExtendedText: 'Untitled extended text',
        sentencesCount: '{count} sentences',
        sentences: 'Sentences',
        loading: 'Loading...',
        noSentences: 'No saved sentences found.',
        clickBookmark: 'Click the',
        toSave: 'icon to save.',
        savedOn: 'Saved on',
        prev: 'Previous',
        next: 'Next',
        pageOf: 'Page {current} of {total}',
        fetchError: 'Error fetching saved sentences.'
    },
    history: {
        pageTitle: 'Hanbok - History',
        title: 'History',
        libraryBlurb: 'Revisit every analysis and keep track of what you’ve explored.',
        searchPlaceholder: 'Search history',
        showAll: 'All items',
        showSentences: 'Sentences',
        showExtended: 'Extended texts',
        extendedBadge: 'Extended text',
        extendedNoSummary: 'Open to view the full breakdown',
        untitledExtendedText: 'Untitled extended text',
        sentencesCount: '{count} sentences',
        loading: 'Loading...',
        noSentences: 'No sentences found.',
        generateSentences: 'Generate some sentences to see them here!',
        createdOn: 'Created on',
        prev: 'Previous',
        next: 'Next',
        pageOf: 'Page {current} of {total}',
        fetchError: 'Failed to fetch sentences.'
    },
    cards: {
        pageTitle: 'Hanbok - Flashcards',
        deckPageTitle: 'Hanbok - {language} Flashcards',
        studyPageTitle: 'Hanbok - Studying {language} Flashcards',
        title: 'Flashcards',
        subtitle: 'Study your saved words with spaced repetition',
        deckTitle: 'Flashcard Deck',
        loading: 'Loading...',
        noDecks: 'No flashcard decks found.',
        saveWordsToCreate: 'Save words in different languages to create decks.',
        cards: 'cards',
        new: 'New',
        learning: 'Learning',
        relearning: 'Relearning',
        review: 'Review',
        due: 'Due',
        lastReviewed: 'Last reviewed',
        studyNow: 'Study Now',
        completedForDay: 'Great job! You\'ve completed all your cards for today.',
        checkBackTomorrow: 'Check back tomorrow to keep up your streak and continue learning.',
        cardsInDeck: 'Cards in this deck',
        noCardsInDeck: 'No cards in this deck yet.',
        fetchError: 'Error fetching flashcards.',
        deckNotFound: 'Deck not found.',
        viewMode: 'View mode',
        gridView: 'Grid',
        tableView: 'Table',
        front: 'Front',
        back: 'Back',
        state: 'State',
        interval: 'Interval',
        easeFactor: 'Ease',
        nextReview: 'Next Review',
        reviews: 'Reviews',
        lapses: 'Lapses',
        days: 'days',
        unknownWord: 'Unknown word',
        unknownTranslation: 'Unknown translation',
        available: 'available',
        limitedTo: 'limited to',
        total: 'total',
        studied: 'studied',
        today: 'today',
        deckSettings: 'Deck Settings',
        settingsError: 'Error loading settings',
        settingsUpdateError: 'Error updating settings',
        settingsSaved: 'Settings saved successfully',
        newCardsPerDay: 'New cards per day',
        newCardsPerDayHelp: 'Maximum number of new cards to introduce each day',
        reviewsPerDay: 'Reviews per day',
        reviewsPerDayHelp: 'Maximum number of reviews to show each day',
        showAdvanced: 'Show Advanced Settings',
        hideAdvanced: 'Hide Advanced Settings',
        advancedSettings: 'Advanced Settings',
        advancedSettingsDescription: 'These settings control the spaced repetition algorithm. Only change them if you understand how they work.',
        learningSteps: 'Learning steps (minutes)',
        learningStepsHelp: 'Comma-separated list of intervals (in minutes) for learning cards',
        whatAreLearningSteps: 'What are Learning Steps?',
        learningStepsExplanation1: 'Learning steps are short intervals (in minutes) that new cards go through before entering the regular review schedule.',
        learningStepsExplanation2: 'When you see a new card, you\'ll review it multiple times according to these steps before it graduates to the spaced repetition system.',
        learningStepsExample: 'Example: With steps "1, 10, 60, 1440" (1min, 10min, 1hr, 1day), you\'ll see a new card 4 times with increasing intervals if you answer correctly each time.',
        invalidLearningSteps: 'Learning steps must be a comma-separated list of positive numbers',
        saveSettings: 'Save Settings',
        saving: 'Saving...',
        cancel: 'Cancel',
        settings: 'Settings',
        showing: 'Showing',
        study: {
            studying: 'Studying',
            answer: 'Answer',
            question: 'Question',
            showAnswer: 'Show Answer',
            showQuestion: 'Show Question',
            rateYourRecall: 'How well did you remember this?',
            again: 'Again',
            hard: 'Hard',
            good: 'Good',
            easy: 'Easy',
            stepSettings: 'Learning steps',
            defaultSteps: 'Default',
            finishedStudying: 'You\'re done for today! Come back tomorrow to keep learning.',
            errorUpdating: 'Error updating card progress',
            nextCard: 'Next Card',
            currentProgress: 'Progress',
            cardsLeft: 'cards left',
            mute: 'Mute audio',
            unmute: 'Unmute audio',
            playAudio: 'Play audio',
            showAgain: 'repeat in session',
            newCards: 'New',
            learningCards: 'Learning',
            dueCards: 'Due',
            totalCards: 'Total',
            spaceOrEnter: 'Press Space or Enter',
            againShortcut: 'Press 1 for Again',
            hardShortcut: 'Press 2 for Hard',
            goodShortcut: 'Press 3 for Good',
            easyShortcut: 'Press 4 for Easy',
            showAnswerShortcut: 'Press Space or Enter to show answer'
        },
        actions: 'Actions',
        editCard: 'Edit card',
        addCard: 'Add card',
        addFirstCard: 'Add your first card',
        exportDeck: 'Export deck',
        exportDeckForAnki: 'Export deck for Anki',
        exportError: 'Failed to export deck',
        editModal: {
            title: 'Edit Card',
            createTitle: 'Create New Card',
            frontPlaceholder: 'Enter the front side of the card...',
            backPlaceholder: 'Enter the back side of the card...',
            fieldsRequired: 'Both front and back fields are required',
            saveError: 'Failed to save card',
            createError: 'Failed to create card',
            deleteError: 'Failed to delete card',
            confirmDelete: 'Are you sure you want to delete this card? This action cannot be undone.',
            create: 'Create Card'
        }
    },
    common: {
        back: 'Back',
        page: 'Page',
        of: 'of',
        showing: 'Showing',
        cards: 'cards',
        previous: 'Previous',
        next: 'Next',
        select: 'Select',
        save: 'Save',
        cancel: 'Cancel',
        delete: 'Delete',
        close: 'Close',
        saving: 'Saving...'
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
        linkCopied: 'Link copied to clipboard! Share it with your friends.',
        redesignBadge: 'New look',
        redesignTitle: 'Hanbok has a new look',
        redesignBody: 'Same Hanbok, same account. Your sentences, words and flashcards are right where you left them.',
        redesignPath: 'A Home page that shows today\'s path: read, understand, keep, review',
        redesignReview: 'Flashcards that show the sentence you found each word in',
        redesignLibrary: 'Your history and saved sentences together in Library',
        redesignCta: 'See what\'s new',
        redesignDismiss: 'Take me to Hanbok',
        redesignFeedback: 'Something look off or missing?',
        redesignFeedbackLink: 'Tell us',
        speakBadge: 'New',
        speakTitle: 'Practice speaking with Horang and Sora',
        speakBody: 'Have real conversations in Korean out loud, in everyday scenes like a café or a taxi ride.',
        speakRolePlay: 'Role-play real situations out loud',
        speakHelp: 'Get help in English whenever you\'re stuck',
        speakWords: 'Your saved words come up in conversation',
        speakCta: 'Try a 5-minute call',
        speakDismiss: 'Maybe later',
        speakReadMore: 'Read the update'
    },
    subscriptionPrompt: {
        title: 'Support Hanbok Development!',
        description: 'Enjoying Hanbok? Please consider supporting the site so I can continue to develop new features, improve existing ones, and keep the site running!',
        basicTierTitle: 'Basic Tier - $4/month',
        basicTierDesc: 'Get unlimited sentence analyses, saved sentences, flashcards for all your learning needs.',
        plusTierTitle: 'Plus Tier - $10/month',
        plusTierDesc: 'Unlock everything! Unlimited analyses, saves, audio generations, image extractions, word insights, and priority support.',
        callToAction: 'Your support makes a huge difference!',
        viewPricing: 'View Plans or Donate',
        maybeLater: 'Maybe Later'
    },
    navbar: {
        home: 'Home',
        bookmarks: 'Bookmarks',
        cards: 'Flashcards',
        profile: 'Profile',
        about: 'About',
        feedback: 'Feedback',
        pricing: 'Pricing',
        lyrics: 'Lyrics',
        logout: 'Logout'
    },
    stats: {
        studyStats: 'Study Statistics',
        yourProgress: 'Your Progress',
        currentStreak: 'Current Streak',
        maxStreak: 'Max Streak',
        studyActivity: 'Study Activity',
        cardsReviewed: 'Cards Reviewed',
        newCardsStudied: 'New Cards',
        reviewsCompleted: 'Reviews',
        daysStudied: 'Days Studied',
        avgPerDay: 'Avg. Per Day',
        activityLevel: 'Activity Level',
        noActivity: 'No activity',
        startStreak: 'Start your study streak today!',
        firstDayStreak: 'First day of your streak! Keep it up!',
        keepGoing: 'You\'re building momentum. Keep it up!',
        doingGreat: 'You\'re doing great! Keep the streak alive!',
        impressive: 'Impressive streak! You\'re making real progress!',
        amazing: 'Amazing dedication! Your consistency is paying off!',
        extraordinary: 'Extraordinary commitment! You\'re a language learning machine!',
        legendary: 'Legendary streak! Your dedication is truly inspiring!',
        noActivityYet: 'No study activity recorded yet. Start studying to see your progress!',
        noStatsYet: 'No study statistics available yet. Complete some reviews to see your progress!',
        noStreakYet: 'No streak yet. Start studying daily to build a streak!',
        statsError: 'Error loading study statistics'
    },
    days: {
        mon: 'M',
        tue: 'T',
        wed: 'W',
        thu: 'T',
        fri: 'F',
        sat: 'S',
        sun: 'S'
    },
    flashcardsFeature: {
        title: 'Spaced Repetition Flashcards',
        description: 'Our built-in flashcard system helps you master vocabulary efficiently using the proven SM-2 spaced repetition algorithm. Learn words you actually encounter in real content and build long-term memory through consistent daily practice.',
        addWordsAlt: 'Add words to flashcards from sentence analysis',
        mainAlt: 'Flashcards main deck view',
        statsAlt: 'Flashcards statistics view',
        studyAlt: 'Flashcards study interface',
        
        addWords: {
            title: 'Add Words While You Learn',
            description: 'Easily add vocabulary directly from sentence analysis with one click. The system automatically includes related synonyms and antonyms to enrich your learning experience.'
        },
        
        main: {
            title: 'Organized by Language',
            description: 'Each language you\'re learning gets its own deck. See at a glance how many cards you have in total, plus new words, learning cards, and reviews due for today.'
        },
        
        stats: {
            title: 'Track Your Progress',
            description: 'Monitor your learning with detailed statistics including daily streak count, maximum streak, study activity heatmap, and general stats like total reviews and study days.'
        },
        
        study: {
            title: 'Efficient Study Sessions',
            description: 'The study interface shows vocabulary on the front and translations on the back. Listen to audio pronunciation and rate how well you remembered each word to optimize future review scheduling.'
        }
    },
    lyrics: {
        pageTitle: 'Hanbok - Lyrics',
        lyricPageTitle: 'Hanbok - {song} Lyrics',
        adminPageTitle: 'Hanbok - Lyrics Admin Panel',
        suggestions: {
            pageTitle: 'Hanbok - Song Suggestions',
            title: "Song Suggestions",
            subtitle: "Request your favorite songs to be added to our lyrics collection",
            suggestSong: "Suggest a Song",
            loginPrompt: "Please log in to suggest songs.",
            login: "Log in",
            form: {
                songName: "Song Name",
                artist: "Artist/Band",
                genre: "Genre",
                language: "Language",
                youtubeUrl: "YouTube URL (optional)",
                youtubeUrlPlaceholder: "https://www.youtube.com/watch?v=...",
                submit: "Submit Suggestion",
                submitting: "Submitting...",
                submitSuccess: "Suggestion submitted successfully!",
                requiredFields: "Song name and artist are required"
            },
            status: {
                loading: "Loading suggestions...",
                noSuggestions: "No suggestions found. Be the first to suggest a song!",
                watchOnYoutube: "Watch on YouTube",
                upvoteTitle: {
                    loggedIn: "Upvote this suggestion",
                    loggedOut: "Log in to upvote"
                },
                deleteTitle: "Delete this suggestion",
                pending: "Pending",
                approved: "Approved",
                rejected: "Rejected",
                completed: "Completed"
            },
            card: {
                by: "by",
                deleteConfirm: "Are you sure you want to delete this suggestion?"
            },
            errors: {
                fetchFailed: "Failed to fetch suggestions",
                connectionError: "Failed to connect to the server",
                submitFailed: "Failed to submit suggestion",
                updateStatusFailed: "Failed to update status: {message}",
                deleteFailed: "Error deleting suggestion"
            }
        },
        title: "Lyrics",
        description: "Find detailed translations and breakdowns of your favorite songs",
        adminPanel: "Admin Panel",
        suggestBox: {
            title: "Suggest Songs!",
            description: "I'm actively adding more songs based on your suggestions! Please submit the songs you would like to see, or vote on the ones that others have submitted.",
            button: "Suggest a Song"
        },
        categories: {
            kpop: "K-Pop",
            jpop: "J-Pop",
            anime: "Anime",
            title: "Categories"
        },
        newThisWeek: {
            title: "New This Week",
            badge: "NEW"
        },
        status: {
            loading: "Loading lyrics...",
            noLyrics: {
                main: "No songs available for {category} yet.",
                suggestion: "Suggest a song to see it here!"
            }
        },
        errors: {
            fetchFailed: "Failed to fetch lyrics"
        },
        detail: {
            loading: "Loading...",
            error: "Error",
            notFound: "Lyrics not found",
            by: "by",
            tags: {
                language: "Language",
                genre: "Genre",
                anime: "Anime",
                views: "views"
            },
            share: {
                twitter: "X",
                email: "Email",
                discord: "Discord",
                copyLink: "Copy Link",
                copied: "Link copied to clipboard!"
            },
            help: {
                title: "Lyric Breakdown",
                description: "Click on a line in the lyrics to view the analysis"
            },
            columns: {
                original: "Original",
                translation: "Translation"
            },
            analysis: {
                title: "Lyric Breakdown",
                lines: "Lines {start}-{end}",
                line: "Line {number}",
                close: "Close"
            },
            favorite: "Favorite",
            back: "Back to Lyrics",
            backToFavorites: "Back to Favorites",
            favorited: "Favorited"
        },
        favorites: {
            pageTitle: "Hanbok - My Favorite Lyrics",
            count: "Favorites",
            description: "View and manage your favorite lyrics",
            empty: {
                title: "No favorite lyrics yet",
                description: "Add some to your favorites to see them here!",
                explore: "Explore Lyrics"
            },
            backToLyrics: "Back to Lyrics",
            title: "My Favorite Lyrics",
            subtitle: "View and manage your favorite lyrics",
            addToFavorites: "Add to Favorites",
            removeFromFavorites: "Remove from Favorites",
            sidebarTitle: "My Favorites",
            sidebarDescription: "View and manage your favorite lyrics",
            sidebarButton: "View Favorites"
        },
        comments: {
            title: "Comments",
            subtitle: "Add your thoughts and feedback",
            addComment: "Add Comment",
            loginPrompt: "Please log in to add comments.",
            login: "Log in",
            placeholder: "Add a comment...",
            submit: "Submit Comment",
            form: {
                comment: "Comment", 
            },
            loginButton: "Log in or Sign up",
            noComments: "No comments yet. Be the first to add one!",
            confirmDelete: "Are you sure you want to delete this comment?"
        }
    },
    history: {
        pageTitle: 'Hanbok - History',
        title: 'History',
        loading: 'Loading...',
        noSentences: 'No sentences found.',
        generateSentences: 'Generate some sentences to see them here!',
        createdOn: 'Created on',
        prev: 'Previous',
        next: 'Next',
        pageOf: 'Page {current} of {total}',
        fetchError: 'Failed to fetch sentences.'
    },
    tutor: {
        pageTitle: 'Hanbok - AI Tutor',
        chatHistory: 'Chat History',
        newChat: '+ New Chat',
        collapseSidebar: 'Collapse sidebar',
        showSidebar: 'Show sidebar',
        loadingConversations: 'Loading conversations...',
        noConversations: 'No conversations yet',
        deleteConversation: 'Delete conversation',
        deleteConfirm: 'Are you sure you want to delete this conversation?',
        deleteFailed: 'Failed to delete conversation',
        linkedTo: 'Linked to:',
        sentencePreview: {
            title: 'Asking about sentence analysis:',
            conversationsUsed: 'conversations used',
            limitWarning: 'You\'ve reached the conversation limit for this sentence. Upgrade to create more conversations.',
            limitReached: 'You\'ve reached the conversation limit for this sentence ({count}/{maxAllowed}). Please upgrade your plan or use an existing conversation.'
        },
        activeSentence: {
            discussing: 'Discussing sentence:',
            viewAnalysis: 'View Full Analysis →'
        },
        messages: {
            aiTutor: 'AI Tutor',
            writing: 'Writing',
            aiThinking: 'AI is thinking',
            typePlaceholder: 'Type your message...',
            startPlaceholder: 'Start a new conversation...',
            send: 'Send',
            inputDisabled: 'Input disabled due to limits'
        },
        intro: {
            title: 'What are you stuck on?',
            chooseLanguage: 'Choose your target language:',
            description: 'I\'m here to help you learn! Ask me about grammar rules, word meanings, pronunciation, cultural context, or anything else you\'re curious about.',
            tryAsking: 'Try asking:'
        },
        errors: {
            createFailed: 'Failed to create conversation',
            sendFailed: 'Failed to send message'
        },
        limits: {
            monthlyConversations: 'Monthly Conversations',
            freeUserRestriction: 'Free users can only start conversations from sentence analysis pages. Upgrade to start conversations from scratch.',
            monthlyLimitReached: 'You\'ve reached your monthly conversation limit.',
            freeUserNotice: 'Free users can only start conversations from sentences.',
            monthlyLimitReachedWarning: 'Monthly limit reached. Upgrade for more conversations.',
            messageLimitReached: 'You\'ve reached the message limit ({limit}) for this conversation. Start a new conversation or upgrade for more messages.',
        }
    },
    lessons: {
        comingSoon: "Coming Soon"
    },
    sidebar: {
        myAccount: "My Account",
        signIn: "Sign In",
        analyzeText: "Analyze Text",
        extendedText: "Extended Text",
        savedSentences: "Saved Sentences",
        flashcards: "Flashcards",
        koreanTyping: "Korean Typing",
        learnHangeul: "Learn Hangeul",
        tutor: "Tutor",
        history: "History",
        lyrics: "Lyrics",
        learn: "Learn",
        lessons: "Lessons",
        feedback: "Feedback",
        viewPlans: "View Plans",
        navigation: "Navigation",
        activity: "Activity",
        tools: "Tools",
        home: "Home",
        analyze: "Analyze",
        paragraphs: "Paragraphs",
        library: "Library",
        review: "Review",
        practice: "Practice",
        discover: "Discover",
        // One line under each sidebar item, so people see what each page does.
        desc: {
            home: "Your plan for today",
            analyze: "Break down any sentence",
            paragraphs: "Break down longer texts",
            library: "Your past breakdowns",
            review: "Flashcards of your words",
            myGrammar: "Grammar you've met",
            learn: "Short grammar guides",
            grammarByLevel: "Lessons by level",
            compose: "Write and get fixes",
            speak: "Practice speaking",
            tutor: "Ask Horangi anything",
            koreanTyping: "Learn the keyboard",
            learnHangeul: "Read the Korean alphabet",
            lyrics: "Songs, line by line",
            getApp: "Hanbok on your phone",
            extension: "Break down any website",
            feedback: "Report a bug or idea",
        },
    },
    reader: {
        kicker: "Read a passage",
        paste_title: "Paste something you want to read",
        paste_description: "A news article, a webtoon chapter, a textbook page, song lyrics. Kkachi turns it into a guided read with translations, key words and grammar.",
        to: "to",
        title_label: "Title",
        title_placeholder: "Optional",
        text_label: "Your text",
        text_placeholder: "Paste or type a few sentences or more. Leave a blank line between paragraphs.",
        paragraphs_count: "{count} paragraphs",
        sentences_count: "{count} sentences",
        ready_in: "Ready in about {seconds} seconds",
        start_reading: "Start reading",
        starting: "Starting...",
        over_limit: "Your plan reads up to {limit} characters at a time.",
        see_plans: "See plans",
        too_short: "Add at least one more sentence. For a single sentence, use the sentence analyzer.",
        try_sample: "Nothing to paste? Try one:",
        level_easy: "Easy",
        level_medium: "Medium",
        level_hard: "Hard",
        what_you_get: "What you get",
        benefit_read_title: "Read it your way",
        benefit_read: "Tap any word or sentence. Show or hide the translation.",
        benefit_grammar_title: "Grammar, found for you",
        benefit_grammar: "Each pattern lights up the sentences that use it.",
        benefit_keep_title: "Keep the new words",
        benefit_keep: "Save the words you didn't know to your flashcards.",
        benefit_quiz_title: "Check you understood",
        benefit_quiz: "A short quiz about the passage when you finish.",
        plan_free: "Free",
        your_plan: "Your plan · {plan}",
        text_length: "Text length",
        characters_value: "{count} characters",
        passages_this_week: "Passages this week",
        upgrade_longer: "Upgrade to read longer texts",
        recent_title: "Pick up where you left off",
        all_passages: "All passages",
        finished: "Finished",
        not_started: "Not started",
        read_of: "Read {read} of {total}",
        passages: "Passages",
        translation_label: "Translation",
        mode_tap: "Only when I tap",
        mode_all: "Under every sentence",
        mode_side: "Side by side",
        untitled: "Untitled passage",
        sentences_minutes: "{count} sentences · {minutes} min read",
        reading_now: "Kkachi is reading: {processed} of {total}",
        before_you_read: "Before you read",
        kkachi_reading: "Kkachi is reading your text. Sentences fill in as they're ready, and you can start reading right away.",
        more_words: "+{count} more",
        fewer: "Fewer",
        sentence: "sentence",
        legend_key_words: "Marked words are this passage's key words. Tap one to learn it.",
        key_word_title: "Key word for this passage",
        key_words_label: "Key words · marked in the text",
        save_short: "Save",
        saved_short: "Saved",
        save_words_hint: "Save a word to study it as a flashcard.",
        legend_grammar: "Sentences using {pattern}",
        clear: "Clear",
        finish_title: "Finished reading?",
        finished_title: "You read the whole passage!",
        finish_subtitle: "Three ways to make it stick.",
        quiz_button: "Quick quiz · {count} questions",
        save_key_words: "Save {count} key words",
        saving: "Saving...",
        read_another: "Read another",
        about_passage: "About this passage",
        notes_coming: "Notes on the whole passage appear when Kkachi finishes reading.",
        tap_tip: "Tap any word to open its sentence.",
        level_heading: "How hard is it?",
        grammar_in_text: "Grammar in this text",
        sections: "Jump to a section",
        sentence_of: "Sentence {current} of {total}",
        sentence_failed: "Kkachi couldn't read this sentence. Open the full breakdown to try again.",
        still_reading: "Kkachi is still reading this sentence...",
        word_by_word: "Word by word",
        grammar_tab: "Grammar · {count}",
        save_word: "Save {word} to flashcards",
        remove_word: "Remove {word} from flashcards",
        no_grammar: "No grammar patterns to point out here.",
        find_in_text: "Find it in the text",
        stop_highlighting: "Stop highlighting",
        full_breakdown: "Full breakdown",
        breaking_down: "Breaking it down...",
        breaking_down_long: "Kkachi is breaking this sentence down. It takes a few seconds the first time.",
        breakdown_failed: "That didn't work. Please try again.",
        breakdown_title: "Sentence {number}",
        previous: "Previous",
        next_sentence: "Next sentence",
        back_to_paste: "Read a passage",
        quiz_title: "Passage quiz",
        question_of: "Question {current} of {total}",
        quiz_correct: "Correct!",
        quiz_not_quite: "Not quite.",
        quiz_show_sentence: "Show me sentence {number}",
        quiz_continue: "Continue",
        quiz_perfect: "Perfect score!",
        quiz_perfect_note: "You understood the whole passage.",
        quiz_score: "{score} of {total} right",
        quiz_retry_note: "Reread the sentences you missed, then try again.",
        quiz_again: "Try again",
        quiz_done: "Done"
    },
    extended_text: {
        title: "Extended Text Analysis",
        description: "Analyze multiple sentences at once and see how they work together. Click on any sentence to see its detailed breakdown.",
        title_label: "Title",
        title_placeholder: "Give your text a title...",
        optional: "optional",
        text_label: "Text to Analyze",
        text_placeholder: "Enter your text here (multiple sentences)...",
        text_required: "Text is required",
        analyze_button: "Analyze Text",
        analyzing: "Analyzing...",
        saveButtonSave: "Save extended text",
        saveButtonRemove: "Remove from bookmarks",
        login_required: "Please log in to use extended text analysis",
        analysis_failed: "Failed to analyze text",
        submission_error: "An error occurred. Please try again.",
        char_limit_label: "Character limit",
        characters: "characters",
        weekly_usage_label: "Weekly extended analyses",
        weekly_usage_unlimited: "Unlimited",
        weekly_usage_login: "Log in to view usage",
        weekly_usage_meta: "Extended analyses remaining: {remaining}/{total}",
        language_selector_label: "Analyze text in",
        translation_language_label: "Explanations shown in {language}",
        language_meta: "Analyzing {language} text",
        translation_meta: "Explaining in {language}",
        login_gate_message: "Log in to unlock extended text analysis.",
        limit_reached: "You've reached your extended analysis limit for this week. Upgrade to enjoy unlimited analyses.",
        char_limit_error: "Text must be {limit} characters or less for your current plan.",
        login_cta: "Log in to analyze",
        close_tutorial: "Close tutorial",
        open_walkthrough: "View Tutorial",
        onboarding_next: "Next",
        onboarding_finish: "Got it",
        info_title: "What is Extended Text Analysis?",
        info_1: "Analyze longer passages with multiple sentences",
        info_2: "Get overall analysis of themes, tone, and structure",
        info_3: "Click individual sentences to see detailed breakdowns",
        loading: "Loading...",
        fetch_error: "Failed to load text",
        not_found: "Text not found",
        sentences_count: "{count} sentences",
        full_text: "Full Text",
        overall_analysis: "Overall Analysis",
        summary: "Summary",
        themes: "Themes",
        tone: "Tone",
        structure: "Structure",
        key_grammar_patterns: "Key Grammar Patterns",
        cultural_context: "Cultural Context",
        sentence_analysis: "Sentence Analysis",
        select_sentence_prompt: "Click on a sentence in the text to view its detailed analysis",
        close: "Close",
        full_translation: "Full Translation",
        analyze: "Tap to Analyze",
        progress_title: "Analyzing your text",
        progress_subtitle: "Breaking down {count} sentences...",
        progress_subtitle_generic: "Breaking down each sentence...",
        progress_status: {
            processing: "Preparing your extended analysis...",
            analyzing_sentence: "Analyzing sentence {current} of {total}",
            overall_analysis: "Synthesizing the big-picture insights...",
            saving_results: "Saving your analysis..."
        },
        progress_completed: "Analysis complete!",
        progress_redirect: "Sending you to the full results...",
        progress_count: "{processed} of {total} sentences analyzed",
        progress_quota: "{remaining} of {total} weekly extended analyses remaining",
        progress_tip: "Hang tight—feel free to review other content while we finish up.",
        progress_error: "Something went wrong while analyzing this text. Please try again.",
        progress_connection_lost: "We lost the connection. Refresh to try again.",
        progress_wait_message: "Please wait, this may take a moment. We are analyzing every sentence individually to provide a context-aware, comprehensive breakdown.",
        did_you_know: "Did you know:"
    }
};
