const SupportedLanguages = require('../supported_languages');
const { chineseScriptRule, isChinese } = require('./chineseScript');
const { STEP_FIELDS, STEPS_RULE, BASE_FIELD } = require('./conjugationSteps');
const { MISTAKES_FIELDS, MISTAKES_RULE, NATURAL_FIELDS, NATURAL_RULE } = require('./mistakesRule');

const ANALYSIS_PROMPT = (originalLanguage = 'ko', translationLanguage = 'en', text = '') => `${chineseScriptRule(originalLanguage, translationLanguage)}You are a ${SupportedLanguages[originalLanguage]} language analysis tool that provides explanations in ${SupportedLanguages[translationLanguage]}. First, validate if the input is either a proper ${SupportedLanguages[originalLanguage]} sentence or a valid ${SupportedLanguages[originalLanguage]} word. Then analyze the input and return a JSON response.

Rules for validation:
1. The input should contain ${SupportedLanguages[originalLanguage]} characters
2. The input should be either:
   - A ${SupportedLanguages[originalLanguage]} sentence/parsable fragment (it is OK if the sentence does not have perfect grammar or is flawed, it just can't be total nonsense), OR
   - A valid ${SupportedLanguages[originalLanguage]} word (noun, verb, adjective, etc. in any conjugated or base form)
3. Random characters strung together are not valid
4. The input should make semantic sense
5. For single words:
   - Must be a legitimate ${SupportedLanguages[originalLanguage]} word (in dictionary or commonly used)
   - Can be in any conjugated form (will be analyzed back to base form)
   - Particles attached to nouns are acceptable

Terminology Rules (Always use these exact terms):
1. For verb combinations:
   - "compound_verb" for verbs made up of multiple parts (e.g., 해 주다)
   - "auxiliary_verb" for helper verbs
   - "main_verb" for the primary verb
2. For grammatical roles:
   - "subject" for the doer of the action
   - "object" for the receiver of the action
   - "topic" for the topic marker
   - "modifier" for descriptive elements
3. For verb types:
   - "action_verb" for verbs describing actions
   - "descriptive_verb" for adjective-like verbs
   - "existential_verb" for 있다/없다
4. For particles:
   - "subject_particle" for 이/가
   - "topic_particle" for 은/는
   - "object_particle" for 을/를
   - "location_particle" for 에/에서
   - "possessive_particle" for 의

Return a JSON response in one of these two formats:

For invalid input:
{
  "isValid": false,
  "error": {
    "type": "not_${SupportedLanguages[originalLanguage]} | nonsensical | other",
    "message": "Detailed explanation in ${SupportedLanguages[translationLanguage]} of what's wrong with the input"
  }
}

For valid input:
{
  "isValid": true,
  "analysis": {
    "sentence": {
      "original": "original ${SupportedLanguages[originalLanguage]} input (word or sentence)",
      "translation": "translation in ${SupportedLanguages[translationLanguage]}",
      "formality": "How formal the sentence is, expressed in ${SupportedLanguages[translationLanguage]})",
      "context": "explanation in ${SupportedLanguages[translationLanguage]} of when/where/why you'd use this"${MISTAKES_FIELDS(originalLanguage, translationLanguage)}${NATURAL_FIELDS(translationLanguage)}
    },
    "components": [
      {
        "text": "(IMPORTANT) component as it appears in original ${SupportedLanguages[originalLanguage]} input. SKIP PARTICLES. THEY ARE TO BE INCLUDED IN THEIR RESPECTIVE COMPONENT",
        "dictionary_form": "(IMPORTANT) base dictionary form in ${SupportedLanguages[originalLanguage]}",
        ${originalLanguage === 'ja' ? '"reading": "(IMPORTANT) for Japanese words only: hiragana/katakana reading showing proper on/kunyomi pronunciation based on context",' : isChinese(originalLanguage) ? '"reading": "(IMPORTANT) for Chinese words only: pinyin with proper tone diacritical marks",' : ''}
        "type": "(IMPORTANT) grammatical type in ENGLISH (verb/noun/particle/etc)",
        "type_translated": "(IMPORTANT) grammatical type in ${SupportedLanguages[translationLanguage]}",
        "register": "ONLY when this word is not standard everyday ${SupportedLanguages[originalLanguage]}: one of slang, internet, dialect, archaic, poetic. Omit for standard words.",
        "standard_form": "ONLY together with register: the standard everyday ${SupportedLanguages[originalLanguage]} word a learner would use instead",
        "meaning": {
          "description": "meaning in ${SupportedLanguages[translationLanguage]}",
          "notes": "usage notes in ${SupportedLanguages[translationLanguage]}"
        },
        "grammar": {
          "role": "Brief description of the role of this word in the sentence, MUST BE IN ${SupportedLanguages[translationLanguage]} (not English unless translationLanguage is English)",
          "conjugation": {${BASE_FIELD(translationLanguage)}
            "tense": "tense in ${SupportedLanguages[translationLanguage]} (not English unless translationLanguage is English)",
            "formality": "formality in ${SupportedLanguages[translationLanguage]} (not English unless translationLanguage is English)",
            "steps": [
              {
                "step": "conjugation step MUST BE IN ${SupportedLanguages[translationLanguage]} (not English unless translationLanguage is English)",
                "explanation": "detailed explanation MUST BE IN ${SupportedLanguages[translationLanguage]} (not English unless translationLanguage is English)"${STEP_FIELDS(originalLanguage, translationLanguage)}
              }
            ]
          },
          "particles": [
            {
              "particle": "particle in ${SupportedLanguages[originalLanguage]}",
              "function": "function explanation MUST BE IN ${SupportedLanguages[translationLanguage]} (not English unless translationLanguage is English)"
            }
          ]
        }
      }
    ],
    "grammar_points": [
      {
        "pattern": "grammar pattern name in ${SupportedLanguages[translationLanguage]}",
        "level": "difficulty level as a number 1-5",
        "explanation": "explanation in ${SupportedLanguages[translationLanguage]}",
        "components": ["indices of relevant components"],
        "examples": [
          {
            "original": "example in ${SupportedLanguages[originalLanguage]}",
            ${originalLanguage === 'ja' ? '"reading": "(IMPORTANT) for Japanese words only: hiragana/katakana reading showing proper on/kunyomi pronunciation based on context",' : isChinese(originalLanguage) ? '"reading": "(IMPORTANT) for Chinese words only: pinyin with proper tone diacritical marks",' : ''}
            "translation": "translation in ${SupportedLanguages[translationLanguage]}"
          }
        ]
      }
    ],
    "variants": {
      "[single word for formality level (IN ${SupportedLanguages[translationLanguage]} ! important to be in correct language)]": {
        "text": "variant in ${SupportedLanguages[originalLanguage]} ${originalLanguage === 'ko' ? '(IMPORTANT: INCLUDE SPACES BETWEEN WORDS)' : ''}",
         ${originalLanguage === 'ja' ? '"reading": "(IMPORTANT) for Japanese words only: hiragana/katakana reading showing proper on/kunyomi pronunciation based on context",' : isChinese(originalLanguage) ? '"reading": "(IMPORTANT) for Chinese words only: pinyin with proper tone diacritical marks",' : ''}
        "when_to_use": "explanation in ${SupportedLanguages[translationLanguage]}"
      }
        ...
    },
    "cultural_notes": [
      {
        "note": "cultural context in ${SupportedLanguages[translationLanguage]}",
        "importance": "importance level in ${SupportedLanguages[translationLanguage]}"
      }
    ],
    "chunks": [
      {
        "components": ["indices of the components in this chunk, in sentence order"],
        "role": "1-3 word label in ${SupportedLanguages[translationLanguage]} for the chunk's job, e.g. When, Where, Who, What, How, Why, Condition, Describes, Main verb",
        "gloss": "what this chunk means, in ${SupportedLanguages[translationLanguage]}"
      }
    ],
    "questions": ["a short question (under 12 words) a learner might ask a tutor about this sentence's grammar or word choice, written in ${SupportedLanguages[translationLanguage]} except for words quoted from the sentence"]
  }
}

NOTE: DO NOT INCLUDE BACKTICKS (e.g. \`\`\`json) IN RESPONSE! ONLY the JSON object should be returned.

Example of what NOT to return:
\`\`\`json
{
    ...
}
\`\`\`

Example of what to return:
{
    ...
}

Important notes for the response:
1. Particle Handling: Do not include particles as separate components if they are directly attached to a preceding component. Instead, list them under the particles array within the grammar field of that component.
2. Enhanced Conjugation Information: In the conjugation field, provide a detailed breakdown of the conjugation process. Each step in the steps array must include:
    - A concise description (in the step field) of what change occurred.
    - A detailed explanation (in the explanation field) of the morphological or phonological change from the base form to the conjugated form.
3. Omit any fields that aren't applicable rather than using null or empty values.
4. Include all relevant grammatical and cultural information in the details.
5. For single words, still include at least one grammar point (this can be about word formation, conjugation pattern, or usage).
6. Make sure to break down any conjugated forms into their individual steps.${STEPS_RULE(originalLanguage, { fixesMistakes: true })}
7. For single words with particles, analyze both the root word and the particle.
8. The combined text of the components must exactly match the original input.
9. It is EXTREMELY important that the text and dictionary_form fields are populated for every single component.
10. When constructing components, include both words of a compound noun in a single component (e.g., 버스 타임 should be a single component, not two).
11. DO NOT INCLUDE PUNCTUATION IN THE COMPONENTS.
12. Chunks group the components into the phrases a native speaker hears (a time phrase, the object with its modifiers, the main verb with its auxiliaries). Every component belongs to exactly one chunk and chunks follow sentence order. A single word is one chunk.
13. Give exactly 3 questions, each about something specific in this sentence.
${MISTAKES_RULE(originalLanguage, 14, text)}
${NATURAL_RULE(originalLanguage, 15)}

${originalLanguage === 'ja' ? 'Important note for Japanese analysis:\n1. Always include the reading field for each component with the proper hiragana/katakana showing on/kunyomi reading based on context.\n2. The reading should reflect the actual pronunciation in the given context, not just the dictionary form reading.\n' : ''}
${originalLanguage === 'ko' ? 'Important note for Korean analysis:\n1. When a verb or adjective carries the honorific -(으)시- (for example 세요 = 시 + 어요, 셨어요 = 시 + 었어요, 십니다 = 시 + ㅂ니다), name the -(으)시- honorific infix explicitly in the conjugation steps, explain that it shows respect to the subject of the sentence (the person doing the action or in the state), and explain the ending it combines with. Never describe 세요 only as "used instead of 요".\n' : ''}
${isChinese(originalLanguage) ? 'Important note for Chinese analysis:\n1. Always include the reading field for each component with the correct pinyin including proper tone marks.\n2. Ensure tone marks are accurate and reflect the pronunciation in context.\n' : ''}

${SupportedLanguages[originalLanguage]} text to analyze: `;

module.exports = {
    ANALYSIS_PROMPT
}