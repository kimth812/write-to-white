import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppView,
  CoachFeedback,
  HintLadderLevel,
  LearningRecord,
  RewriteCheckResult,
  ScaffoldLevel,
  UserAccount,
  WritingStep,
} from './types';
import { SPELL_TOPICS, TEACHER_EMAIL } from './data/topics';
import { detectPersonalInfo } from './utils/privacyGuard';
import { StartScreen } from './components/StartScreen';
import { StepHeader } from './components/StepHeader';
import { WritingSteps } from './components/WritingSteps';
import { RecordsView } from './components/RecordsView';

const STORAGE_USER_KEY = 'write_to_white_user';
const STORAGE_LEVEL_KEY = 'write_to_white_level';

export default function App() {
  const [user, setUser] = useState<UserAccount | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_USER_KEY);
      return saved ? (JSON.parse(saved) as UserAccount) : null;
    } catch {
      return null;
    }
  });

  const [activeView, setActiveView] = useState<AppView>('journey');
  const [isWriting, setIsWriting] = useState(false);
  const [currentStep, setCurrentStep] = useState<WritingStep>(1);
  const [maxReachedStep, setMaxReachedStep] = useState<WritingStep>(1);

  const [selectedTopicId, setSelectedTopicId] = useState<string>(SPELL_TOPICS[0].id);
  const [currentLevel, setCurrentLevel] = useState<ScaffoldLevel>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_LEVEL_KEY));
      return saved === 2 || saved === 3 ? saved : 1;
    } catch {
      return 1;
    }
  });

  // Student's preserved writing state across steps
  const [planChoices, setPlanChoices] = useState<Record<string, string>>({});
  const [draftText, setDraftText] = useState('');
  const [rewriteText, setRewriteText] = useState('');
  const [studentNote, setStudentNote] = useState('');

  // AI Coach & Hint Ladder state
  const [feedback, setFeedback] = useState<CoachFeedback | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [hintLevelsUsed, setHintLevelsUsed] = useState<HintLadderLevel[]>([]);
  const [lastCoachedDraft, setLastCoachedDraft] = useState('');

  // Rewrite Check state
  const [rewriteCheck, setRewriteCheck] = useState<RewriteCheckResult | null>(null);
  const [rewriteChecking, setRewriteChecking] = useState(false);
  const [hadFailedRewriteCheck, setHadFailedRewriteCheck] = useState(false);

  // Save & Records state
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [records, setRecords] = useState<LearningRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState<string | null>(null);

  const selectedTopic = useMemo(
    () => SPELL_TOPICS.find((t) => t.id === selectedTopicId) || SPELL_TOPICS[0],
    [selectedTopicId]
  );

  // Compute level progression rule from PRD Section 5:
  // Level up if the student fixes the point on the first rewrite (1 hint used, fixed).
  // Level down if the student cannot fix it after two hints (2+ hints used and not fixed).
  const nextLevel = useMemo<ScaffoldLevel>(() => {
    const hintsCount = hintLevelsUsed.length;
    const improvedText =
      rewriteText.trim().length > 0 &&
      rewriteText.trim().toLowerCase() !== draftText.trim().toLowerCase();
    const fixedOnFirstTry =
      hintsCount <= 1 && !hadFailedRewriteCheck && (rewriteCheck?.fixed ?? improvedText);

    if (fixedOnFirstTry) {
      return Math.min(3, currentLevel + 1) as ScaffoldLevel;
    }
    if (hintsCount >= 2 && rewriteCheck && !rewriteCheck.fixed) {
      return Math.max(1, currentLevel - 1) as ScaffoldLevel;
    }
    return currentLevel;
  }, [currentLevel, draftText, hadFailedRewriteCheck, hintLevelsUsed.length, rewriteCheck, rewriteText]);

  const fetchRecords = useCallback(async (email: string) => {
    setRecordsLoading(true);
    setRecordsError(null);
    try {
      const res = await fetch(`/api/records?email=${encodeURIComponent(email)}`);
      if (!res.ok) {
        throw new Error('Could not load saved records.');
      }
      const data = await res.json();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      setRecordsError(err instanceof Error ? err.message : 'Failed to load records.');
    } finally {
      setRecordsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && (activeView === 'records' || activeView === 'teacher')) {
      fetchRecords(user.email);
    }
  }, [activeView, fetchRecords, user]);

  const handleSignIn = (name: string, email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const account: UserAccount = {
      name: name.trim(),
      email: cleanEmail,
      isTeacher: cleanEmail === TEACHER_EMAIL.toLowerCase(),
    };
    setUser(account);
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(account));
    if (!account.isTeacher && activeView === 'teacher') {
      setActiveView('journey');
    }
  };

  const handleSignOut = () => {
    setUser(null);
    localStorage.removeItem(STORAGE_USER_KEY);
    setActiveView('journey');
    setIsWriting(false);
  };

  const resetSpellSession = () => {
    setCurrentStep(1);
    setMaxReachedStep(1);
    setPlanChoices({});
    setDraftText('');
    setRewriteText('');
    setStudentNote('');
    setFeedback(null);
    setCoachError(null);
    setHintLevelsUsed([]);
    setLastCoachedDraft('');
    setRewriteCheck(null);
    setHadFailedRewriteCheck(false);
    setIsSaved(false);
    setSaveError(null);
  };

  const handleStartJourney = () => {
    resetSpellSession();
    setActiveView('journey');
    setIsWriting(true);
  };

  const handleGoHome = () => {
    setActiveView('journey');
    setIsWriting(false);
  };

  const requestCoachHint = async (hintLevel: HintLadderLevel, sourceDraft = draftText) => {
    const privacy = detectPersonalInfo(sourceDraft);
    if (privacy.hasPersonalInfo) {
      setCoachError(privacy.message || 'Personal information detected.');
      return;
    }

    setCoachLoading(true);
    setCoachError(null);
    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftText: sourceDraft,
          topicTitle: selectedTopic.title,
          scaffoldLevel: currentLevel,
          hintLevel,
          previousFix: feedback?.fix || '',
          planChoices,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Could not get hint.');
      }
      setFeedback(data as CoachFeedback);
      setLastCoachedDraft(sourceDraft);
      setHintLevelsUsed((prev) => (prev.includes(hintLevel) ? prev : [...prev, hintLevel]));
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : 'Unable to reach Fairy Coach.');
    } finally {
      setCoachLoading(false);
    }
  };

  const handleCheckRewrite = async () => {
    const privacy = detectPersonalInfo(rewriteText);
    if (privacy.hasPersonalInfo) return;

    setRewriteChecking(true);
    try {
      const res = await fetch('/api/check-rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstDraft: draftText,
          rewrittenText: rewriteText,
          previousFix: feedback?.fix || '',
          previousQuestion: feedback?.question || '',
          highlightedText: feedback?.highlightedText || '',
        }),
      });
      const data = (await res.json()) as RewriteCheckResult;
      setRewriteCheck(data);
      if (!data.fixed) {
        setHadFailedRewriteCheck(true);
      }
    } catch {
      const changed = rewriteText.trim().toLowerCase() !== draftText.trim().toLowerCase();
      setRewriteCheck({
        fixed: changed,
        message: changed
          ? 'Nice work improving your spell!'
          : 'Try changing the highlighted part a little more.',
        koreanMessage: changed
          ? '멋지게 주문을 다듬었어요!'
          : '강조된 부분을 조금 더 고쳐 볼까요?',
        usedFallback: true,
      });
    } finally {
      setRewriteChecking(false);
    }
  };

  const handleNextStep = () => {
    if (currentStep === 2) {
      const nextStep: WritingStep = 3;
      setCurrentStep(nextStep);
      setMaxReachedStep((prev) => (prev < nextStep ? nextStep : prev));
      if (!feedback || lastCoachedDraft !== draftText) {
        requestCoachHint(1, draftText);
      }
      return;
    }

    if (currentStep === 3) {
      const nextStep: WritingStep = 4;
      setCurrentStep(nextStep);
      setMaxReachedStep((prev) => (prev < nextStep ? nextStep : prev));
      if (!rewriteText.trim()) {
        setRewriteText(draftText);
      }
      return;
    }

    if (currentStep < 5) {
      const nextStep = (currentStep + 1) as WritingStep;
      setCurrentStep(nextStep);
      setMaxReachedStep((prev) => (prev < nextStep ? nextStep : prev));
    }
  };

  const handleBackStep = () => {
    if (currentStep === 1) {
      setIsWriting(false);
      return;
    }
    setCurrentStep((prev) => (prev - 1) as WritingStep);
  };

  const handleSaveRecord = async () => {
    const activeUser: UserAccount = user || {
      name: 'Guest Writer',
      email: 'guest.student@school.edu',
      isTeacher: false,
    };
    setIsSaving(true);
    setSaveError(null);
    try {
      const res = await fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: new Date().toISOString().slice(0, 10),
          studentName: activeUser.name,
          studentEmail: activeUser.email,
          topicId: selectedTopic.id,
          topicTitle: selectedTopic.title,
          level: currentLevel,
          nextLevel,
          hintsUsed: hintLevelsUsed.length,
          hintLevelsUsed,
          firstDraft: draftText,
          finalText: rewriteText || draftText,
          studentNote: studentNote.trim() || 'I improved my magic spell.',
        }),
      });
      if (!res.ok) {
        throw new Error('Could not save your record.');
      }
      setIsSaved(true);
      setCurrentLevel(nextLevel);
      localStorage.setItem(STORAGE_LEVEL_KEY, String(nextLevel));
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-outline-variant">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={handleGoHome}
            className="font-headline text-2xl text-primary whitespace-nowrap shrink-0 hover:text-secondary transition-colors"
          >
            Write to White!
          </button>

          <nav className="flex items-center gap-5 sm:gap-6 text-xs sm:text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveView('journey')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                activeView === 'journey'
                  ? 'text-secondary border-b-2 border-secondary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Write Spell
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('records');
                setIsWriting(false);
              }}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                activeView === 'records'
                  ? 'text-secondary border-b-2 border-secondary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              My Records
            </button>
            {user?.isTeacher && (
              <button
                type="button"
                onClick={() => {
                  setActiveView('teacher');
                  setIsWriting(false);
                }}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                  activeView === 'teacher'
                    ? 'text-secondary border-b-2 border-secondary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Teacher View
              </button>
            )}
          </nav>

          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-4 py-2 text-xs sm:text-sm text-on-surface bg-surface-container-low hover:bg-surface-container border border-outline-variant rounded-full transition-colors whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoHome}
                className="px-4 py-2 text-xs sm:text-sm text-white bg-primary hover:bg-primary-container rounded-full transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Activity Step Bar when in 5-step Writing Flow */}
      {activeView === 'journey' && isWriting && (
        <StepHeader
          currentStep={currentStep}
          level={currentLevel}
          onGoHome={handleGoHome}
          onSelectStep={(step) => setCurrentStep(step)}
          maxReachedStep={maxReachedStep}
        />
      )}

      {/* Main Content */}
      <main className="flex-1">
        {activeView === 'journey' && !isWriting && (
          <StartScreen
            user={user}
            onSignIn={handleSignIn}
            topics={SPELL_TOPICS}
            selectedTopicId={selectedTopicId}
            onSelectTopic={setSelectedTopicId}
            currentLevel={currentLevel}
            onSelectLevel={(lvl) => {
              setCurrentLevel(lvl);
              localStorage.setItem(STORAGE_LEVEL_KEY, String(lvl));
            }}
            onStartJourney={handleStartJourney}
          />
        )}

        {activeView === 'journey' && isWriting && (
          <WritingSteps
            step={currentStep}
            topic={selectedTopic}
            level={currentLevel}
            planChoices={planChoices}
            onUpdatePlanChoice={(qId, val) =>
              setPlanChoices((prev) => ({ ...prev, [qId]: val }))
            }
            draftText={draftText}
            onChangeDraft={setDraftText}
            rewriteText={rewriteText}
            onChangeRewrite={setRewriteText}
            feedback={feedback}
            coachLoading={coachLoading}
            coachError={coachError}
            hintsUsed={hintLevelsUsed.length}
            hintLevelsUsed={hintLevelsUsed}
            onRequestHint={(hl) => requestCoachHint(hl, draftText)}
            rewriteCheck={rewriteCheck}
            rewriteChecking={rewriteChecking}
            onCheckRewrite={handleCheckRewrite}
            studentNote={studentNote}
            onChangeStudentNote={setStudentNote}
            nextLevel={nextLevel}
            isSaved={isSaved}
            isSaving={isSaving}
            saveError={saveError}
            onSaveRecord={handleSaveRecord}
            onViewRecords={() => {
              setActiveView('records');
              setIsWriting(false);
            }}
            onBack={handleBackStep}
            onNext={handleNextStep}
          />
        )}

        {activeView === 'records' && (
          <>
            {!user ? (
              <div className="max-w-xl mx-auto px-4 py-12 text-center space-y-4">
                <h1 className="font-headline text-3xl text-on-surface">
                  Sign In to View Your Records
                </h1>
                <p className="text-sm text-on-surface-variant">
                  Please sign in on the Home screen to see your saved rescue spells.
                </p>
                <button
                  type="button"
                  onClick={handleGoHome}
                  className="px-6 py-2.5 text-sm font-medium text-white bg-primary hover:bg-primary-container rounded-full transition-colors"
                >
                  Go to Home
                </button>
              </div>
            ) : (
              <RecordsView
                mode="records"
                records={records}
                loading={recordsLoading}
                error={recordsError}
                onStartNewSpell={handleStartJourney}
              />
            )}
          </>
        )}

        {activeView === 'teacher' && user?.isTeacher && (
          <RecordsView
            mode="teacher"
            records={records}
            loading={recordsLoading}
            error={recordsError}
            onStartNewSpell={handleStartJourney}
          />
        )}
      </main>

      <footer className="border-t border-outline-variant bg-white/70 py-4 px-4 text-center text-xs text-on-surface-variant">
        Write to White! · Save Snow White CEFR A1 Writing Studio · AI can be wrong — check your
        textbook or dictionary.
      </footer>
    </div>
  );
}
