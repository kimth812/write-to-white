export type WritingStep = 1 | 2 | 3 | 4 | 5;
export type ScaffoldLevel = 1 | 2 | 3;
export type HintLadderLevel = 1 | 2 | 3;
export type AppView = 'journey' | 'records' | 'teacher';

export interface UserAccount {
  name: string;
  email: string;
  isTeacher: boolean;
}

export interface PlanQuestion {
  id: string;
  question: string;
  koreanPrompt: string;
  keywords: string[];
}

export interface SpellTopic {
  id: string;
  title: string;
  subtitle: string;
  chapterLabel: string;
  planQuestions: PlanQuestion[];
  level1Frame: string;
  level1BlanksHint: string;
  level2Keywords: string[];
  level3Prompt: string;
  sampleParagraph: string;
}

export interface CoachFeedback {
  highlightedText: string;
  praise: string;
  fix: string;
  question: string;
  koreanHelp: string;
  hintLevel: HintLadderLevel;
  patternExample?: string;
  isUnsure?: boolean;
  usedFallback?: boolean;
}

export interface RewriteCheckResult {
  fixed: boolean;
  message: string;
  koreanMessage: string;
  usedFallback?: boolean;
}

export interface LearningRecord {
  id: string;
  date: string;
  studentName: string;
  studentEmail: string;
  topicId: string;
  topicTitle: string;
  level: ScaffoldLevel;
  nextLevel: ScaffoldLevel;
  hintsUsed: number;
  hintLevelsUsed: HintLadderLevel[];
  firstDraft: string;
  finalText: string;
  studentNote: string;
}
