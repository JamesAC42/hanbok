import { FREE_WEEKLY } from '../lib/freePlan.js';
export const zhTW = {
    languagePicker: {
        changeNative: '更改母語:',
        changeLearning: '更改學習語言:',
        tooltip: '點選此處更改語言'
    },
    languages: {
        korean: '韓語',
        english: '英語',
        chinese: '簡體中文',
        chineseTraditional: '繁體中文',
        japanese: '日語',
        spanish: '西班牙語',
        italian: '義大利語',
        french: '法語',
        german: '德語',
        dutch: '荷蘭語',
        russian: '俄語',
        turkish: '土耳其語'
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
        pageTitle: 'Hanbok - 關於',
        title: '關於',
        whatIsHanbok: '什麼是hanbok？',
        description: 'hanbok是一個綜合語言學習工具，旨在幫助您理解和掌握多種語言的句子。hanbok將句子分解為組成部分，為韓語、日語、中文、西班牙語、義大利語和法語提供語法模式、詞彙和用法的詳細分析。',
        screenshotAlt: '截圖',
        exampleAnalysis: '句子分析示例',
        registeredFeatures: '註冊賬戶可以訪問男性和女性母語者的音訊示例，幫助您完善發音並理解自然的語言模式。我們還提供文化註釋，幫助您理解語言使用的上下文和更深層含義。',
        culturalNotes: '文化註釋和不同情境的變體',
        benefitsDescription: '無論您是初學者還是高階學習者，我們的工具都能幫助您在一個地方理解語法、詞彙和文化背景的細微差別。',
        saveFeature: '儲存您覺得有趣或具有挑戰性的句子以供日後參考。很快，您就可以從遇到的單詞和語法模式建立個性化學習卡組，透過間隔重複技術進行高效學習。',
        upcomingFeatures: '即將推出的功能',
        updateHistory: '更新歷史',
        contactLinks: '聯絡方式和連結',
        twitter: {
            label: '推特',
            text: '關注開發更新'
        },
        github: {
            label: 'GitHub',
            text: '檢視原始碼'
        },
        email: {
            label: '郵箱',
            text: '問題和反饋'
        },
        discord: {
            label: 'Discord',
            text: '加入我們的Discord社群'
        },
        updates: [
            {
                date: '2025-03-31',
                content: '重新設計網站並新增"如何說..."模式。'
            },
            {
                date: '2025-03-23',
                content: '新增內建閃卡程式和Anki匯出功能。'
            },
            {
                date: '2025-03-11',
                content: '修復了連結過期後舊音訊不重新整理的問題。'
            },
            {
                date: '2025-03-10',
                content: '在句子分析中新增了發音顯示開關。'
            },
            {
                date: '2025-03-09',
                content: '改進了中文、俄語和日語的分析。'
            },
            {
                date: '2025-03-03',
                content: '改進了鍵盤無障礙功能。'
            },
            {
                date: '2025-03-01',
                content: '新增了音效。'
            },
            {
                date: '2025-02-28',
                content: '新增了影象提取功能。'
            },
            {
                date: '2025-02-26',
                content: '新增了德語、荷蘭語、俄語和土耳其語支援。'
            },
            {
                date: '2025-02-23',
                content: '新增了日語、中文、西班牙語、義大利語和法語支援。'
            },
            {
                date: '2025-02-20',
                content: '新增了反饋論壇，供使用者提交反饋和建議。'
            },
            {
                date: '2025-02-19',
                content: '為Plus使用者新增了單詞關係功能，並修復了各種小問題。'
            },
            {
                date: '2025-02-16',
                content: '初始測試版釋出'
            }
        ],
        upcomingFeaturesList: [
            '帶有間隔重複學習的個性化詞彙卡組',
            '上傳或貼上文字截圖進行分析',
            '收聽單個單詞的音訊',
            '基於已儲存句子的互動語法練習',
            '用於分享和討論句子的社群功能',
            '更多語言！',
            '更多高階使用者功能！'
        ],
        supportedLanguages: '支援的語言',
        languageSupportDescription: 'hanbok現在支援多種語言，讓您可以分析和學習以下任何語言的句子:'
    },
    feedback: {
        pageTitle: 'Hanbok - 反饋',
        title: '反饋論壇',
        description: '請與我們分享您的反饋和建議。我們重視您的意見，並一直在尋找改進服務的方法。',
        submitPlaceholder: '分享您的想法或建議...',
        replyPlaceholder: '寫回復...',
        submitButton: '提交反饋',
        loginPrompt: '請登入以分享您的反饋',
        loading: '載入中...',
        emptyState: '還沒有評論。成為第一個分享想法的人！',
        actions: {
            reply: '回覆',
            delete: '刪除',
            submit: '提交',
            cancel: '取消',
            previous: '上一頁',
            next: '下一頁'
        },
        pagination: {
            page: '第 {current} 頁，共 {total} 頁'
        },
        youBadge: '你',
        errors: {
            loadFailed: '載入反饋失敗',
            submitFailed: '提交反饋失敗。請重試。',
            deleteFailed: '刪除反饋失敗'
        }
    },
    profile: {
        pageTitle: 'Hanbok - 個人資料',
        title: '個人資料',
        userInfo: '使用者資訊',
        name: '姓名',
        email: '電子郵件',
        tier: '等級',
        tierTypes: {
            free: '免費',
            basic: '基礎',
            plus: '高階',
            unknown: '未知'
        },
        remainingAudioGenerations: '剩餘音訊生成次數',
        remainingImageExtracts: '剩餘影象提取次數',
        remainingSentenceAnalyses: '剩餘句子分析',
        extendedTextAnalyses: 'Extended Text Analyses This Week',
        weekSentencesRemaining: '剩餘每週句子分析',
        unlimited: '無限制',
        maxSavedSentences: '最大儲存句子數',
        maxSavedWords: '最大儲存單詞數',
        manageSubscription: '訂閱管理',
        manageSubscriptionLink: '點選這裡管理訂閱',
        bonusAlert: {
            title: '獲得15次免費音訊生成！🎉',
            description: '在我們的反饋頁面分享您的意見，即可獲得額外15次音訊生成機會作為感謝！'
        },
        tierInfo: {
            free: {
                title: "免費使用者權益",
                description: "句子分析、語音生成、圖片提取和儲存功能有限。升級到基礎版以獲得無限制的句子分析和儲存！"
            },
            basic: {
                title: '基礎使用者權益',
                description: "享受無限制的句子分析和儲存。升級到高階版以獲得無限制的語音生成和圖片提取！"
            },
            plus: {
                title: '高階使用者權益',
                description: '享受無限制的句子分析、語音生成、圖片提取、儲存和優先支援！'
            },
            moreDetails: '更多詳情請訪問'
        },
        signOut: "登出",
        settings: "設定:",
        settingsMoved: "Theme and language settings now live under the settings icon at the top right of the dashboard.",
        themes: {
            theme: "主題",
            light: "淺色",
            dark: "深色",
            sepia: "褐色",
            neopolitan: "那不勒斯",
            forest: "森林",
            wiiu: "WiiU",
            edo: "江戶",
            rocket: "火箭",
            miku: "初音未來",
            frutiger: "Frutiger",
            lizard: "蜥蜴",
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
        pageTitle: 'Hanbok - 登入',
        title: '登入',
        description: '使用Google登入，解鎖強大的韓語學習功能。沒有賬號？系統會自動為您建立一個。',
        features: {
            save: '儲存句子和單詞以供日後複習',
            flashcards: '即將推出：間隔重複記憶卡片',
            audio: '15次免費句子音訊生成',
            premium: '訪問即將推出的高階功能'
        },
        freeAccount: '✨ 免費賬戶',
        secureSignIn: '🔐 安全的Google登入',
        girlImageAlt: '女孩插圖'
    },
    pricing: {
        pageTitle: 'Hanbok - 價格',
        title: '價格',
        upgradeOptions: '升級選項',
        limitedTimeOffer: '限時優惠 - 50%折扣',
        oneTimePurchase: '一次性購買',
        monthlySubscriptionBasic: '月度訂閱 - 基礎層',
        monthlySubscriptionPlus: '月度訂閱 - 增強層',
        bestValue: '最優惠',
        perMonth: '/ 月',
        subtitle: '為你的韓語學習之旅選擇最合適的方案',

        plans: {
            free: '免費',
            basic: '基礎',
            plus: '高階'
        },

        pricing: {
            currency: '$',
            forever: '永久有效',
            perMonth: '每月',
            perMonthBilled: '每月，按年計費'
        },
        
        billing: {
            monthly: '月付',
            yearly: '年付',
            saveUp: '節省高達42%',
            billedAs: '按',
            annually: '年收費'
        },

        features: {
            free: {
                analyses: `每週${FREE_WEEKLY}個句子分析`,
                extendedText: '每週2次擴充套件文字分析（最多1,000字元）',
                conversations: '每月5次免費對話',
                messages: '每次對話5條訊息',
                bookmarks: '最多收藏30個句子',
                flashcards: '最多60張閃卡',
                support: '社群支援'
            },
            basic: {
                analyses: '無限制句子分析',
                extendedText: '無限制擴充套件文字分析（最多5,000字元）',
                conversations: '每月50次對話',
                messages: '每次對話15條訊息',
                bookmarks: '無限收藏句子',
                flashcards: '無限閃卡',
                support: '優先支援'
            },
            plus: {
                everythingInBasic: '包含基礎方案的所有內容',
                extendedText: '無限制擴充套件文字分析（最多20,000字元）',
                imageExtraction: '無限制圖片文字提取',
                audioGeneration: '無限制語音生成',
                conversations: '每月200次對話',
                messages: '每次對話50條訊息',
                support: '高階支援'
            }
        },

        badges: {
            mostPopular: '最受歡迎',
            limitedOffer: '限時優惠',
            save: '節省'
        },

        planButtons: {
            getStartedFree: '免費開始'
        },

        oneTime: {
            title: '提升你的體驗',
            subtitle: '需要額外額度或功能？透過以下一次性購買獲取。',
            products: {
                extraSentences: {
                    name: '額外句子',
                    price: '$1',
                    description: '額外100個句子分析'
                },
                basicUpgrade: {
                    name: '基礎升級',
                    price: '$4',
                    description: '提高每日限額：30→150句子，60→200單詞'
                },
                audioPack: {
                    name: '音訊包',
                    price: '$6',
                    description: '50次額外語音生成用於發音練習'
                },
                imagePack: {
                    name: '圖片包',
                    price: '$5',
                    description: '150次圖片文字提取，用於真實內容學習'
                }
            }
        },

        support: {
            title: '支援該專案'
        },
        buttons: {
            buyNow: '立即購買',
            subscribe: '訂閱'
        },
        donate: {
            text: '— 或者捐贈支援本網站！—'
        }
    },
    success: {
        processing: {
            title: '正在處理付款...',
            description: '請等待我們確認您的付款。'
        },
        completed: {
            title: '謝謝！',
            description: '付款成功，您的賬戶已升級。',
            viewProfile: '檢視個人資料',
            startLearning: '開始學習'
        }
    },
    home: {
        pageTitle: 'Hanbok - 首頁',
        title: 'hanbok',
        subtitle: '掌握{language}。一句一句來。',
        description: '將韓語句子分解為組成部分，理解語法模式、詞彙和用法。',
        tryExample: '或者試試示例句子：',
        stats: {
            sentencesAnalyzed: '已分析句子',
            wordsLearned: '正在學習的單詞',
            activeUsers: '當前學習使用者'
        },
        exampleSentences: [
            "我昨天去了圖書館。",
            "你喜歡吃什麼菜？",
            "現在幾點了？",
            "我很喜歡學習語言。"
        ],
        about: {
            exampleBreakdown: "示例分析",
            features: "功能",
            breakdownHeader: "句子分解和翻譯",
            imageToTextHeader: "影象文字識別",
            flashcardsHeader: "間隔重複記憶卡",
            whatUsersSayHeader: "使用者評價",
            callToActionHeader: "準備加速您的語言學習嗎？",
            callToAction: "加入數百名使用Hanbok掌握韓語、中文、日語等語言的學習者。",
            breakdownParagraph1: "逐詞分解句子，提供詳細的語法解釋。完美地理解句子結構並在上下文中學習新詞彙。",
            breakdownParagraph2: "需要說些特定的話？使用我們的'如何說'模式 - 只需用中文（或您的母語）輸入句子，指定所需的語境或正式程度，我們將幫助您自然地表達。學習完美表達的方式，同時準確理解翻譯的工作原理。",
            imageToTextParagraph: "只需上傳包含文字的影象，我們將為您提取並分析文字。非常適合從漫畫、韓漫、動漫、電視節目、標誌、選單或社交媒體帖子等真實世界材料中學習。",
            flashcardsParagraph: "儲存您想記住的單詞和短語。我們的智慧記憶卡系統會在最佳時間幫助您複習，最大化您的學習效果。",
            whatUsersSayParagraph: "加入數百名使用Hanbok掌握韓語、中文、日語等語言的學習者。",
            multiLanguageHeader: "多語言支援",
            multiLanguageParagraph: "在韓語和中文、英語、日語等語言之間翻譯。我們的平臺支援廣泛的語言，使您可以輕鬆學習任何想學的語言。",
            mobileSupportHeader: "移動裝置支援",
            mobileSupportParagraph: "Hanbok完全響應式，適用於所有裝置。無論您使用手機、平板還是桌面電腦，都可以使用Hanbok學習！"
        }
    },
    sentenceForm: {
        placeholder: '請輸入{language}句子...',
        placeholderNative: '需要翻譯的{language}句子...',
        placeholderContext: '(可選) 所需語境、接收者、正式程度等。',
        analyze: '分析',
        analyzing: '分析中...',
        processing_image: '處理影象中...',
        text_disabled_with_image: '上傳影象時文字輸入被禁用。',
        loading: {
            structure: '正在分析句子結構...',
            grammar: '正在識別語法點...',
            pronunciation: '正在檢查發音模式...',
            kimchi: '正在吃泡菜...',
            elements: '正在處理語言元素...',
            breakdown: '正在準備詳細分析...'
        },
        errors: {
            not_korean: '請使用韓文（諺文）輸入句子。',
            invalid_grammar: '這個句子似乎有語法錯誤。',
            nonsensical: '這不是一個有意義的韓語句子。',
            timeout: '請求超時。請重試。',
            other: '分析輸入時出錯。',
            empty: '請輸入句子。',
            file_too_large: '影象檔案太大。最大大小為2MB。',
        },
        translateMode: {
            analysis: '分析{language}句子',
            translate: '如何說...',
        },
        mode: "模式",
        howDoISay: "怎麼說...?",
        gotASentence: "有句子嗎？讓我們來分析。",
    },
    analysis: {
        pageTitle: 'Hanbok - 句子: ',
        original: '原文',
        translation: '翻譯',
        words: '單詞',
        synonyms: '同義詞',
        antonyms: '反義詞',
        showRelatedWords: '顯示相關詞',
        hideRelatedWords: '隱藏相關詞',
        wordInfo: {
            function: '功能',
            notes: '註釋',
            role: '這個詞在句子中的作用是',
            particles: '助詞',
            structure: '這個詞出現在 ',
            aspect: '這個動詞的體是 ',
            form: '這個詞的形式是 ',
            politeness: '禮貌程度',
            case: '這個詞的格是 ',
            poeticMeaning: '詩意'
        },
        hoverExplanation: '將滑鼠懸停在單詞上檢視解釋。',
        conjugation: {
            tense: '時態',
            formality: '敬語等級',
            steps: '變位步驟',
            person: '人稱',
            number: '數',
            gender: '性別',
            mood: '語氣',
            dictionaryForm: '辭典形',
            takeOff: '去掉 {ending}',
            stem: '詞幹',
            play: '播放步驟',
            pause: '暫停'
        },
        variants: {
            title: '變體',
            whenToUse: '使用場合'
        },
        sentenceNotes: {
            title: '關於句子',
            formality: '正式程度:',
            context: '示例語境:'
        },
        saveButton: {
            save: "儲存句子",
            remove: "從儲存中刪除"
        },
        settingsButton: {
            title: "設定",
            showPronunciations: "顯示發音",
            playSoundEffects: "播放音效"
        },
        grammar: '語法',
        examples: '例句',
        askAI: '問AI',
        askAIHelp: "向AI導師提問關於此句子的問題",
    },
    limitReached: {
        storageTitle: '儲存限制已達到',
        plusFeatureTitle: 'Plus功能',
        imageExtractsTitle: '影象提取限制已達到',
        imageExtractsMessage: '您已用完本月的免費影象提取次數。升級您的賬戶以處理更多影象，或檢視價格選項購買更多。',
        relatedWordsMessage: '檢視相關詞是Plus功能。升級您的賬戶以檢視同義詞、反義詞並擴充詞彙量！',
        storageMessage: '您已達到當前計劃的最大{type}儲存數量。',
        viewPricing: '檢視價格',
        maybeLater: '稍後再說',
        sentenceAnalysesTitle: '每週句子分析次數已達上限',
        sentenceAnalysesMessage: `您已用完本週${FREE_WEEKLY}次免費句子分析。每月$9.99即可獲得無限制分析，或$1購買額外100次分析。`,
        firstFiveUsedTitle: '每週句子分析使用情況',
        firstFiveUsedMessage: '您已使用本週10次免費句子分析中的5次。每月$4即可獲得無限制分析，或$1購買額外100次分析。',
        fifteenRemainingTitle: '每週句子分析更新',
        fifteenRemainingMessage: '您本週還剩15次句子分析。每月$4即可獲得無限制分析，或$1購買額外100次分析。',
        fiveRemainingTitle: '每週句子分析提醒',
        fiveRemainingMessage: '您本週只剩5次句子分析。每月$4即可獲得無限制分析，或$1購買額外100次分析。'
    },
    loginRequired: {
        title: '需要登入',
        messages: {
            'related-words': {
                main: '建立免費賬戶以訪問單詞關係並擴充詞彙量！',
                sub: '加入數千名使用hanbok提升語言技能的學習者。'
            },
            'audio': {
                main: '建立免費賬戶以生成音訊並聽取母語者發音！',
                sub: '加入數千名使用hanbok提升口語和聽力的學習者。'
            },
            'default': {
                main: '建立免費賬戶以開始儲存{type}並跟蹤學習進度！',
                sub: '加入數千名使用hanbok提升語言技能的學習者。'
            },
            'image-extracts': {
                main: '建立免費賬戶以從影象中提取文字！',
                sub: '免費賬戶可獲得20次免費影象提取，幫助您分析來自任何來源的文字。'
            },
        },
        createAccount: '建立賬戶',
        maybeLater: '稍後再說'
    },
    audioPlayer: {
        generateAudio: '生成音訊',
        generating: '生成中...',
        playAudio: '播放音訊',
        speakerImages: {
            female: '女性',
            male: '男性'
        },
        loginRequired: {
            title: '登入以生成音訊樣本並聽取母語者發音。',
            cta: '建立免費賬戶',
        },
        noCredits: {
            title: '您沒有剩餘的音訊生成次數。',
            cta: '獲取更多',
        }
    },
    saves: {
        title: '已儲存專案',
        sentences: '句子',
        words: '單詞',
        loading: '載入中...',
        noSentences: '沒有找到已儲存的句子。',
        noWords: '沒有找到已儲存的單詞。',
        clickBookmark: '點選',
        clickAdd: '點選',
        toSave: '圖示進行儲存。',
        savedOn: '儲存於',
        deleteWord: '刪除單詞',
        prev: '上一頁',
        next: '下一頁',
        pageOf: '第 {current} 頁，共 {total} 頁',
        flashcardsComingSoon: '閃卡功能即將推出！',
        fetchError: '獲取已儲存的{type}失敗。'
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
        title: '支援Hanbok開發！',
        description: '喜歡使用Hanbok嗎？請考慮支援本網站，以便我能繼續開發新功能、改進現有功能並保持網站執行！',
        basicTierTitle: '基礎版 - 每月$4',
        basicTierDesc: '獲得無限制的句子分析、儲存的句子和抽認卡，滿足您所有的學習需求。',
        plusTierTitle: '高階版 - 每月$10',
        plusTierDesc: '解鎖所有功能！無限制的分析、儲存、音訊生成、影象提取、單詞見解和優先支援。',
        callToAction: '您的支援至關重要！',
        viewPricing: '檢視計劃或捐贈',
        maybeLater: '以後再說'
    },
    history: {
        pageTitle: 'Hanbok - 歷史',
        title: '歷史',
        loading: '載入中...',
        noSentences: '未找到句子。',
        generateSentences: '生成一些句子以在此處檢視！',
        createdOn: '建立於',
        prev: '上一頁',
        next: '下一頁',
        pageOf: '第 {current} 頁，共 {total} 頁',
        fetchError: '獲取句子時出錯。'
    },
    tutor: {
        pageTitle: 'Hanbok AI導師',
        chatHistory: '聊天記錄',
        newChat: '+ 新建聊天',
        collapseSidebar: '收起側邊欄',
        showSidebar: '顯示側邊欄',
        loadingConversations: '載入對話中...',
        noConversations: '暫無對話',
        deleteConversation: '刪除對話',
        deleteConfirm: '確定要刪除此對話嗎？',
        deleteFailed: '無法刪除對話',
        linkedTo: '關聯到:',
        sentencePreview: {
            title: '關於句子分析的問題:',
            conversationsUsed: '已用對話',
            limitWarning: '您已達到該句子的對話上限。升級以建立更多對話。',
            limitReached: '您已達到該句子的對話上限（{count}/{maxAllowed}）。請升級套餐或使用現有對話。'
        },
        activeSentence: {
            discussing: '正在討論的句子:',
            viewAnalysis: '檢視完整分析 →'
        },
        messages: {
            aiTutor: 'AI導師',
            writing: '正在輸入',
            aiThinking: 'AI思考中',
            typePlaceholder: '輸入您的訊息...',
            startPlaceholder: '開始新的對話...',
            send: '傳送'
        },
        intro: {
            title: '有問題？- 隨便問！',
            chooseLanguage: '選擇目標語言:',
            description: '我在這裡幫助你學習！可以問我語法規則、單詞含義、發音、文化背景或任何你感興趣的內容。',
            tryAsking: '可以這樣問:'
        },
        errors: {
            createFailed: '無法建立對話',
            sendFailed: '無法傳送訊息'
        },
        limits: {
            monthlyConversations: '每月對話次數',
            freeUserRestriction: '免費使用者只能從句子分析頁面開始對話。升級以從頭開始對話。',
            monthlyLimitReached: '您已達到每月對話上限。',
            freeUserNotice: '免費使用者只能從句子開始對話。',
            monthlyLimitReachedWarning: '已達到每月上限。升級以獲得更多對話次數。',
            messageLimitReached: '您已達到此對話的訊息限制（{limit}）。請開始新對話或升級賬戶。'
        }
    },
    lessons: {
        comingSoon: "敬請期待"
    },
    sidebar: {
        myAccount: "我的賬戶",
        analyzeText: "分析文字",
        savedSentences: "已儲存句子",
        flashcards: "閃卡",
        koreanTyping: "韓語打字",
        learnHangeul: "學習韓文字母",
        tutor: "導師",
        history: "歷史",
        lyrics: "歌詞",
        lessons: "課程",
        feedback: "反饋",
        viewPlans: "檢視套餐",
        navigation: "導航"
    },
    extended_text: {
        open_walkthrough: "檢視教程"
    },
}; 
