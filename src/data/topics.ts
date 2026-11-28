import { PlanQuestion, SpellTopic } from '../types';

export const TEACHER_EMAIL = 'kimth812@gmail.com';

export const SPELL_FORMULA_QUESTIONS: PlanQuestion[] = [
  {
    id: 'who',
    question: '1. Who do you want to meet?',
    koreanPrompt: '누구를 만나고 싶나요?',
    keywords: ['the prince', 'the huntsman', 'seven dwarfs', 'Snow White'],
  },
  {
    id: 'item',
    question: '2. What magic item do you have?',
    koreanPrompt: '어떤 마법 물건을 가지고 있나요?',
    keywords: ['a magic apple', 'a wood wand', 'a piece of mirror', 'a golden key'],
  },
  {
    id: 'action',
    question: '3. What change does your spell make?',
    koreanPrompt: '주문으로 어떤 변화를 만들고 싶나요?',
    keywords: ['open the door', 'make person kind', 'make me fly', 'teleport'],
  },
];

export function buildModelSentencesFromPlan(planChoices: Record<string, string>): string[] {
  const who = (planChoices.who || '').trim() || 'Snow White';
  const item = (planChoices.item || '').trim() || 'a magic apple';
  const action = (planChoices.action || '').trim() || 'open the door';

  return [
    `I want to meet ${who}.`,
    `I have ${item}.`,
    `My spell can ${action}.`,
  ];
}

export const SPELL_TOPICS: SpellTopic[] = [
  {
    id: 'break-apple-curse',
    title: 'Break the Apple Curse',
    subtitle: 'Write 3 simple sentences to save Snow White from the witch.',
    chapterLabel: 'Quest 1 · Save Snow White',
    planQuestions: SPELL_FORMULA_QUESTIONS,
    level1Frame: 'I want to meet ___. I have ___. My spell can ___.',
    level1BlanksHint: 'Use the 3 words you picked in Step 1 to complete 3 sentences.',
    level2Keywords: ['want to meet ...', 'I have ...', 'My spell can ...'],
    level3Prompt:
      'Write 3 simple English sentences using only your Step 1 words to save Snow White.',
    sampleParagraph: 'I want to meet Snow White. I have a magic apple. My spell can open the door.',
  },
  {
    id: 'open-castle-gate',
    title: 'Open the Castle Gate',
    subtitle: "Write 3 simple sentences to unlock the witch's tall gate and save Snow White.",
    chapterLabel: 'Quest 2 · Save Snow White',
    planQuestions: SPELL_FORMULA_QUESTIONS,
    level1Frame: 'I want to meet ___. I have ___. My spell can ___.',
    level1BlanksHint: 'Use the 3 words you picked in Step 1 to complete 3 sentences.',
    level2Keywords: ['want to meet ...', 'I have ...', 'My spell can ...'],
    level3Prompt:
      'Write 3 simple English sentences using only your Step 1 words to unlock the gate.',
    sampleParagraph: 'I want to meet the prince. I have a golden key. My spell can open the door.',
  },
  {
    id: 'shield-of-light',
    title: 'Shield of Light',
    subtitle: "Write 3 simple sentences to stop the witch's dark magic and protect Snow White.",
    chapterLabel: 'Quest 3 · Save Snow White',
    planQuestions: SPELL_FORMULA_QUESTIONS,
    level1Frame: 'I want to meet ___. I have ___. My spell can ___.',
    level1BlanksHint: 'Use the 3 words you picked in Step 1 to complete 3 sentences.',
    level2Keywords: ['want to meet ...', 'I have ...', 'My spell can ...'],
    level3Prompt:
      'Write 3 simple English sentences using only your Step 1 words to protect Snow White.',
    sampleParagraph: 'I want to meet seven dwarfs. I have a wood wand. My spell can make person kind.',
  },
];
