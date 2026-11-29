import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Eye,
  Info,
  Languages,
  RefreshCw,
  Save,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  CoachFeedback,
  HintLadderLevel,
  RewriteCheckResult,
  ScaffoldLevel,
  SpellTopic,
  WritingStep,
} from '../types';
import { buildModelSentencesFromPlan } from '../data/topics';
import { FairyCoachAvatar, MagicMirrorIcon, SpellbookIcon } from './StoryIllustrations';
import { detectPersonalInfo } from '../utils/privacyGuard';

interface WritingStepsProps {
  step: WritingStep;
  topic: SpellTopic;
  level: ScaffoldLevel;
  planChoices: Record<string, string>;
  onUpdatePlanChoice: (questionId: string, value: string) => void;
  draftText: string;
  onChangeDraft: (text: string) => void;
  rewriteText: string;
  onChangeRewrite: (text: string) => void;
  feedback: CoachFeedback | null;
  activeHintLevel: HintLadderLevel;
  coachLoading: boolean;
  coachError: string | null;
  hintsUsed: number;
  hintLevelsUsed: HintLadderLevel[];
  onRequestHint: (hintLevel: HintLadderLevel) => void;
  rewriteCheck: RewriteCheckResult | null;
  rewriteChecking: boolean;
  rewriteCheckError: string | null;
  onCheckRewrite: () => void;
  studentNote: string;
  onChangeStudentNote: (note: string) => void;
  nextLevel: ScaffoldLevel;
  isSaved: boolean;
  isSaving: boolean;
  saveError: string | null;
  onSaveRecord: () => void;
  onViewRecords: () => void;
  onBack: () => void;
  onNext: () => void;
}

function renderHighlightedDraft(text: string, highlight: string) {
  if (!highlight) {
    return <span>{text}</span>;
  }
  const idx = text.toLowerCase().indexOf(highlight.toLowerCase());
  if (idx === -1) {
    return <span>{text}</span>;
  }
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + highlight.length);
  const after = text.slice(idx + highlight.length);
  return (
    <>
      <span>{before}</span>
      <mark className="bg-secondary-tint text-secondary px-1 py-0.5 rounded-sm font-medium">
        {match}
      </mark>
      <span>{after}</span>
    </>
  );
}

export const WritingSteps: React.FC<WritingStepsProps> = ({
  step,
  topic,
  level,
  planChoices,
  onUpdatePlanChoice,
  draftText,
  onChangeDraft,
  rewriteText,
  onChangeRewrite,
  feedback,
  activeHintLevel,
  coachLoading,
  coachError,
  hintsUsed,
  hintLevelsUsed,
  onRequestHint,
  rewriteCheck,
  rewriteChecking,
  rewriteCheckError,
  onCheckRewrite,
  studentNote,
  onChangeStudentNote,
  nextLevel,
  isSaved,
  isSaving,
  saveError,
  onSaveRecord,
  onViewRecords,
  onBack,
  onNext,
}) => {
  const [showKoreanHelp, setShowKoreanHelp] = useState(false);
  const [showSample, setShowSample] = useState(false);

  const draftPrivacy = detectPersonalInfo(draftText);
  const rewritePrivacy = detectPersonalInfo(rewriteText);
  const modelSentences = buildModelSentencesFromPlan(planChoices);

  const wordCount = (text: string) =>
    text.trim() ? text.trim().split(/\s+/).length : 0;

  const sentenceCount = (text: string) =>
    text.trim()
      ? text
          .trim()
          .split(/[.!?]+/)
          .filter((s) => s.trim().length > 0).length
      : 0;

  const chosenWho = (planChoices.who || '').trim();
  const chosenItem = (planChoices.item || '').trim();
  const chosenAction = (planChoices.action || '').trim();

  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-4 space-y-4">
      {/* Stitch Active Quest Topic Banner */}
      <section className="bg-primary text-white rounded-lg p-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-on-primary-container">{topic.chapterLabel}</span>
          <h1 className="font-headline text-2xl text-white leading-tight">{topic.title}</h1>
        </div>
        <div className="w-10 h-10 rounded-full bg-secondary text-white flex items-center justify-center shrink-0">
          <Wand2 className="w-5 h-5" />
        </div>
      </section>

      {/* STEP 1: PLAN (3-part Magic Spell Formula) */}
      {step === 1 && (
        <section className="bg-white border border-outline-variant rounded-lg p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3.5 border-b border-outline-variant pb-4">
            <SpellbookIcon className="w-12 h-12 shrink-0" />
            <div>
              <h2 className="font-headline text-2xl sm:text-3xl text-on-surface">
                Step 1 · Plan Your Rescue Spell
              </h2>
              <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
                Pick one word from each part of the spell formula to save Snow White.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {topic.planQuestions.map((q) => {
              const currentVal = planChoices[q.id] || '';
              return (
                <div
                  key={q.id}
                  className="bg-surface-container-low border border-outline-variant rounded-md p-4 space-y-3"
                >
                  <div>
                    <p className="text-sm sm:text-base font-medium text-on-surface">
                      {q.question}
                    </p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{q.koreanPrompt}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {q.keywords.map((kw) => {
                      const active = currentVal === kw;
                      return (
                        <button
                          key={kw}
                          type="button"
                          onClick={() => onUpdatePlanChoice(q.id, kw)}
                          className={`px-3.5 py-2 text-xs sm:text-sm rounded-full border transition-colors min-h-[38px] ${
                            active
                              ? 'bg-primary text-white border-primary'
                              : 'bg-white text-on-surface border-outline-variant hover:bg-primary-tint'
                          }`}
                        >
                          {kw}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={currentVal}
                    onChange={(e) => onUpdatePlanChoice(q.id, e.target.value)}
                    placeholder="Or type your own word..."
                    className="w-full px-3.5 py-2 text-xs sm:text-sm bg-white border border-outline-variant rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* STEP 2: DRAFT (Write 3 sentences using Step 1 words) */}
      {step === 2 && (
        <section className="bg-white border border-outline-variant rounded-lg p-5 sm:p-6 space-y-5">
          <div className="border-b border-outline-variant pb-4">
            <h2 className="font-headline text-2xl sm:text-3xl text-on-surface">
              Step 2 · Write Your 3-Sentence Spell
            </h2>
            <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
              Make 3 simple English sentences using your words from Step 1.
            </p>
          </div>

          {/* Words Chosen in Step 1 */}
          <div className="bg-primary-tint border border-outline-variant rounded-md p-4 space-y-2">
            <p className="text-xs font-medium text-primary">Your Chosen Words from Step 1</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs sm:text-sm text-on-surface">
              <div className="bg-white border border-outline-variant rounded-sm px-3 py-2">
                <span className="text-on-surface-variant">1. Who: </span>
                <span className="font-medium">{chosenWho || 'Snow White'}</span>
              </div>
              <div className="bg-white border border-outline-variant rounded-sm px-3 py-2">
                <span className="text-on-surface-variant">2. Item: </span>
                <span className="font-medium">{chosenItem || 'a magic apple'}</span>
              </div>
              <div className="bg-white border border-outline-variant rounded-sm px-3 py-2">
                <span className="text-on-surface-variant">3. Change: </span>
                <span className="font-medium">{chosenAction || 'open the door'}</span>
              </div>
            </div>
          </div>

          {/* Adaptive Support by Scaffolding Level */}
          <div className="bg-surface-container-low border border-outline-variant rounded-md p-4 space-y-2">
            {level === 1 && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm font-medium text-on-surface">
                    Level 1 Support · Sentence Frame (3 Sentences)
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!draftText.trim()) {
                        onChangeDraft(topic.level1Frame);
                      } else {
                        onChangeDraft(`${draftText.trim()}\n${topic.level1Frame}`);
                      }
                    }}
                    className="px-3 py-1.5 text-xs text-primary bg-white border border-outline-variant hover:bg-primary-tint rounded-full transition-colors whitespace-nowrap"
                  >
                    Use Frame in Box
                  </button>
                </div>
                <p className="text-sm sm:text-base text-on-surface bg-white border border-outline-variant rounded-sm px-3.5 py-2.5">
                  {topic.level1Frame}
                </p>
                <p className="text-xs text-on-surface-variant">{topic.level1BlanksHint}</p>
              </>
            )}

            {level === 2 && (
              <>
                <p className="text-xs sm:text-sm font-medium text-on-surface">
                  Level 2 Support · Sentence Starters
                </p>
                <p className="text-xs sm:text-sm text-on-surface-variant">
                  Start 3 sentences with: {topic.level2Keywords.join(' · ')}
                </p>
              </>
            )}

            {level === 3 && (
              <>
                <p className="text-xs sm:text-sm font-medium text-on-surface">
                  Level 3 · Free Writing
                </p>
                <p className="text-xs sm:text-sm text-on-surface-variant">{topic.level3Prompt}</p>
              </>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="draft-textarea" className="block text-sm font-medium text-on-surface">
              Your Magic Spell
            </label>
            <textarea
              id="draft-textarea"
              rows={5}
              value={draftText}
              onChange={(e) => onChangeDraft(e.target.value)}
              placeholder="Write 3 simple sentences with your Step 1 words..."
              className="w-full p-3.5 text-sm sm:text-base text-on-surface bg-white border border-outline-variant rounded-md focus:outline-none focus:ring-2 focus:ring-primary leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant tabular-nums">
              <span>
                Words: {wordCount(draftText)} · Sentences: {sentenceCount(draftText)} / 3
              </span>
              <span>No real name, school, phone number, or address.</span>
            </div>
          </div>

          {draftPrivacy.hasPersonalInfo && (
            <div
              role="alert"
              className="bg-secondary-tint border border-secondary/30 rounded-md p-4 flex items-start gap-3"
            >
              <AlertTriangle className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-secondary">{draftPrivacy.message}</p>
            </div>
          )}
        </section>
      )}

      {/* STEP 3: HINT (Stitch Spell Practice Arena + 3-Sentence Model Using ONLY Step 1 Words) */}
      {step === 3 && (
        <div className="space-y-4">
          {draftPrivacy.hasPersonalInfo ? (
            <div
              role="alert"
              className="bg-secondary-tint border border-secondary/30 rounded-lg p-5 space-y-2"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-secondary">
                    Personal Information Detected
                  </p>
                  <p className="text-sm text-on-surface">{draftPrivacy.message}</p>
                  <p className="text-xs text-on-surface-variant">
                    Your text was not sent to the AI coach. Click Back to remove personal details.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Student's Spell Card */}
              <article className="bg-white border border-outline-variant rounded-lg p-4 sm:p-5 space-y-3">
                <header className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-medium text-on-surface">Your Magic Spell</h2>
                  <span className="text-xs text-on-surface-variant tabular-nums">
                    {sentenceCount(draftText)} sentences
                  </span>
                </header>
                <div className="bg-surface-container-low border border-outline-variant rounded-md p-4">
                  <p className="text-sm sm:text-base text-on-surface leading-relaxed whitespace-pre-wrap">
                    {renderHighlightedDraft(draftText, feedback?.highlightedText || '')}
                  </p>
                </div>
              </article>

              {/* Model Sentences Card — Strictly 3 sentences using ONLY Step 1 words */}
              <article className="bg-white border border-outline-variant rounded-lg p-4 sm:p-5 space-y-2.5">
                <header className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-medium text-primary">
                    Model Sentences (Using Your Step 1 Words)
                  </h2>
                  <span className="text-xs text-on-surface-variant tabular-nums">3 sentences</span>
                </header>
                <div className="bg-surface-container-low border border-outline-variant rounded-md p-3.5 space-y-1">
                  {modelSentences.map((sentence, idx) => (
                    <p key={idx} className="text-sm sm:text-base text-on-surface leading-relaxed">
                      {sentence}
                    </p>
                  ))}
                </div>
              </article>

              {/* Fairy Coach Card (Stitch code__2) */}
              <article className="bg-white border border-outline-variant rounded-lg p-4 sm:p-5 space-y-3.5">
                <header className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <FairyCoachAvatar className="w-10 h-10 shrink-0" />
                    <h2 className="text-base font-medium text-primary">Fairy Coach</h2>
                  </div>

                  {feedback && (
                    <button
                      type="button"
                      onClick={() => setShowKoreanHelp((prev) => !prev)}
                      aria-pressed={showKoreanHelp}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-tint text-primary border border-outline-variant hover:bg-surface-variant text-xs transition-colors"
                    >
                      <Languages className="w-3.5 h-3.5" />
                      <span>{showKoreanHelp ? '한국어 도움 닫기' : '한국어 도움'}</span>
                    </button>
                  )}
                </header>

                {/* Hint Ladder Tabs (1, 2, 3) */}
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 3] as HintLadderLevel[]).map((hl) => {
                    const active = activeHintLevel === hl;
                    return (
                      <button
                        key={hl}
                        type="button"
                        disabled={coachLoading}
                        onClick={() => onRequestHint(hl)}
                        className={`py-1.5 px-2 rounded-full text-xs text-center transition-colors ${
                          active
                            ? 'bg-primary text-white'
                            : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
                        }`}
                      >
                        Hint {hl}
                      </button>
                    );
                  })}
                </div>

                {coachLoading && (
                  <div className="py-5 text-sm text-on-surface-variant flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-primary" />
                    <span>Fairy Coach is reading your magic spell...</span>
                  </div>
                )}

                {coachError && !coachLoading && (
                  <div
                    role="alert"
                    className="bg-secondary-tint border border-secondary/30 rounded-md p-4 space-y-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                      <p className="text-sm text-secondary">{coachError}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequestHint(activeHintLevel)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-secondary hover:bg-secondary-container rounded-full transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Try Hint {activeHintLevel} Again</span>
                    </button>
                  </div>
                )}

                {feedback && !coachLoading && (
                  <div className="space-y-2.5">
                    {feedback.usedFallback && (
                      <p className="text-xs text-on-surface-variant bg-surface-container-low border border-outline-variant rounded-md px-3 py-2">
                        Fairy Coach is resting right now, so here is a prepared guide hint. Your
                        text is safe!
                      </p>
                    )}

                    <div className="bg-primary-tint rounded-md p-4 space-y-1.5 text-sm text-on-surface">
                      <p>
                        <strong className="text-primary">Praise:</strong> {feedback.praise}
                      </p>
                      <p>
                        <strong className="text-secondary">Fix:</strong> {feedback.fix}
                      </p>
                      <p>
                        <strong className="text-primary">Question:</strong> {feedback.question}
                      </p>
                    </div>

                    {feedback.patternExample && (
                      <div className="bg-surface-container-low border border-outline-variant rounded-md p-3.5 space-y-1">
                        <p className="text-xs font-medium text-primary">
                          Hint 3 · Example Pattern (From Your Words)
                        </p>
                        <p className="text-sm text-on-surface">{feedback.patternExample}</p>
                      </div>
                    )}

                    {feedback.isUnsure && (
                      <p className="text-xs text-on-surface-variant">
                        Fairy Coach says: Please check your textbook or dictionary too!
                      </p>
                    )}

                    {showKoreanHelp && (
                      <div className="bg-surface-container-low rounded-md p-3 text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                        {feedback.koreanHelp}
                      </div>
                    )}
                  </div>
                )}

                <footer className="flex items-center gap-1.5 text-xs text-outline pt-1">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>AI can be wrong. Check your textbook or dictionary.</span>
                </footer>
              </article>
            </>
          )}
        </div>
      )}

      {/* STEP 4: REWRITE */}
      {step === 4 && (
        <section className="bg-white border border-outline-variant rounded-lg p-5 sm:p-6 space-y-5">
          <div className="border-b border-outline-variant pb-4">
            <h2 className="font-headline text-2xl sm:text-3xl text-on-surface">
              Step 4 · Rewrite Your Magic Spell
            </h2>
            <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
              Fix your 3-sentence spell by yourself to save Snow White.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-surface-container-low border border-outline-variant rounded-md p-3.5 space-y-1.5">
              <p className="text-xs font-medium text-on-surface-variant">First Draft (Reference)</p>
              <p className="text-sm text-on-surface leading-relaxed whitespace-pre-wrap">
                {renderHighlightedDraft(draftText, feedback?.highlightedText || '')}
              </p>
            </div>
            {feedback && (
              <div className="bg-primary-tint border border-outline-variant rounded-md p-3.5 space-y-1">
                <p className="text-xs font-medium text-primary">
                  Fairy Coach Reminder (Hint {feedback.hintLevel})
                </p>
                <p className="text-xs sm:text-sm text-on-surface">
                  <strong>Fix:</strong> {feedback.fix}
                </p>
                <p className="text-xs sm:text-sm text-on-surface">
                  <strong>Question:</strong> {feedback.question}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="rewrite-textarea" className="block text-sm font-medium text-on-surface">
              Your Improved Magic Spell
            </label>
            <textarea
              id="rewrite-textarea"
              rows={5}
              value={rewriteText}
              onChange={(e) => onChangeRewrite(e.target.value)}
              placeholder="Improve your 3 sentences here..."
              className="w-full p-3.5 text-sm sm:text-base text-on-surface bg-white border border-outline-variant rounded-md focus:outline-none focus:ring-2 focus:ring-primary leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant tabular-nums">
              <span>
                Words: {wordCount(rewriteText)} · Sentences: {sentenceCount(rewriteText)} / 3
              </span>
              <button
                type="button"
                disabled={rewriteChecking || !rewriteText.trim() || rewritePrivacy.hasPersonalInfo}
                onClick={onCheckRewrite}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-primary hover:bg-primary-container disabled:opacity-50 rounded-full transition-colors min-h-[38px]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{rewriteChecking ? 'Checking...' : 'Check My Rewrite'}</span>
              </button>
            </div>
          </div>

          {rewritePrivacy.hasPersonalInfo && (
            <div
              role="alert"
              className="bg-secondary-tint border border-secondary/30 rounded-md p-4 flex items-start gap-3"
            >
              <AlertTriangle className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-secondary">{rewritePrivacy.message}</p>
            </div>
          )}

          {rewriteCheckError && !rewriteChecking && (
            <div
              role="alert"
              className="bg-secondary-tint border border-secondary/30 rounded-md p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm text-secondary">{rewriteCheckError}</p>
              </div>
              <button
                type="button"
                onClick={onCheckRewrite}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-secondary hover:bg-secondary-container rounded-full transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          )}

          {rewriteCheck && (
            <div
              className={`border rounded-md p-4 space-y-1.5 ${
                rewriteCheck.fixed
                  ? 'bg-primary-tint border-primary/40'
                  : 'bg-secondary-tint border-secondary/30'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    rewriteCheck.fixed ? 'text-primary' : 'text-secondary'
                  }`}
                />
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-on-surface">{rewriteCheck.message}</p>
                  <p className="text-xs text-on-surface-variant">{rewriteCheck.koreanMessage}</p>
                </div>
              </div>
              {!rewriteCheck.fixed && (feedback?.hintLevel || 1) < 3 && (
                <button
                  type="button"
                  onClick={() => {
                    onRequestHint(((feedback?.hintLevel || 1) + 1) as HintLadderLevel);
                    onBack();
                  }}
                  className="text-xs font-medium text-secondary hover:underline"
                >
                  Go back to Hint {(feedback?.hintLevel || 1) + 1} for more help
                </button>
              )}
              <p className="text-xs text-outline">
                AI can be wrong. You can still edit your spell or click Next to finish.
              </p>
            </div>
          )}
        </section>
      )}

      {/* STEP 5: FINISH */}
      {step === 5 && (
        <section className="bg-white border border-outline-variant rounded-lg p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3.5 border-b border-outline-variant pb-4">
            <MagicMirrorIcon className="w-12 h-12 shrink-0" />
            <div>
              <h2 className="font-headline text-2xl sm:text-3xl text-on-surface">
                Step 5 · Snow White Rescue Complete!
              </h2>
              <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
                Compare your first draft and your final magic spell.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-surface-container-low border border-outline-variant rounded-md p-4 space-y-1">
              <p className="text-xs font-medium text-on-surface-variant">Before (First Draft)</p>
              <p className="text-sm text-on-surface leading-relaxed whitespace-pre-wrap">
                {draftText}
              </p>
            </div>
            <div className="bg-primary-tint border border-outline-variant rounded-md p-4 space-y-1">
              <p className="text-xs font-medium text-primary">After (Final Magic Spell)</p>
              <p className="text-sm text-on-surface leading-relaxed whitespace-pre-wrap">
                {rewriteText || draftText}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-surface-container-low border border-outline-variant rounded-md p-4 space-y-1">
              <p className="text-xs font-medium text-on-surface-variant">AI Helped Me With</p>
              <p className="text-sm font-medium text-on-surface tabular-nums">
                {hintsUsed} {hintsUsed === 1 ? 'hint' : 'hints'} used
                {hintLevelsUsed.length > 0
                  ? ` (Hint ${hintLevelsUsed.join(', Hint ')})`
                  : ''}
              </p>
            </div>
            <div className="bg-surface-container-low border border-outline-variant rounded-md p-4 space-y-1">
              <p className="text-xs font-medium text-on-surface-variant">Next Quest Level</p>
              <p className="text-sm font-medium text-primary tabular-nums">
                Level {level} → Level {nextLevel}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="student-note" className="block text-sm font-medium text-on-surface">
              What I Changed
            </label>
            <input
              id="student-note"
              type="text"
              value={studentNote}
              onChange={(e) => onChangeStudentNote(e.target.value)}
              placeholder="e.g. I added 'to' after 'want' and used my Step 1 words."
              className="w-full px-3.5 py-2.5 text-sm bg-surface-container-low border border-outline-variant rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="border-t border-outline-variant pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowSample((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm text-on-surface bg-surface-container-low hover:bg-surface-container border border-outline-variant rounded-full transition-colors min-h-[40px]"
              >
                <Eye className="w-4 h-4 text-primary" />
                <span>{showSample ? 'Hide Sample' : 'See a sample'}</span>
              </button>

              {!isSaved ? (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={onSaveRecord}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-primary hover:bg-primary-container disabled:opacity-50 rounded-full transition-colors min-h-[44px]"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSaving ? 'Saving...' : 'Save to My Records'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onViewRecords}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-primary hover:bg-primary-container rounded-full transition-colors min-h-[44px]"
                >
                  <BookOpenCheck className="w-4 h-4" />
                  <span>Open My Records</span>
                </button>
              )}
            </div>

            {saveError && <p className="text-xs text-secondary">{saveError}</p>}
            {isSaved && (
              <p className="text-sm text-primary font-medium">
                Saved! Snow White&apos;s rescue spell is recorded in My Records.
              </p>
            )}

            {showSample && (
              <div className="bg-surface-container-low border border-outline-variant rounded-md p-4 space-y-1">
                <p className="text-xs font-medium text-primary">
                  Sample Magic Spell (From Your Step 1 Words)
                </p>
                <p className="text-sm sm:text-base text-on-surface leading-relaxed">
                  {modelSentences.join(' ')}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Stitch Large Rounded-Full Back & Next Buttons */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="w-full inline-flex items-center justify-center gap-2 bg-white text-on-surface border border-outline-variant hover:bg-surface-container px-4 py-3.5 rounded-full text-sm transition-colors min-h-[48px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {step < 5 ? (
          <button
            type="button"
            disabled={
              (step === 2 && (!draftText.trim() || draftPrivacy.hasPersonalInfo)) ||
              (step === 3 && (coachLoading || draftPrivacy.hasPersonalInfo)) ||
              (step === 4 && (!rewriteText.trim() || rewritePrivacy.hasPersonalInfo))
            }
            onClick={onNext}
            className="w-full inline-flex items-center justify-center gap-2 bg-primary text-white hover:bg-primary-container disabled:opacity-45 disabled:cursor-not-allowed px-4 py-3.5 rounded-full text-sm transition-colors min-h-[48px]"
          >
            <span>Next</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onViewRecords}
            className="w-full inline-flex items-center justify-center gap-2 bg-primary text-white hover:bg-primary-container px-4 py-3.5 rounded-full text-sm transition-colors min-h-[48px]"
          >
            <span>My Records</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
