---
name: "Write to White! — Enchanted Storybook"
description: "A warm, playful fairy-tale design system using enchanted forest green, storybook apple red, crisp white, and light parchment beige for elementary English writing."
---

## Overview

Write to White! is an English magic-spell writing web app for Korean elementary students (Grades 5–6, CEFR A1) where learners practice writing 2–3 simple sentences to rescue Snow White from the Evil Queen. The design pairs a warm, storybook-illustrated **Tactile & Playful** aesthetic with clear, low-clutter hierarchy so young learners stay focused on one writing step at a time.

- **Brand Personality:** Encouraging, magical, clear, and age-appropriate—never intimidating or cluttered.
- **Target Audience:** Elementary school students (ages 11–12) on smartphones and laptops.
- **Emotional Response:** Curiosity and confidence—like opening a friendly fairy-tale spellbook.

## Colors

The palette draws directly from the Snow White rescue theme: **Enchanted Forest Green** (`primary`) anchors primary actions and progress, **Storybook Apple Red** (`secondary`) highlights magic spell accents, warnings, and key badges, **Pure White** (`surface-container-lowest`) elevates writing cards and inputs, and **Warm Light Beige** (`surface`, `surface-container-low`) creates a gentle, paper-like reading canvas.

- **Primary (Forest Green):** Main CTAs ("Start Your Journey", "Next"), active step indicators, and positive level badges.
- **Secondary (Storybook Red):** Magic apple accents, rescue quest highlights, and attention callouts.
- **Surface (Light Beige & Crisp White):** Warm beige page canvas with pure white cards for writing boxes, spell cards, and AI coach feedback.

```yaml
colors:
  primary: "#004626"
  on-primary: "#FFFFFF"
  primary-container: "#1F5E3B"
  on-primary-container: "#95D5A9"
  primary-tint: "#EAF3E9"
  secondary: "#B51A1E"
  on-secondary: "#FFFFFF"
  secondary-container: "#D93633"
  on-secondary-container: "#FFFBFF"
  secondary-tint: "#FFEDEA"
  tertiary: "#652931"
  on-tertiary: "#FFFFFF"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#93000A"
  background: "#FEF9EF"
  on-background: "#1D1C16"
  surface: "#FEF9EF"
  surface-dim: "#DEDAD0"
  surface-bright: "#FEF9EF"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#F8F3E9"
  surface-container: "#F2EDE3"
  surface-container-high: "#ECE8DE"
  surface-container-highest: "#E7E2D8"
  on-surface: "#1D1C16"
  surface-variant: "#DCE5DB"
  on-surface-variant: "#404942"
  outline: "#707971"
  outline-variant: "#C0C9BF"
```

## Typography

**Boogaloo** brings friendly, storybook-title character to headings and quest banners, while **Capriola** provides a rounded, open-counter sans-serif for clear A1 English sentences, hints, and buttons. **Courier Prime** is reserved for spell-check highlights and learning record timestamps.

```yaml
typography:
  display-lg:
    fontFamily: "Boogaloo"
    fontSize: 40px
    fontWeight: 400
    lineHeight: 44px
    letterSpacing: 0px
  display-lg-mobile:
    fontFamily: "Boogaloo"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Boogaloo"
    fontSize: 30px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Boogaloo"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 30px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Capriola"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Capriola"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Capriola"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Capriola"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Capriola"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Capriola"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Courier Prime"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The layout uses a **Fluid Single-Column** structure on mobile (`390px`, `16px` page margins) and a **Centered Max-Width** container (`max-w-lg` / `max-w-3xl`) on laptops so the 5-step writing flow stays focused. A strict `4px` / `8px` spacing rhythm keeps controls generously spaced for young fingers.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy relies on **Tonal Layering** and crisp **Low-Contrast Outlines** (`outline-variant` `#C0C9BF`) rather than heavy drop shadows. Primary writing areas sit on pure white (`surface-container-lowest`) against the warm light beige (`surface`) background, with subtle tinted containers (`primary-tint`, `secondary-tint`) for coach hints and privacy notices.

## Shapes

Generous, friendly rounded corners echo storybook cards and tactile buttons.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Motion is gentle and responsive. Button presses and step transitions feel crisp without distracting young learners while they write.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, encouraging, and simple (CEFR A1). Short sentences under 10 words, never harsh or critical.
- **Capitalisation:** Sentence case for body copy and prompts; Title Case for screen titles and primary action buttons ("Start Your Journey", "Step 1 · Plan").
- **Terminology:** Always use "magic spell" (not "essay" or "assignment"), "Fairy Coach" (not "AI bot"), and "Save Snow White" (matching the rescue theme).
- **Button and action labels:** Clear verb phrases ("Start Your Journey", "Sign in with Google", "Next Step", "Back").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Alert** → `@components/alert.html` — `alert-info`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
