import React from 'react';
import { BookMarked, Eye, Lock } from 'lucide-react';
import { LearningRecord } from '../types';

interface RecordsViewProps {
  mode: 'records' | 'teacher';
  records: LearningRecord[];
  loading: boolean;
  error: string | null;
  onStartNewSpell: () => void;
}

export const RecordsView: React.FC<RecordsViewProps> = ({
  mode,
  records,
  loading,
  error,
  onStartNewSpell,
}) => {
  const isTeacherMode = mode === 'teacher';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-outline-variant pb-5">
        <div>
          <p className="text-xs font-medium text-primary inline-flex items-center gap-1.5">
            {isTeacherMode ? <Eye className="w-3.5 h-3.5" /> : <BookMarked className="w-3.5 h-3.5" />}
            <span>{isTeacherMode ? 'Read-Only Classroom Records' : 'Personal Magic Spellbook'}</span>
          </p>
          <h1 className="font-headline text-3xl sm:text-4xl text-on-surface mt-1">
            {isTeacherMode ? 'Teacher View — All Student Records' : 'My Records'}
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            {isTeacherMode
              ? 'View every student draft, final spell, level progression, and AI hint count. Records are strictly read-only.'
              : 'Review your saved rescue spells, see how your writing improved, and track your level.'}
          </p>
        </div>

        {isTeacherMode ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-variant bg-surface-container px-3.5 py-2 rounded-full border border-outline-variant whitespace-nowrap shrink-0">
            <Lock className="w-3.5 h-3.5" />
            <span>Read-Only Mode</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onStartNewSpell}
            className="px-5 py-2.5 text-sm font-medium text-white bg-primary hover:bg-primary-container rounded-full transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
          >
            Write a New Spell
          </button>
        )}
      </div>

      {loading && (
        <div className="bg-white border border-outline-variant rounded-lg p-8 text-center text-sm text-on-surface-variant">
          Loading saved spell records...
        </div>
      )}

      {error && (
        <div className="bg-secondary-tint border border-secondary/30 rounded-lg p-5 text-sm text-secondary">
          {error}
        </div>
      )}

      {!loading && !error && records.length === 0 && (
        <div className="bg-white border border-outline-variant rounded-lg p-10 text-center space-y-3">
          <p className="font-headline text-2xl text-on-surface">No saved magic spells yet</p>
          <p className="text-sm text-on-surface-variant max-w-md mx-auto">
            Complete all five steps (Plan, Draft, Hint, Rewrite, Finish) and click Save to see your
            writing journey here.
          </p>
          {!isTeacherMode && (
            <button
              type="button"
              onClick={onStartNewSpell}
              className="mt-2 px-5 py-2.5 text-sm font-medium text-white bg-primary hover:bg-primary-container rounded-full transition-colors"
            >
              Start Writing Now
            </button>
          )}
        </div>
      )}

      {!loading && !error && records.length > 0 && (
        <div className="space-y-4">
          {records.map((rec) => (
            <article
              key={rec.id}
              className="bg-white border border-outline-variant rounded-lg p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-outline-variant pb-3">
                <div>
                  <h2 className="font-headline text-2xl text-on-surface">{rec.topicTitle}</h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant mt-1 tabular-nums">
                    {isTeacherMode && (
                      <>
                        <span className="font-medium text-on-surface">{rec.studentName}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-mono">{rec.date}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Level {rec.level} → Next Level {rec.nextLevel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      AI Hints Used: {rec.hintsUsed}
                      {rec.hintLevelsUsed.length > 0
                        ? ` (Hint ${rec.hintLevelsUsed.join(', Hint ')})`
                        : ''}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-surface-container-low border border-outline-variant rounded-md p-4 space-y-1.5">
                  <p className="text-xs font-medium text-on-surface-variant">First Draft (Before)</p>
                  <p className="text-sm text-on-surface leading-relaxed whitespace-pre-wrap">
                    {rec.firstDraft}
                  </p>
                </div>
                <div className="bg-primary-tint border border-outline-variant rounded-md p-4 space-y-1.5">
                  <p className="text-xs font-medium text-primary">Final Magic Spell (After)</p>
                  <p className="text-sm text-on-surface leading-relaxed whitespace-pre-wrap">
                    {rec.finalText}
                  </p>
                </div>
              </div>

              {rec.studentNote && (
                <div className="text-sm text-on-surface-variant pt-1">
                  <span className="font-medium text-on-surface">What I changed: </span>
                  <span>{rec.studentNote}</span>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
