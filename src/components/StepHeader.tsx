import React from 'react';
import { Home, Check } from 'lucide-react';
import { ScaffoldLevel, WritingStep } from '../types';

interface StepHeaderProps {
  currentStep: WritingStep;
  level: ScaffoldLevel;
  onGoHome: () => void;
  onSelectStep: (step: WritingStep) => void;
  maxReachedStep: WritingStep;
}

const STEPS: { step: WritingStep; label: string }[] = [
  { step: 1, label: 'Plan' },
  { step: 2, label: 'Draft' },
  { step: 3, label: 'Hint' },
  { step: 4, label: 'Rewrite' },
  { step: 5, label: 'Finish' },
];

export const StepHeader: React.FC<StepHeaderProps> = ({
  currentStep,
  level,
  onGoHome,
  onSelectStep,
  maxReachedStep,
}) => {
  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 pt-5 pb-2 space-y-3">
      {/* Stitch Arena Header: Circular Home Button, Title, Level Status Badge */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onGoHome}
            aria-label="Go to Home"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white text-on-surface border border-outline-variant hover:bg-surface-container transition-colors shrink-0"
          >
            <Home className="w-5 h-5 text-primary" />
          </button>
          <div className="flex flex-col">
            <span className="font-headline text-2xl text-primary leading-none">
              Write to White!
            </span>
            <span className="text-xs text-on-surface-variant mt-0.5">
              Save Snow White · Spell Practice Arena
            </span>
          </div>
        </div>

        <span
          role="status"
          className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-primary-tint text-primary border border-outline-variant text-xs font-medium whitespace-nowrap shrink-0 tabular-nums"
        >
          Level {level} · CEFR A1
        </span>
      </div>

      {/* Stitch 5-Step Progress Card */}
      <nav
        aria-label="Writing steps"
        className="bg-white border border-outline-variant rounded-md p-2.5 grid grid-cols-5 gap-1.5 text-center"
      >
        {STEPS.map(({ step, label }) => {
          const isCurrent = currentStep === step;
          const isCompleted = step < currentStep;
          const canClick = step <= maxReachedStep;

          return (
            <button
              key={step}
              type="button"
              disabled={!canClick}
              onClick={() => canClick && onSelectStep(step)}
              className={`flex flex-col items-center gap-1 py-1 rounded-sm transition-colors ${
                canClick ? 'cursor-pointer hover:bg-surface-container-low' : 'cursor-not-allowed'
              }`}
            >
              {isCompleted ? (
                <span className="w-6 h-6 rounded-full bg-primary-tint text-primary border border-primary inline-flex items-center justify-center">
                  <Check className="w-3.5 h-3.5" />
                </span>
              ) : isCurrent ? (
                <span className="w-6 h-6 rounded-full bg-secondary text-white inline-flex items-center justify-center text-xs font-bold tabular-nums">
                  {step}
                </span>
              ) : (
                <span className="w-6 h-6 rounded-full bg-surface-container-highest text-on-surface-variant inline-flex items-center justify-center text-xs tabular-nums">
                  {step}
                </span>
              )}
              <span
                className={`text-xs ${
                  isCurrent
                    ? 'text-secondary font-bold'
                    : isCompleted
                    ? 'text-primary font-medium'
                    : 'text-on-surface-variant'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
