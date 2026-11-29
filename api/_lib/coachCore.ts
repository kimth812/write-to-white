import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export interface CoachRequestBody {
  draftText?: string;
  topicTitle?: string;
  scaffoldLevel?: number;
  hintLevel?: number;
  previousFix?: string;
  planChoices?: Record<string, string>;
}

export interface RewriteCheckBody {
  firstDraft?: string;
  rewrittenText?: string;
  previousFix?: string;
  previousQuestion?: string;
  highlightedText?: string;
}

export interface ServiceResult<T> {
  status: number;
  body: T | { error: string; message: string };
}

export function detectPersonalInfoServer(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const patterns = [
    /(?:\b01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}\b|\b\d{2,3}[-.\s]\d{3,4}[-.\s]\d{4}\b|\b\d{7,}\b|phone\s*number|call\s*me\s*at)/i,
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
    /\b(elementary\s*school|middle\s*school|high\s*school|my\s*school|go\s*to\s+[a-z\s]*school)\b|초등학교|중학교|고등학교/i,
    /\b(my\s*address|address\s*is|live\s*(?:at|on)\s+\d+|apartment\s*\d+|apt\.?\s*\d+|\d+\s+(?:street|st|road|rd|avenue|ave|gil|ro)\b)/i,
    /\b(my\s*name\s*is|my\s*real\s*name)\b/i,
    /[\uAC00-\uD7A3]/,
  ];
  return patterns.some((rx) => rx.test(trimmed));
}

function sanitizeCoachText(text: string): string {
  return text
    .replace(/\bwrong\b/gi, 'needs a small check')
    .replace(/\bbad\b/gi, 'needs a closer look')
    .replace(/\bstupid\b/gi, 'tricky')
    .replace(/\bmistakes?\b/gi, 'spots to check')
    .trim();
}

function findMatchingHighlight(draftText: string, candidate: string): string {
  const cleanCandidate = (candidate || '').trim();
  if (cleanCandidate && draftText.includes(cleanCandidate)) {
    return cleanCandidate;
  }
  const lowerDraft = draftText.toLowerCase();
  const idx = cleanCandidate ? lowerDraft.indexOf(cleanCandidate.toLowerCase()) : -1;
  if (idx >= 0) {
    return draftText.slice(idx, idx + cleanCandidate.length);
  }
  const firstSentence = draftText.split(/(?<=[.!?])\s+/)[0] || draftText;
  return firstSentence.slice(0, 80).trim();
}

function parseModelJson(rawText: string): Record<string, any> {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, any>;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as Record<string, any>;
    }
    throw new Error(`Invalid JSON from Gemini model: ${cleaned.slice(0, 160)}`);
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ExtractedError {
  status: number;
  message: string;
  retryable: boolean;
}

function extractGeminiError(error: unknown): ExtractedError {
  const errObj = error as { status?: number; code?: number | string; message?: string } | null;
  const rawMessage = errObj?.message || (error instanceof Error ? error.message : String(error));
  const numericStatus = Number(errObj?.status || (typeof errObj?.code === 'number' ? errObj.code : 0));

  const isRateLimit =
    numericStatus === 429 ||
    /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage);
  const isTransient =
    isRateLimit ||
    numericStatus === 500 ||
    numericStatus === 502 ||
    numericStatus === 503 ||
    numericStatus === 504 ||
    /UNAVAILABLE|DEADLINE_EXCEEDED|INTERNAL|ECONNRESET|ETIMEDOUT|fetch failed/i.test(rawMessage);

  return {
    status: numericStatus || 502,
    message: rawMessage,
    retryable: isTransient,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetry<T>(
  operationName: string,
  fn: () => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const info = extractGeminiError(error);
      console.error(
        `[${operationName}] Attempt ${attempt}/${maxAttempts} failed (status=${info.status}, retryable=${info.retryable}):`,
        info.message
      );
      if (!info.retryable || attempt === maxAttempts) {
        throw error;
      }
      const delayMs = 600 * attempt;
      await sleep(delayMs);
    }
  }
  throw lastError;
}

function mapErrorToServiceResult(
  operationName: string,
  error: unknown,
  defaultMessage: string
): ServiceResult<Record<string, unknown>> {
  const info = extractGeminiError(error);
  console.error(`[${operationName}] Final Gemini failure (status=${info.status}):`, error);

  if (info.status === 401 || info.status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(info.message)) {
    return {
      status: 503,
      body: {
        error: 'AI_KEY_INVALID',
        message: 'Fairy Coach AI key is invalid or not authorized. Please check GEMINI_API_KEY in server settings.',
      },
    };
  }

  if (info.status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(info.message)) {
    return {
      status: 429,
      body: {
        error: 'AI_RATE_LIMITED',
        message: 'Fairy Coach is helping many wizards right now. Please wait a few seconds and click Hint again.',
      },
    };
  }

  return {
    status: 502,
    body: {
      error: 'AI_SERVICE_ERROR',
      message: defaultMessage,
    },
  };
}

export async function runCoachHint(payload: CoachRequestBody): Promise<ServiceResult<Record<string, unknown>>> {
  const {
    draftText = '',
    topicTitle = '',
    scaffoldLevel = 1,
    hintLevel = 1,
    previousFix = '',
    planChoices = {},
  } = payload;

  const cleanDraft = String(draftText).trim();
  if (!cleanDraft) {
    return {
      status: 400,
      body: { error: 'EMPTY_DRAFT', message: 'Please write your magic spell first.' },
    };
  }

  if (detectPersonalInfoServer(cleanDraft)) {
    return {
      status: 400,
      body: {
        error: 'PERSONAL_INFO',
        message: 'Please do not write your real name, school, phone number, or address. Rewrite without them.',
      },
    };
  }

  const validHintLevel: 1 | 2 | 3 = hintLevel === 2 ? 2 : hintLevel === 3 ? 3 : 1;
  const who = String(planChoices?.who || '').trim() || 'Snow White';
  const item = String(planChoices?.item || '').trim() || 'a magic apple';
  const action = String(planChoices?.action || '').trim() || 'open the door';

  const ai = getGeminiClient();
  if (!ai) {
    console.error('[api/coach] GEMINI_API_KEY is missing or unconfigured.');
    return {
      status: 503,
      body: {
        error: 'AI_NOT_CONFIGURED',
        message: 'Fairy Coach AI is not configured on the server yet. Please set GEMINI_API_KEY and try again.',
      },
    };
  }

  try {
    const hintInstruction =
      validHintLevel === 1
        ? 'Hint Level 1: Highlight the single most important part that needs attention (priority: meaning -> missing parts -> grammar -> spelling). Give 1 specific praise, 1 simple fix pointer, and 1 easy question.'
        : validHintLevel === 2
        ? `Hint Level 2: Focus on the same point ("${previousFix || 'the highlighted part'}"). Ask a gentler, more focused guiding question so the student notices the missing word or grammar rule themselves. Never give the corrected sentence.`
        : `Hint Level 3: Focus on the same point ("${previousFix || 'the highlighted part'}"). Provide "patternExample" showing a 3-sentence pattern using ONLY the student's chosen Step 1 words ("${who}", "${item}", "${action}")—do NOT add any other characters, objects, or a 4th sentence.`;

    const systemInstruction = `You are "Fairy Coach", a friendly English writing coach for Korean elementary school students in Grades 5-6 (CEFR A1).
The theme is saving Snow White from the witch by writing 3 simple English sentences.
The student chose ONLY these 3 words/phrases in Step 1:
- Who to meet: "${who}"
- Magic item: "${item}"
- Spell change/action: "${action}"

STRICT RULES:
1. Never rewrite the student's text and NEVER show the student's corrected sentence before the final step.
2. Give ONLY ONE point to improve (priority: meaning -> missing parts -> grammar -> spelling).
3. Order: Praise (specific) -> Fix (one point) -> Question (one simple question).
4. Use warm, playful, easy English (CEFR A1), short sentences under 10 words each, and at most ONE emoji in the entire response.
5. NEVER use the words "wrong", "bad", "mistake", or "stupid". Never give scores.
6. NEVER introduce extra characters, extra magic objects, or a 4th sentence. Only reference the student's chosen Step 1 words ("${who}", "${item}", "${action}").
7. If you are unsure what the student means, set isUnsure=true, start your fix with "I'm not sure.", and tell the student to check their textbook or dictionary.
8. Provide "koreanHelp": an easy Korean translation of the praise, fix, and question (still NEVER revealing the corrected English answer!).
9. "highlightedText" MUST be an exact substring copied verbatim from the student's draft.`;

    const prompt = `Topic: "${topicTitle}"
Student Scaffolding Level: Level ${scaffoldLevel}
${hintInstruction}

Student's draft:
"""${cleanDraft}"""`;

    const response = await generateWithRetry('api/coach', () =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              highlightedText: {
                type: Type.STRING,
                description: 'Exact substring from the student draft that needs attention.',
              },
              praise: {
                type: Type.STRING,
                description: 'One short specific praise under 10 words.',
              },
              fix: {
                type: Type.STRING,
                description: 'One short sentence pointing to one area to improve without giving the answer.',
              },
              question: {
                type: Type.STRING,
                description: 'One easy guiding question under 10 words.',
              },
              patternExample: {
                type: Type.STRING,
                description: 'Only for Hint Level 3: 3-sentence pattern using ONLY the student Step 1 words.',
              },
              koreanHelp: {
                type: Type.STRING,
                description: 'Easy Korean translation of the feedback without giving the English answer.',
              },
              isUnsure: {
                type: Type.BOOLEAN,
                description: 'True if the student intent is unclear.',
              },
            },
            required: ['highlightedText', 'praise', 'fix', 'question', 'koreanHelp', 'isUnsure'],
          },
        },
      })
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      console.error('[api/coach] Gemini returned empty text.');
      return {
        status: 502,
        body: {
          error: 'AI_EMPTY_RESPONSE',
          message: 'Fairy Coach could not read your spell just now. Please try again.',
        },
      };
    }

    const parsed = parseModelJson(rawText);
    const highlightedText = findMatchingHighlight(cleanDraft, String(parsed.highlightedText || ''));

    return {
      status: 200,
      body: {
        highlightedText,
        praise: sanitizeCoachText(parsed.praise || 'Great effort on your rescue spell!'),
        fix: sanitizeCoachText(parsed.fix || 'Look closely at the highlighted part.'),
        question: sanitizeCoachText(parsed.question || 'How can you make this part clearer?'),
        patternExample:
          validHintLevel === 3
            ? sanitizeCoachText(
                parsed.patternExample ||
                  `I want to meet ${who}. I have ${item}. My spell can ${action}.`
              )
            : undefined,
        koreanHelp: parsed.koreanHelp || '잘했어요! 강조된 부분을 천천히 다시 살펴볼까요?',
        hintLevel: validHintLevel,
        isUnsure: Boolean(parsed.isUnsure),
        usedFallback: false,
      },
    };
  } catch (error) {
    return mapErrorToServiceResult(
      'api/coach',
      error,
      'Fairy Coach had trouble checking your spell right now. Please try clicking Hint again.'
    );
  }
}

export async function runRewriteCheck(payload: RewriteCheckBody): Promise<ServiceResult<Record<string, unknown>>> {
  const {
    firstDraft = '',
    rewrittenText = '',
    previousFix = '',
    previousQuestion = '',
    highlightedText = '',
  } = payload;

  const cleanRewrite = String(rewrittenText).trim();
  if (!cleanRewrite) {
    return {
      status: 400,
      body: { error: 'EMPTY_REWRITE', message: 'Please write your improved spell first.' },
    };
  }

  if (detectPersonalInfoServer(cleanRewrite)) {
    return {
      status: 400,
      body: {
        error: 'PERSONAL_INFO',
        message: 'Please do not write your real name, school, phone number, or address. Rewrite without them.',
      },
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    console.error('[api/check-rewrite] GEMINI_API_KEY is missing or unconfigured.');
    return {
      status: 503,
      body: {
        error: 'AI_NOT_CONFIGURED',
        message: 'Fairy Coach AI is not configured on the server yet. Please set GEMINI_API_KEY and try again.',
      },
    };
  }

  try {
    const response = await generateWithRetry('api/check-rewrite', () =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `First draft: "${firstDraft}"
Highlighted part: "${highlightedText}"
Coach fix hint: "${previousFix}"
Coach question: "${previousQuestion}"
Student rewrite: "${cleanRewrite}"

Did the student fix or meaningfully improve the highlighted point in their rewrite? Do NOT rewrite their sentence. Reply in JSON.`,
        config: {
          systemInstruction:
            'You are Fairy Coach for Korean elementary students (CEFR A1). Evaluate if the student fixed the pointed issue in their rewrite. Never show a corrected sentence. Never say wrong/bad/mistake. Keep message under 10 words.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              fixed: { type: Type.BOOLEAN },
              message: { type: Type.STRING },
              koreanMessage: { type: Type.STRING },
            },
            required: ['fixed', 'message', 'koreanMessage'],
          },
        },
      })
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      console.error('[api/check-rewrite] Gemini returned empty text.');
      return {
        status: 502,
        body: {
          error: 'AI_EMPTY_RESPONSE',
          message: 'Fairy Coach could not check your rewrite just now. Please try again.',
        },
      };
    }

    const parsed = parseModelJson(rawText);
    return {
      status: 200,
      body: {
        fixed: Boolean(parsed.fixed),
        message: sanitizeCoachText(
          parsed.message || (parsed.fixed ? 'Great job fixing your spell!' : 'Let us look at that part one more time.')
        ),
        koreanMessage:
          parsed.koreanMessage || (parsed.fixed ? '아주 잘 고쳤어요!' : '그 부분을 한 번 더 살펴볼까요?'),
        usedFallback: false,
      },
    };
  } catch (error) {
    return mapErrorToServiceResult(
      'api/check-rewrite',
      error,
      'Fairy Coach could not check your rewrite right now. Please try again.'
    );
  }
}
