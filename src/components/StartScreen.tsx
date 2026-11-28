import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Shield,
  Sparkles,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { ScaffoldLevel, SpellTopic, UserAccount } from '../types';
import { TEACHER_EMAIL } from '../data/topics';
import { SnowWhiteCastleIllustration } from './StoryIllustrations';

interface StartScreenProps {
  user: UserAccount | null;
  onSignIn: (name: string, email: string) => void;
  topics: SpellTopic[];
  selectedTopicId: string;
  onSelectTopic: (topicId: string) => void;
  currentLevel: ScaffoldLevel;
  onSelectLevel: (level: ScaffoldLevel) => void;
  onStartJourney: () => void;
}

const PREVIEW_STEPS = ['Plan', 'Draft', 'Hint', 'Rewrite', 'Finish'];

export const StartScreen: React.FC<StartScreenProps> = ({
  user,
  onSignIn,
  topics,
  selectedTopicId,
  onSelectTopic,
  currentLevel,
  onSelectLevel,
  onStartJourney,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [formError, setFormError] = useState('');

  const handleManualSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setFormError('Please enter your nickname or name.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }
    setFormError('');
    onSignIn(cleanName, cleanEmail);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Stitch Start Screen Rescue Card + Privacy Alert */}
        <div className="lg:col-span-6 space-y-4">
          <article className="bg-white border border-outline-variant rounded-lg p-4 sm:p-5 space-y-4">
            <div className="overflow-hidden rounded-md bg-surface-container-low">
              <SnowWhiteCastleIllustration className="w-full h-auto" />
            </div>

            <div className="space-y-2 px-1">
              <div className="flex items-center gap-1.5 text-secondary">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span className="text-xs font-medium">Rescue Mission · CEFR A1 (Grades 5–6)</span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl text-on-surface leading-tight">
                Save Snow White!
              </h1>

              <p className="text-sm text-on-surface-variant leading-relaxed">
                The witch cast a dark spell. Practice 3-sentence English magic spells with Fairy
                Coach to rescue Snow White!
              </p>
            </div>

            {/* 5-Step Journey Preview */}
            <div className="bg-surface-container-low rounded-md p-3 grid grid-cols-5 gap-1.5 text-center">
              {PREVIEW_STEPS.map((label, idx) => (
                <div key={label} className="flex flex-col items-center gap-1">
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs tabular-nums ${
                      idx === 0
                        ? 'bg-primary text-white'
                        : 'bg-surface-container-highest text-on-surface-variant'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span
                    className={`text-xs ${
                      idx === 0 ? 'text-on-surface font-medium' : 'text-on-surface-variant'
                    }`}
                  >
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </article>

          {/* Privacy Notice (Stitch Secondary-Tint Alert) */}
          <div
            role="alert"
            className="flex items-start gap-3 bg-secondary-tint text-on-surface border border-secondary/30 rounded-md p-4"
          >
            <Shield className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-on-surface leading-relaxed">
              Keep your info safe! Do not write your real name, school, phone number, or address.
            </p>
          </div>
        </div>

        {/* Right Column: Stitch Pick a Rescue Spell + Level + Sign In & Start */}
        <div className="lg:col-span-6 space-y-4">
          {/* Spell Selection Card List (Stitch code__1) */}
          <div className="bg-white border border-outline-variant rounded-lg p-4 sm:p-5 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-secondary">
                <Wand2 className="w-4 h-4 shrink-0" />
                <span className="text-xs font-medium">Save Snow White</span>
              </div>
              <h2 className="font-headline text-2xl sm:text-3xl text-on-surface">
                Pick a Rescue Spell!
              </h2>
              <p className="text-xs sm:text-sm text-on-surface-variant">
                Choose one rescue spell below, then begin your 5-step journey.
              </p>
            </div>

            <div className="space-y-2.5">
              {topics.map((topic) => {
                const selected = topic.id === selectedTopicId;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectTopic(topic.id)}
                    className={`w-full text-left rounded-lg p-3.5 flex items-start gap-3 transition-colors ${
                      selected
                        ? 'bg-primary-tint border-2 border-primary'
                        : 'bg-white hover:bg-surface-container-low border border-outline-variant'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${
                        selected ? 'bg-secondary text-white' : 'bg-primary text-white'
                      }`}
                    >
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm sm:text-base font-medium text-on-surface">
                          {topic.title}
                        </span>
                        {selected ? (
                          <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-outline-variant shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-on-surface-variant">{topic.subtitle}</p>
                      <div className="flex items-center gap-2 pt-0.5 text-xs text-on-surface-variant tabular-nums">
                        <span className="px-2 py-0.5 rounded-full bg-white text-primary border border-outline-variant">
                          Level {currentLevel}
                        </span>
                        <span>3 sentences</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Support Level Selector */}
            <div className="pt-3 border-t border-outline-variant space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-on-surface-variant">
                  Writing Support Level
                </span>
                <span className="text-xs text-primary font-medium">
                  {currentLevel === 1 && 'Sentence frames'}
                  {currentLevel === 2 && 'Keyword hints'}
                  {currentLevel === 3 && 'Free writing'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-surface-container-low rounded-full border border-outline-variant">
                {([1, 2, 3] as ScaffoldLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onSelectLevel(lvl)}
                    className={`py-1.5 px-2 text-xs rounded-full transition-colors whitespace-nowrap ${
                      currentLevel === lvl
                        ? 'bg-primary text-white'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Level {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Account & Primary CTA */}
          {!user ? (
            <div className="bg-white border border-outline-variant rounded-lg p-4 sm:p-5 space-y-3">
              <p className="text-sm font-medium text-on-surface">
                Sign In to Save Your Rescue Spells
              </p>

              <form onSubmit={handleManualSignIn} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Nickname (e.g. SnowHero)"
                  aria-label="Nickname"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-surface-container-low border border-outline-variant rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="student@school.edu"
                  aria-label="Email"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-surface-container-low border border-outline-variant rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {formError && (
                  <p className="sm:col-span-2 text-xs text-secondary">{formError}</p>
                )}
                <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-medium text-white bg-primary hover:bg-primary-container rounded-full transition-colors"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => onSignIn('Minho (Student A)', 'minho.student@school.edu')}
                    className="px-3 py-2 text-xs text-on-surface bg-surface-container-low hover:bg-surface-container rounded-full border border-outline-variant transition-colors"
                  >
                    Student A
                  </button>
                  <button
                    type="button"
                    onClick={() => onSignIn('Sora (Student B)', 'sora.student@school.edu')}
                    className="px-3 py-2 text-xs text-on-surface bg-surface-container-low hover:bg-surface-container rounded-full border border-outline-variant transition-colors"
                  >
                    Student B
                  </button>
                  <button
                    type="button"
                    onClick={() => onSignIn('Teacher', TEACHER_EMAIL)}
                    className="px-3 py-2 text-xs text-on-surface-variant hover:text-on-surface bg-white rounded-full border border-outline-variant transition-colors"
                  >
                    Teacher Sign In
                  </button>
                </div>
              </form>

              <button
                type="button"
                onClick={() => {
                  onSignIn('Guest Writer', 'guest.student@school.edu');
                  onStartJourney();
                }}
                className="w-full inline-flex items-center justify-center gap-2 bg-primary text-white hover:bg-primary-container px-6 py-3.5 rounded-full text-sm sm:text-base transition-colors min-h-[48px]"
              >
                <BookOpen className="w-5 h-5" />
                <span>Start Your Journey</span>
              </button>
            </div>
          ) : (
            <div className="bg-white border border-outline-variant rounded-lg p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-tint flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-on-surface">{user.name}</p>
                  <p className="text-xs text-on-surface-variant">
                    {user.email} ·{' '}
                    {user.isTeacher ? 'Teacher Account (Read-Only View)' : 'Student Writer'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onStartJourney}
                className="w-full inline-flex items-center justify-center gap-2 bg-primary text-white hover:bg-primary-container px-6 py-3.5 rounded-full text-sm sm:text-base transition-colors min-h-[48px]"
              >
                <BookOpen className="w-5 h-5" />
                <span>Start Your Journey</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
