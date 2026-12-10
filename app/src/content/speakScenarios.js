// Public fields for the Speak scene picker. This is publicScenario() from
// server/speak/scenarios.js for Korean, the language the first HTML assumes.
// app/test/tutorSpeakSitemap.test.mjs checks it stays in sync with that file.

export const SPEAK_SCENARIOS = [
    {
        "id": "cafe",
        "character": "horang",
        "title": "Order at a café",
        "blurb": "Grab an iced americano from Horang, the barista.",
        "level": "beginner",
        "background": "cafe",
        "goals": [
            "Order a drink",
            "Ask for it to go",
            "Ask how much it costs"
        ],
        "phrases": [
            "아이스 아메리카노 하나 주세요",
            "포장해 주세요",
            "얼마예요?"
        ]
    },
    {
        "id": "store",
        "character": "horang",
        "title": "Convenience store run",
        "blurb": "Find ramyeon, get a bag and pay at the counter.",
        "level": "beginner",
        "background": "store",
        "goals": [
            "Ask where something is",
            "Ask for a bag",
            "Pay by card"
        ],
        "phrases": [
            "라면 어디 있어요?",
            "봉투 주세요",
            "카드로 할게요"
        ]
    },
    {
        "id": "taxi",
        "character": "horang",
        "title": "Take a taxi",
        "blurb": "Tell the driver where to go without getting lost.",
        "level": "beginner",
        "background": "taxi",
        "goals": [
            "Say where you want to go",
            "Ask how long it takes",
            "Ask to stop here"
        ],
        "phrases": [
            "명동역으로 가 주세요",
            "얼마나 걸려요?",
            "여기서 세워 주세요"
        ]
    },
    {
        "id": "friend",
        "character": "sora",
        "title": "Make a new friend",
        "blurb": "Sora just moved to Seoul. Meet her by the Han river and make plans.",
        "level": "beginner",
        "background": "park",
        "goals": [
            "Introduce yourself",
            "Ask what they like to do",
            "Make plans to meet again"
        ],
        "phrases": [
            "저는 ___예요",
            "뭐 좋아해요?",
            "다음에 같이 ___ 할래요?"
        ]
    },
    {
        "id": "pocha",
        "character": "horang",
        "title": "Dinner at a street tent",
        "blurb": "Ask for a recommendation, handle the spice, get the bill.",
        "level": "intermediate",
        "background": "pocha",
        "goals": [
            "Ask what is good here",
            "Say how spicy you can handle",
            "Ask for the bill"
        ],
        "phrases": [
            "뭐가 맛있어요?",
            "덜 맵게 해 주세요",
            "계산해 주세요"
        ]
    },
    {
        "id": "kdrama",
        "character": "horang",
        "title": "K-drama rooftop confession",
        "blurb": "Horang overacts a K-drama scene. Can you keep up?",
        "level": "intermediate",
        "background": "rooftop",
        "goals": [
            "Tell them how you feel",
            "React to the plot twist",
            "Deliver a dramatic last line"
        ],
        "phrases": [
            "할 말이 있어요",
            "말도 안 돼!",
            "가지 마세요!"
        ]
    },
    {
        "id": "free",
        "character": "horang",
        "title": "Ask Horang anything",
        "blurb": "Free conversation. Ask questions and practice your saved words.",
        "level": "any",
        "background": "study",
        "goals": [
            "Use three of your saved words",
            "Ask Horang a question about the language"
        ],
        "phrases": [
            "이거 무슨 뜻이에요?",
            "다시 한번 말해 주세요",
            "천천히 말해 주세요"
        ]
    },
    {
        "id": "concert",
        "character": "sora",
        "title": "Concert merch line",
        "blurb": "Sora's first ever concert. Queue for merch and fangirl in Korean.",
        "level": "beginner",
        "background": "concert",
        "goals": [
            "Say who your favorite member is",
            "Ask what Sora is buying",
            "Cheer together in Korean"
        ],
        "phrases": [
            "제 최애는 ___예요",
            "뭐 살 거예요?",
            "화이팅!"
        ]
    },
    {
        "id": "shop",
        "character": "sora",
        "title": "Shopping in Hongdae",
        "blurb": "Sora's new part-time job. Find your size and haggle a little.",
        "level": "intermediate",
        "background": "shop",
        "goals": [
            "Ask to try something on",
            "Ask for a different size",
            "Ask for a discount"
        ],
        "phrases": [
            "입어 봐도 돼요?",
            "더 큰 사이즈 있어요?",
            "좀 깎아 주세요"
        ]
    },
    {
        "id": "palace",
        "character": "sora",
        "title": "Hanbok day at the palace",
        "blurb": "Sora shows you the palace. Rent a hanbok and ask a stranger for a photo.",
        "level": "beginner",
        "background": "palace",
        "goals": [
            "Compliment Sora's hanbok",
            "Ask someone to take a photo",
            "Say thank you politely"
        ],
        "phrases": [
            "한복 진짜 예뻐요!",
            "사진 좀 찍어 주세요",
            "감사합니다"
        ]
    },
    {
        "id": "sorafree",
        "character": "sora",
        "title": "Hang out with Sora",
        "blurb": "Chat about anything: her village, Seoul surprises, food, dramas.",
        "level": "any",
        "background": "park",
        "goals": [
            "Tell Sora about your week",
            "Ask Sora a question"
        ],
        "phrases": [
            "요즘 뭐 봐요?",
            "저도요!",
            "진짜요?"
        ]
    }
];
