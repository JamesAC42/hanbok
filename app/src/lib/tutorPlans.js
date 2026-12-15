// What each plan gets in the Tutor (chat with Horang), for the signed-out
// /tutor page. The real limits are server/lib/tutorLimits.js (TIER_LIMITS);
// test/tutorLanding.test.mjs fails if these drift from them.
export const TUTOR_PLAN_LIMITS = {
    free: { monthlyConversations: 5, maxUserMessages: 5, blankChats: false },
    basic: { monthlyConversations: 50, maxUserMessages: 15, blankChats: true },
    plus: { monthlyConversations: 200, maxUserMessages: 50, blankChats: true },
};
