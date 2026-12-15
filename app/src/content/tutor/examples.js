// Saved Horang conversations for the signed-out /tutor page (ExampleChats).
// Each one is a real reply from the Tutor prompt (server/llm/prompt_tutor.js),
// made with /mnt/project-files/tutor-page/tools (gen.js + build-examples.py).
// `model` records which model wrote it.

export const TUTOR_EXAMPLES = [
    {
        "id": "ko-neo",
        "lang": "ko",
        "language": "Korean",
        "label": "Is it rude to call someone older 너?",
        "model": "gpt-6.2-sol (low)",
        "turns": [
            {
                "q": "Is it rude to call someone older than me 너?",
                "a": "Yes, **너** (“you”) can sound rude when you use it with someone older than you, especially if you don’t know them well. It’s informal and usually used with close friends of the same age or with someone younger you’re on casual terms with.\n\nEven if an older friend says you can use **반말** (casual speech), that doesn’t automatically mean **너** is okay. You can speak casually while still addressing them as **언니**, **오빠**, **형**, or **누나**, if that fits your relationship.\n\n## What to say instead\n\n**When it’s clear who you’re talking to, just leave out “you.”** This is natural in Korean and a good default if you’re unsure how to address someone.\n\n<example>\n어디 가세요?\n</example>\n*Where are you going?*\n\n**Use a title when it fits the relationship.** For example, you can address a teacher as **선생님**.\n\n<example>\n선생님, 지금 시간 괜찮으세요?\n</example>\n*Do you have a moment, teacher?*\n\nOne common trap: **당신** isn’t a polite all-purpose replacement for **너**. When in doubt, leave the pronoun out."
            },
            {
                "q": "Ok so what do I call a coworker who is two years older than me?",
                "a": "At work, **your coworker’s title and your office’s norms matter more than the two-year age gap**. Avoid **너** unless you’re close and already know they’re comfortable with it.\n\n- **If they have a title people use**, use **title + 님**, such as **팀장님** for a team lead.\n- **If your office uses names with 님**, follow that pattern, such as **지민님**. Some offices use **name + 씨** among peers, but don’t assume it’s the default—listen to how other coworkers address them.\n- **If you’re unsure**, you can skip the name or title altogether and use polite speech.\n\n<example>\n혹시 지금 잠깐 괜찮으세요?\n</example>\n*Do you have a quick moment?*\n\nYou don’t need to call them **언니**, **오빠**, **형**, or **누나** just because they’re older. Those terms are more about personal closeness than workplace etiquette."
            }
        ]
    },
    {
        "id": "ja-wa-ga",
        "lang": "ja",
        "language": "Japanese",
        "label": "What is the difference between は and が?",
        "model": "gpt-6.2-sol (low)",
        "turns": [
            {
                "q": "What is the difference between は and が?",
                "a": "# は vs. が: Topic vs. subject\n\n**は** (pronounced *wa* as a particle) marks the **topic**: what you’re talking about.  \n**が** (pronounced *ga*) marks the **subject**: who or what does something or is being described.\n\nThe tricky part is that the **same noun** can take either particle. The choice depends on what you want to communicate.\n\n## は: “Here’s what I’m talking about”\n\nIf you’re already talking about Tanaka and want to say what he does, use **は**:\n\n<example>田中さんは先生です。</example>\n\n*Tanaka is a teacher.*\n\nThink: “As for Tanaka, he’s a teacher.” **田中さん** is the topic, and **先生です** is what you’re telling us about him.\n\n## が: “Here’s who or what”\n\nIf someone asks *who* the teacher is, use **が** to identify Tanaka:\n\n<example>誰が先生ですか。</example>\n\n*Who is the teacher?*\n\n<example>田中さんが先生です。</example>\n\n*Tanaka is the teacher.* (It’s Tanaka.)\n\n**が** is also common when you report something you’ve just noticed. It doesn’t always mean “this one, not the others.”\n\n<example>雨が降っています。</example>\n\n*It’s raining.*\n\n## は can also show contrast\n\n<example>コーヒーは飲みますが、紅茶は飲みません。</example>\n\n*I drink coffee, but I don’t drink black tea.*\n\nHere, **は** contrasts coffee with black tea. Neither drink is the subject—the person doing the drinking is “I,” which is left unstated. The **が** attached to **飲みます** is a different use of **が**: it means “but.”\n\n**Quick check:** If you’re saying something **about** Tanaka, try **は**. If you’re answering **“Who?”** with “Tanaka,” try **が**."
            },
            {
                "q": "Then why is it 猫が好きです and not 猫は好きです?",
                "a": "**Both are correct.** The difference is whether you’re naming **what you like** or making **cats the topic**.\n\n## 猫が好きです: “I like cats.”\n\n**好き** (*suki*) isn’t a verb like “like” in English; it’s an adjective. In the basic pattern **X が好きです**, **が** marks the thing you like, not the person who likes it. That person is often left unstated when it’s clear from context.\n\n<example>私は猫が好きです。</example>\n\n*I like cats.*\n\nHere, **私は** sets the topic (“as for me”), and **猫が** tells us what I like. If someone asks what animals you like, **猫が好きです** is a natural answer.\n\n## 猫は好きです: “As for cats, I like them.”\n\nUse **は** when cats are already the topic or when you’re contrasting them with something else. For example, if someone asks whether you like cats, **猫は好きです** can be a natural reply. It may also hint at a contrast, which you can make explicit:\n\n<example>猫は好きですが、犬は苦手です。</example>\n\n*I like cats, but I’m not comfortable around dogs.*\n\n**Quick rule of thumb:** Use **が** to answer “What do you like?” Use **は** when the question is more like “What about cats?”"
            }
        ]
    },
    {
        "id": "zh-le",
        "lang": "zh",
        "language": "Chinese",
        "label": "When do I use 了?",
        "model": "gpt-6.2-sol (low)",
        "turns": [
            {
                "q": "When do I use 了?",
                "a": "# When do I use 了?\n\n**了 (*le*) doesn’t mean “past tense.”** Its two main jobs are to show that an event happened or to signal that a situation has changed.\n\n## 1. After a verb: an event happened\n\nUse **verb + 了** when you’re presenting an action as an event that took place.\n\n<example>我买了一本书。</example>\n\n*I bought a book.*\n\nThe **了** goes right after **买** (“buy”), before the object. This use isn’t limited to the past: it can also mark an action that will be complete before another action.\n\n<example>我吃了饭就去找你。</example>\n\n*I’ll come find you after I eat.*\n\nTo say an action **didn’t happen**, usually use **没 + verb** and leave out this **了**:\n\n<example>我没买书。</example>\n\n*I didn’t buy a book.*\n\n## 2. At the end of a sentence: something is different now\n\nUse **sentence + 了** to signal a change or a new situation that matters now.\n\n<example>我饿了。</example>\n\n*I’m hungry now.*\n\nHere, **饿** means “hungry.” The **了** signals that you’ve become hungry, not that you *were* hungry.\n\n<example>下雨了。</example>\n\n*It’s started raining.*\n\n## A quick way to choose\n\n- **“Did the action happen?”** Think **verb + 了**.\n- **“What’s different now?”** Think **sentence-final 了**.\n\nSometimes the two uses overlap, especially when the verb is at the end. Focus on what the speaker is trying to tell you, not just where **了** appears."
            },
            {
                "q": "Is 我昨天吃了饭 correct?",
                "a": "Yes, it’s grammatically correct.\n\n<example>我昨天吃了饭。</example>\n\n*I ate yesterday.*\n\n**昨天** (“yesterday”) tells you **when** it happened. **了** goes right after **吃** and presents the meal as an event that happened. It isn’t a past-tense ending.\n\nOn its own, “I ate yesterday” can sound a little obvious unless there’s a reason to mention it. Adding a detail gives the sentence a clearer purpose:\n\n<example>我昨天跟朋友一起吃了饭。</example>\n\n*I had a meal with a friend yesterday.*"
            }
        ]
    },
    {
        "id": "ko-check",
        "lang": "ko",
        "language": "Korean",
        "label": "Can you check my sentence?",
        "model": "gpt-6.2-sol (low)",
        "turns": [
            {
                "q": "Can you check my sentence? 저는 어제 친구를 만났어요 그리고 같이 영화 봤어요.",
                "a": "Your sentence is clear! A natural way to write it is:\n\n<example>저는 어제 친구를 만났어요. 그리고 같이 영화를 봤어요.</example>\n*I met a friend yesterday. Then we watched a movie together.*\n\n- Put a period after **만났어요** because **그리고** starts a new sentence here.\n- **영화를 봤어요** includes the object particle **를**. Your **영화 봤어요** is also natural in casual conversation, where particles are often dropped.\n\nYou can also connect the two actions in one sentence with **-고**:\n\n<example>저는 어제 친구를 만나고 같이 영화를 봤어요.</example>\n*I met a friend yesterday and watched a movie with them.*\n\nNotice that **만나고** doesn’t need its own past-tense ending: **봤어요** shows that both actions happened in the past."
            }
        ]
    }
];
