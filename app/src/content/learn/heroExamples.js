// The three sentences in the try box at the top of each lesson. They come from the
// lesson's own <Example>s, so the first thing a reader sees shows the lesson's point.
// Per lesson: [tab label, the example's sentence without punctuation, the Korean the
// note is about, the note, and optionally a gloss for a word whose own gloss leaves out
// the ending]. components/learn/heroPresets.js looks each sentence up in
// the lesson and fails the build if it isn't there, so change both together.
export const HERO_EXAMPLES = {
    'korean-a-beorida-nota-duda': [
        ['-아/어 버리다', '동생이 제 케이크를 다 먹어 버렸어요', '먹어 버렸어요', 'means it is all gone, and here the speaker is upset about it. Plain 먹었어요 only says it was eaten.'],
        ['-아/어 놓다', '식당 예약해 놨어요', '예약해 놨어요', 'means it is done and stays done. 놨어요 is short for 놓았어요.'],
        ['-아/어 두다', '표는 미리 사 뒀어요', '사 뒀어요', 'means bought ahead of time, ready for later. 뒀어요 is short for 두었어요.'],
    ],
    'korean-a-eo-boda-try': [
        ['Give it a try', '이 김치 한번 먹어 보세요', '먹어 보세요', 'is the friendly way to say "try it." You will hear it at every food stall.'],
        ['Have tried', '저는 막걸리를 마셔 봤어요', '마셔 봤어요', 'is the past of "try drinking," so it means "I have tried it."'],
        ['Have ever', '한국에 가 본 적 있어요', '가 본 적 있어요', 'asks about experience: "have you ever been?"'],
    ],
    'korean-a-eo-gajigo': [
        ['Bring it along', '커피 사 가지고 갈게요', '사 가지고', 'means buy it, and still have it with you when you go.'],
        ['Because', '너무 피곤해 가지고 일찍 잤어요', '피곤해 가지고', 'gives the reason, like 피곤해서. It is for speaking, not for formal writing.'],
        ['Casual', '배고파 갖고 라면 끓여 먹었어', '갖고', 'is the short form of 가지고. Friends use it all the time.'],
    ],
    'korean-ado-deorado-neundedo': [
        ['-아도/어도', '내일 비가 와도 등산은 갈 거예요', '와도', 'is 오다 plus -아도: "even if it comes." The plan does not change.'],
        ['-더라도', '조금 늦더라도 꼭 와', '늦더라도', 'imagines something that may happen: "even if you end up late."'],
        ['-는데도', '약을 먹었는데도 머리가 계속 아파요', '먹었는데도', 'is about something that really happened: "even though I took it."'],
    ],
    'korean-aseo-eoseo-because': [
        ['Because', '배고파서 밥을 먹었어요', '배고파서', 'is 배고프다 plus -아서. The reason comes first, the result after.'],
        ['And then', '시장에 가서 과일을 샀어요', '가서', 'is not a reason here. It means "went there, and then (there)."'],
        ['Sorry / thanks', '늦어서 미안해요', '늦어서', 'has no past ending, even though being late already happened.'],
    ],
    'korean-at-eot-deon-vs-deon': [
        ['-던', '학생 때 매일 가던 분식집이 아직 있어요', '가던', 'looks back at something you did again and again.'],
        ['-았/었던', '전에 한 번 만났던 사람이에요', '만났던', 'looks back at something that happened and finished, here just once.'],
        ['Unfinished', '이거 제가 마시던 커피예요', '마시던', 'means you had started and were not done. Please do not throw it away!'],
    ],
    'korean-aya-hada-have-to': [
        ['Have to', '저는 지금 가야 해요', '가야 해요', 'is 가다 plus -아야 하다: "have to go."'],
        ['Had to', '어제 늦게까지 일해야 했어요', '일해야 했어요', 'puts the past on 하다 at the end. 일해야 does not change.'],
        ["Don't have to", '내일은 학교에 안 가도 돼요', '안 가도 돼요', 'is literally "it is okay even if I don\'t go."'],
    ],
    'korean-causative-verbs-i-hi-ri-gi-u-chu': [
        ['Built in', '아기에게 우유를 먹였어요', '먹이다', 'is 먹다 (eat) with 이 inside it: "make someone eat," so "feed."'],
        ['Wake up', '내일 아침 7시에 깨워 주세요', '깨우다', 'is 깨다 (wake up) with 우: "wake someone up."'],
        ['-게 하다', '오래 기다리게 해서 죄송해요', '기다리게 하다', 'is "make someone wait." -게 하다 works with almost any verb.'],
    ],
    'korean-daga-vs-go-naseo': [
        ['-다가', '영화를 보다가 잠들었어요', '보다가', 'means the second thing cut in while the first was still going on.'],
        ['-고 나서', '식사를 하고 나서 이 약을 드세요', '하고 나서', 'means the first thing is completely finished: "after."', { '하고 나서': 'after doing' }],
        ['-았/었다가', '창문을 열었다가 추워서 다시 닫았어요', '열었다가', 'means you did it, and then undid it.'],
    ],
    'korean-deorago-deon-retrospective': [
        ['-더라고요', '그 식당 가 봤는데 정말 맛있더라고요', '맛있더라고요', 'reports what you found out for yourself: "it turned out to be good."'],
        ['-던', '이건 제가 어릴 때 자주 가던 공원이에요', '가던', 'describes a place you used to go to.'],
        ['-았/었던', '작년에 갔던 식당 기억나요', '갔던', 'points back to one finished visit.'],
    ],
    'korean-e-vs-eseo': [
        ['에: going to', '학교에 가요', '에', 'marks where you are headed. With 가다 and 오다, use 에 for the destination.'],
        ['에서: doing at', '카페에서 커피를 마셔요', '에서', 'marks where something happens. You drink the coffee there, so 에 would be wrong.'],
        ['에: being at', '고양이가 소파 위에 있어요', '에', 'goes with 있다 and 없다, because the cat is just there, not doing something.'],
    ],
    'korean-eul-su-itda-can': [
        ['Can', '저는 한글을 읽을 수 있어요', '읽을 수 있어요', 'is literally "there is a way to read." That is how Korean says "can."'],
        ["Can't", '오늘은 바빠서 만날 수 없어요', '만날 수 없어요', 'swaps 있어요 for 없어요: "there is no way to meet."'],
        ['Know how to', '저는 운전할 줄 알아요', '운전할 줄 알아요', 'is about a skill you learned: "know how to drive."'],
    ],
    'korean-eunikka-because': [
        ['So, do this', '비가 오니까 우산을 가져가세요', '오니까', 'can lead into advice or a request. -아서 can\'t do that.'],
        ["So, let's", '시간이 없으니까 택시를 탈까요', '없으니까', 'is 없다 plus -으니까. The 으 is there because the stem ends in a consonant.'],
        ['When I did', '집에 가니까 아무도 없었어요', '가니까', 'does not mean "because" here. It is "when I got there, I found..."'],
    ],
    'korean-euryeogo-in-order-to': [
        ['In order to', '한국 드라마를 보려고 한국어를 배워요', '보려고', 'gives the goal: "in order to watch."'],
        ['Planning to', '이번 주말에 집에서 쉬려고 해요', '쉬려고 해요', 'adds 하다 to say "I am planning to."'],
        ['Go to do', '빵 사러 빵집에 가요', '사러', 'is used with 가다 and 오다: go somewhere to do something.'],
    ],
    'korean-future-tense-eul-geoyeyo': [
        ['Plan', '저는 주말에 부산에 갈 거예요', '갈 거예요', 'is 가다 plus -ㄹ 거예요: "going to go."'],
        ['Guess', '내일 비가 올 거예요', '올 거예요', 'is a guess here, because you can\'t plan the rain: "it will probably rain."'],
        ['Promise', '제가 전화할게요', '전화할게요', 'is an offer or promise to the listener: "I\'ll call you."'],
    ],
    'korean-ge-doeda-end-up': [
        ['Ended up', '회사 일 때문에 부산으로 이사하게 됐어요', '이사하게 됐어요', 'says it was decided by the situation, not only by you.'],
        ['Came to', '한국 드라마를 보다가 한국어를 좋아하게 됐어요', '좋아하게 됐어요', 'shows a change over time: "came to like."'],
        ['Decided to', '올해는 고향에 안 가기로 했어요', '안 가기로 했어요', 'is the opposite idea: your own decision.'],
    ],
    'korean-go-and-then': [
        ['And', '이 식당은 싸고 맛있어요', '싸고', 'is 싸다 plus -고. It joins two facts: "cheap and tasty."'],
        ['And then', '밥을 먹고 이를 닦아요', '먹고', 'puts actions in order: eat first, then brush.'],
        ['With nouns', '저는 학생이고 언니는 회사원이에요', '학생이고', 'is a noun plus 이고: "is a student, and..."'],
    ],
    'korean-go-itda-ing': [
        ['Right now', '저는 밥을 먹고 있어요', '먹고 있어요', 'is 먹다 plus -고 있다: "am eating."'],
        ['These days', '요즘 한국어를 배우고 있어요', '배우고 있어요', 'also works for something you keep doing these days, not only this minute.'],
        ['Was doing', '아까 전화했을 때 샤워하고 있었어요', '샤워하고 있었어요', 'puts the past on 있다: "was taking a shower."'],
    ],
    'korean-go-sipda-want-to': [
        ['Want to', '저는 한국에 가고 싶어요', '가고 싶어요', 'is 가다 plus -고 싶다: "want to go."'],
        ["Don't want to", '오늘은 일하고 싶지 않아요', '일하고 싶지 않아요', 'turns 싶다 into 싶지 않다: "don\'t want to."'],
        ['I miss you', '보고 싶어', '보고 싶어', 'is literally "I want to see you." It is how Koreans say "I miss you."'],
    ],
    'korean-guessing-geot-gatda-na-boda': [
        ['-것 같다', '밖에 비가 오는 것 같아요', '오는 것 같아요', 'is a soft "I think." It is the safest way to guess in Korean.'],
        ['-나 보다', '밤에 비가 왔나 봐요', '왔나 봐요', 'is a guess from a clue, like a wet street: "it must have rained."'],
        ['-겠다', '와 맛있겠다', '맛있겠다', 'is a guess on the spot, before you taste it: "that looks delicious!"'],
    ],
    'korean-hago-wa-gwa-and': [
        ['하고', '빵하고 우유를 샀어요', '하고', 'joins two nouns, and it never changes shape.'],
        ['와/과', '커피와 케이크를 주문했어요', '와', 'follows a vowel. After a consonant it is 과. This pair is more common in writing.'],
        ['랑', '떡볶이랑 김밥 주세요', '랑', 'is the casual one you hear most between friends. After a consonant it is 이랑.'],
    ],
    'korean-honorific-eusi': [
        ['-(으)시-', '어머니가 시장에 가셨어요', '가셨어요', 'is 가다 with 시 added for respect, in the past tense.', { 가셨어요: 'went (respectful)' }],
        ['Special verbs', '할머니께서 주무세요', '주무시다', 'replaces 자다 (to sleep) for people you look up to.'],
        ['Please', '여기 앉으세요', '앉으세요', 'uses the same -(으)시- to ask politely: "please sit."'],
    ],
    'korean-janhayo-vs-geodeunyo': [
        ['-잖아요', '제가 매운 거 못 먹잖아요', '먹잖아요', 'says you both already know this: "you know I can\'t."'],
        ['-거든요', '제 동생이 다음 달에 결혼하거든요', '결혼하거든요', 'gives news the listener did not have: "you see..."'],
        ['I told you', '어제 말했잖아요', '말했잖아요', 'can sound annoyed: "I told you!" Watch your tone.'],
    ],
    'korean-jiman-but': [
        ['-지만', '한국어는 어렵지만 재미있어요', '어렵지만', 'is 어렵다 plus -지만. Unlike many endings, it never changes the stem.'],
        ['Past', '열심히 공부했지만 시험이 어려웠어요', '공부했지만', 'puts the past before -지만: "studied, but."'],
        ['Excuse me', '죄송하지만 사진 좀 찍어 주세요', '죄송하지만', 'is "I\'m sorry, but." It makes a request to a stranger polite.'],
    ],
    'korean-myeon-if': [
        ['If', '비가 오면 집에 있을 거예요', '오면', 'is 오다 plus -면: "if it comes."'],
        ['I hope', '주말에 날씨가 좋았으면 좋겠어요', '좋았으면 좋겠어요', 'looks like the past but is a wish: "I hope it\'s nice."'],
        ['Not allowed', '여기서 사진을 찍으면 안 돼요', '찍으면 안 돼요', 'is literally "if you take one, it\'s not okay."'],
    ],
    'korean-negation-an-vs-mot': [
        ['안', '저는 오늘 학교에 안 가요', '안 가요', 'means you are not going, by choice. Tap 못 to see the same sentence as "can\'t."'],
        ['못', '저는 오늘 학교에 못 가요', '못 가요', 'means something stops you, like being sick or busy. Only one word changed.'],
        ['-지 않아요', '저는 고기를 먹지 않아요', '먹지 않아요', 'is the long form of 안 먹어요. It means the same and sounds a bit more careful.'],
    ],
    'korean-neunde': [
        ['Background', '비가 오는데 우산 있어요', '오는데', 'sets the scene before the real question: "it\'s raining, so..."'],
        ['But', '이 옷은 예쁜데 너무 비싸요', '예쁜데', 'is a soft "but." Describing words take -ㄴ데 or -은데.'],
        ['Trailing off', '내일은 좀 바쁜데요', '바쁜데요', 'leaves the "so I can\'t" unsaid. It is a polite way to say no.'],
    ],
    'korean-neurago-vs-neun-barame': [
        ['-느라고', '어젯밤에 시험 공부하느라고 잠을 못 잤어요', '공부하느라고', 'means you were busy doing one thing, so another didn\'t happen.'],
        ['-는 바람에', '알람이 안 울리는 바람에 지각했어요', '안 울리는 바람에', 'blames something you couldn\'t control for a bad result.'],
        ['Thank you', '저녁 준비하시느라 고생 많으셨어요', '준비하시느라 고생 많으셨어요', 'thanks someone for the effort they put in.'],
    ],
    'korean-neyo-vs-jiyo': [
        ['-네요', '와 정말 맛있네요', '맛있네요', 'shows you just noticed it: "oh, this is good!"'],
        ['-죠', '오늘 진짜 춥죠', '춥죠', 'expects a yes: "cold, isn\'t it?" 죠 is short for 지요.'],
        ["Let's", '우리 같이 가죠', '가죠', 'is a gentle suggestion here: "let\'s go."'],
    ],
    'korean-noun-modifiers': [
        ['Doing', '커피를 마시는 사람이 제 친구예요', '마시는', 'goes in front of the noun: "the drinking-coffee person." Korean has no "who" here.'],
        ['Did', '어제 본 영화가 정말 재미있었어요', '본', 'is 보다 plus -ㄴ: the movie I saw.'],
        ['Will do', '내일 할 일이 많아요', '할', 'is 하다 plus -ㄹ: things still to do.'],
    ],
    'korean-numbers-native-vs-sino': [
        ['하나, 둘, 셋', '사과 세 개 주세요', '세 개', 'uses the native number for counting things. 셋 becomes 세 before a counter.'],
        ['일, 이, 삼', '만 오천 원이에요', '만 오천', 'uses the Sino-Korean numbers, which prices always do.'],
        ['Both', '지금 세 시 삼십 분이에요', '세 시 삼십 분', 'mixes the two: native for the hour, Sino-Korean for the minutes.'],
    ],
    'korean-particles-eun-neun-vs-i-ga': [
        ['는: topic', '저는 학생이에요', '는', 'sets what you are talking about: "as for me."'],
        ['가: who did it', '민수가 왔어요', '가', 'answers "who came?" It points at Minsu, so 는 would sound off.'],
        ['Both', '저는 동생이 있어요', '는 + 이', 'can share a sentence: 저는 is who we talk about, 동생이 is what there is.'],
    ],
    'korean-passive-verbs-i-hi-ri-gi': [
        ['Got bitten', '모기한테 물렸어요', '물리다', 'is 물다 (bite) with 리 inside: "get bitten."'],
        ['Can be seen', '여기서 바다가 보여요', '보이다', 'is 보다 (see) with 이. The sea "is seen," so it takes 가, not 를.'],
        ['-아/어지다', '한글은 15세기에 만들어졌어요', '만들어지다', 'makes a passive from 만들다 (make): "be made."'],
    ],
    'korean-past-tense': [
        ['-었어요', '저는 아침에 빵을 먹었어요', '먹었어요', 'is 먹다 plus -었어요: "ate."', { 먹었어요: 'ate (polite)' }],
        ['-았어요', '주말에 부산에 갔어요', '갔어요', 'is 가 + 았어요 squeezed into one: 갔어요.'],
        ['했어요', '어제 도서관에서 공부했어요', '공부했어요', 'is the past of every 하다 verb: 하 always becomes 했.', { 공부했어요: 'studied (polite)' }],
    ],
    'korean-present-tense-a-yo-eo-yo': [
        ['-아요', '저는 서울에 살아요', '살아요', 'takes -아요 because the last vowel of the stem is ㅏ.'],
        ['-어요', '동생이 빵을 먹어요', '먹어요', 'takes -어요 because the vowel is not ㅏ or ㅗ.'],
        ['해요', '저는 한국어를 공부해요', '공부해요', 'is 공부하다. Every 하다 verb becomes 해요.'],
    ],
    'korean-question-words': [
        ['뭐', '이름이 뭐예요', '뭐', 'is "what." The question word stays where the answer would go.'],
        ['어디', '화장실이 어디예요', '어디', 'is "where." This one is worth learning before any trip.'],
        ['왜', '왜 늦었어요', '왜', 'is "why." It goes right before the verb here.'],
    ],
    'korean-reported-speech-dago-hada': [
        ['He said', '민수가 내일 부산에 간다고 했어요', '간다고 했어요', 'passes on what Minsu said: -ㄴ다고 하다.'],
        ['She suggested', '친구가 주말에 같이 영화 보자고 했어요', '보자고 했어요', 'passes on a "let\'s": 보자 plus -고 하다.'],
        ['They say', '내일 비가 온대요', '온대요', 'is short for 온다고 해요. You will hear the short one far more.'],
    ],
    'korean-sentence-structure': [
        ['Verb goes last', '저는 커피를 마셔요', '마셔요', 'comes last: "I coffee drink." 를 marks what you drink.'],
        ['Skip the "I"', '김밥 먹어요', '김밥 먹어요', 'has no "I." When it is clear who you mean, Korean leaves it out.'],
        ['Going places', '학교에 가요', '에', 'sits after the place, where English puts "to" before it.'],
    ],
    'korean-speech-levels': [
        ['Polite', '저는 김치를 좋아해요', '좋아해요', 'ends in 요, which is safe with almost anyone. 저 is the humble "I."'],
        ['Casual', '나 배고파', '배고파', 'drops the 요, and 저 turns into 나. Only for friends and family.'],
        ['Formal', '처음 뵙겠습니다', '뵙겠습니다', 'ends in -습니다, the formal style you use when first meeting someone.'],
    ],
    'korean-this-that-i-geu-jeo': [
        ['이: near me', '이 책은 재미있어요', '이', 'is for something close to you, the speaker.'],
        ['그: near you', '그 가방이 예뻐요', '그', 'is for something close to the listener, or something you both know about.'],
        ['저: over there', '저 사람은 누구예요', '저', 'is for something far from both of you.'],
    ],
    'korean-words-from-kdramas': [
        ['오빠', '오빠 진짜 보고 싶었어', '오빠', 'is what a woman calls an older brother, an older male friend or a boyfriend.'],
        ['잠깐만', '잠깐만 어디에 가', '잠깐만', 'is "wait a second," and in dramas it often comes with a grabbed wrist.'],
        ['아이고', '아이고 배고파 죽겠다', '배고파 죽겠다', 'is literally "I\'m dying of hunger." 죽겠다 makes any feeling bigger.'],
    ],
};
