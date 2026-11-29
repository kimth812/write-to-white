import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export interface CoachRequestBody {
  draftText?: string;
  topicTitle?: string;
  scaffoldLevel?: number;
  hintLevel?: number;
  previousFix?: string;
  planChoices?: Record<string, string>;
}

export interface NodeApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export interface NodeApiResponse extends ServerResponse {
  status?: (code: number) => NodeApiResponse;
  json?: (data: unknown) => void;
}

export interface ServiceResult<T> {
  status: number;
  body: T | {
    error: string;
    message: string;
    stage?: string;
    upstreamStatus?: number;
  };
}

type LogStage =
  | 'request_received'
  | 'request_validation'
  | 'env_check'
  | 'gemini_request'
  | 'gemini_response'
  | 'json_parse'
  | 'success'
  | 'error';

function redactSensitiveText(input: string): string {
  return input
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/(?:Bearer|key|apiKey|GEMINI_API_KEY)\s*[:=]\s*[^\s"']+/gi, '[REDACTED_SECRET]')
    .slice(0, 400);
}

function logCoachEvent(
  level: 'info' | 'error',
  details: {
    stage: LogStage;
    httpStatus?: number;
    authAndRequestStatus: string;
    jsonParseFailed: boolean;
    responseBodyPreview?: string;
    meta?: Record<string, unknown>;
  }
) {
  const payload = {
    service: 'api/coach',
    timestamp: new Date().toISOString(),
    ...details,
    responseBodyPreview: details.responseBodyPreview
      ? redactSensitiveText(details.responseBodyPreview)
      : undefined,
  };
  if (level === 'error') {
    console.error(JSON.stringify(payload));
  } else {
    console.log(JSON.stringify(payload));
  }
}

function sendJson(res: NodeApiResponse, statusCode: number, data: unknown) {
  if (typeof res.status === 'function') {
    const target = res.status(statusCode);
    if (typeof target?.json === 'function') {
      target.json(data);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

async function readJsonBody(req: NodeApiRequest): Promise<Record<string, unknown>> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return req.body.trim() ? (JSON.parse(req.body) as Record<string, unknown>) : {};
    }
    if (typeof req.body === 'object' && req.body !== null) {
      return req.body as Record<string, unknown>;
    }
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function detectPersonalInfoServer(text: string): boolean {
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

function resolveApiKey(): { apiKey: string | null; keySource: string } {
  const candidates: Array<[string, string | undefined]> = [
    ['GEMINI_API_KEY', process.env.GEMINI_API_KEY],
    ['GOOGLE_API_KEY', process.env.GOOGLE_API_KEY],
  ];
  for (const [name, value] of candidates) {
    const trimmed = (value || '').trim();
    if (trimmed && trimmed !== 'MY_GEMINI_API_KEY') {
      return { apiKey: trimmed, keySource: name };
    }
  }
  return { apiKey: null, keySource: 'NONE' };
}

interface ExtractedError {
  status: number;
  message: string;
  bodyPreview: string;
  retryable: boolean;
}

function extractGeminiError(error: unknown): ExtractedError {
  const errObj = error as {
    status?: number;
    code?: number | string;
    message?: string;
    response?: { status?: number; body?: unknown };
  } | null;
  const rawMessage = errObj?.message || (error instanceof Error ? error.message : String(error));
  const numericStatus = Number(
    errObj?.status || errObj?.response?.status || (typeof errObj?.code === 'number' ? errObj.code : 0)
  );

  const isRateLimit =
    numericStatus === 429 || /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage);
  const isTransient =
    isRateLimit ||
    numericStatus === 500 ||
    numericStatus === 502 ||
    numericStatus === 503 ||
    numericStatus === 504 ||
    /UNAVAILABLE|DEADLINE_EXCEEDED|INTERNAL|ECONNRESET|ETIMEDOUT|fetch failed/i.test(rawMessage);

  const bodyPreview = errObj?.response?.body
    ? typeof errObj.response.body === 'string'
      ? errObj.response.body
      : JSON.stringify(errObj.response.body)
    : rawMessage;

  return {
    status: numericStatus || 502,
    message: rawMessage,
    bodyPreview,
    retryable: isTransient,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runCoachHint(
  payload: CoachRequestBody
): Promise<ServiceResult<Record<string, unknown>>> {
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
    logCoachEvent('error', {
      stage: 'request_validation',
      httpStatus: 400,
      authAndRequestStatus: 'validation_empty_draft',
      jsonParseFailed: false,
    });
    return {
      status: 400,
      body: {
        error: 'EMPTY_DRAFT',
        stage: 'request_validation',
        message: 'Please write your magic spell first.',
      },
    };
  }

  if (detectPersonalInfoServer(cleanDraft)) {
    logCoachEvent('error', {
      stage: 'request_validation',
      httpStatus: 400,
      authAndRequestStatus: 'validation_personal_info',
      jsonParseFailed: false,
    });
    return {
      status: 400,
      body: {
        error: 'PERSONAL_INFO',
        stage: 'request_validation',
        message: 'Please do not write your real name, school, phone number, or address. Rewrite without them.',
      },
    };
  }

  const validHintLevel: 1 | 2 | 3 = hintLevel === 2 ? 2 : hintLevel === 3 ? 3 : 1;
  const who = String(planChoices?.who || '').trim() || 'Snow White';
  const item = String(planChoices?.item || '').trim() || 'a magic apple';
  const action = String(planChoices?.action || '').trim() || 'open the door';

  const { apiKey, keySource } = resolveApiKey();
  if (!apiKey) {
    logCoachEvent('error', {
      stage: 'env_check',
      httpStatus: 503,
      authAndRequestStatus: 'missing_api_key',
      jsonParseFailed: false,
      meta: { keySource, isVercel: Boolean(process.env.VERCEL) },
    });
    return {
      status: 503,
      body: {
        error: 'AI_NOT_CONFIGURED',
        stage: 'env_check',
        upstreamStatus: 503,
        message: 'Fairy Coach AI is not configured on the server yet. Please set GEMINI_API_KEY in Vercel environment variables.',
      },
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const modelName = 'gemini-4-hydrogen';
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

  const startedAt = Date.now();
  let response: Awaited<ReturnType<typeof ai.models.generateContent>>;

  try {
    const maxAttempts = 3;
    let lastError: unknown;
    let succeededResponse: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        logCoachEvent('info', {
          stage: 'gemini_request',
          authAndRequestStatus: 'sending',
          jsonParseFailed: false,
          meta: { attempt, model: modelName, keySource, hintLevel: validHintLevel },
        });

        succeededResponse = await ai.models.generateContent({
          model: modelName,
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
        });
        break;
      } catch (err) {
        lastError = err;
        const info = extractGeminiError(err);
        const elapsedMs = Date.now() - startedAt;
        logCoachEvent('error', {
          stage: 'gemini_request',
          httpStatus: info.status,
          authAndRequestStatus: 'upstream_attempt_failed',
          jsonParseFailed: false,
          responseBodyPreview: info.bodyPreview,
          meta: { attempt, retryable: info.retryable, elapsedMs, model: modelName },
        });
        if (!info.retryable || attempt === maxAttempts || elapsedMs > 6500) {
          throw err;
        }
        await sleep(450 * attempt);
      }
    }

    if (!succeededResponse) {
      throw lastError || new Error('Empty Gemini response object.');
    }
    response = succeededResponse;
  } catch (error) {
    const info = extractGeminiError(error);

    if (
      info.status === 401 ||
      info.status === 403 ||
      /API_KEY_INVALID|PERMISSION_DENIED|API key not valid/i.test(info.message)
    ) {
      logCoachEvent('error', {
        stage: 'gemini_request',
        httpStatus: info.status,
        authAndRequestStatus: 'auth_failed',
        jsonParseFailed: false,
        responseBodyPreview: info.bodyPreview,
        meta: { keySource, model: modelName },
      });
      return {
        status: 503,
        body: {
          error: 'AI_KEY_INVALID',
          stage: 'gemini_request',
          upstreamStatus: info.status,
          message: 'Fairy Coach AI authentication failed. Please check GEMINI_API_KEY in server environment variables.',
        },
      };
    }

    if (info.status === 404 || /NOT_FOUND|is not found for API version/i.test(info.message)) {
      logCoachEvent('error', {
        stage: 'gemini_request',
        httpStatus: 404,
        authAndRequestStatus: 'model_not_found',
        jsonParseFailed: false,
        responseBodyPreview: info.bodyPreview,
        meta: { keySource, model: modelName },
      });
      return {
        status: 502,
        body: {
          error: 'AI_MODEL_NOT_FOUND',
          stage: 'gemini_request',
          upstreamStatus: 404,
          message: `The configured AI model (${modelName}) is unavailable for this API key or endpoint.`,
        },
      };
    }

    if (info.status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(info.message)) {
      logCoachEvent('error', {
        stage: 'gemini_request',
        httpStatus: 429,
        authAndRequestStatus: 'rate_limited',
        jsonParseFailed: false,
        responseBodyPreview: info.bodyPreview,
        meta: { keySource, model: modelName },
      });
      return {
        status: 429,
        body: {
          error: 'AI_RATE_LIMITED',
          stage: 'gemini_request',
          upstreamStatus: 429,
          message: 'Fairy Coach is helping many wizards right now. Please wait a few seconds and click Hint again.',
        },
      };
    }

    if (info.status === 503 || /UNAVAILABLE/i.test(info.message)) {
      logCoachEvent('error', {
        stage: 'gemini_request',
        httpStatus: 503,
        authAndRequestStatus: 'upstream_unavailable',
        jsonParseFailed: false,
        responseBodyPreview: info.bodyPreview,
        meta: { keySource, model: modelName },
      });
      return {
        status: 503,
        body: {
          error: 'AI_UPSTREAM_UNAVAILABLE',
          stage: 'gemini_request',
          upstreamStatus: 503,
          message: 'Fairy Coach AI is temporarily busy right now. Please wait a few seconds and click Hint again.',
        },
      };
    }

    logCoachEvent('error', {
      stage: 'gemini_request',
      httpStatus: info.status,
      authAndRequestStatus: 'upstream_request_failed',
      jsonParseFailed: false,
      responseBodyPreview: info.bodyPreview,
      meta: { keySource, model: modelName },
    });
    return {
      status: 502,
      body: {
        error: 'AI_SERVICE_ERROR',
        stage: 'gemini_request',
        upstreamStatus: info.status,
        message: 'Fairy Coach had trouble checking your spell right now. Please try clicking Hint again.',
      },
    };
  }

  const rawText = (response.text ?? '').trim();
  const finishReason = response.candidates?.[0]?.finishReason;
  if (!rawText) {
    logCoachEvent('error', {
      stage: 'gemini_response',
      httpStatus: 502,
      authAndRequestStatus: 'empty_model_response',
      jsonParseFailed: false,
      responseBodyPreview: JSON.stringify({ finishReason, candidates: response.candidates?.length || 0 }),
    });
    return {
      status: 502,
      body: {
        error: 'AI_EMPTY_RESPONSE',
        stage: 'gemini_response',
        upstreamStatus: 502,
        message: 'Fairy Coach could not read your spell just now. Please try again.',
      },
    };
  }

  let parsed: Record<string, any>;
  try {
    parsed = parseModelJson(rawText);
  } catch (parseErr) {
    logCoachEvent('error', {
      stage: 'json_parse',
      httpStatus: 502,
      authAndRequestStatus: 'ok_upstream_invalid_json',
      jsonParseFailed: true,
      responseBodyPreview: rawText,
      meta: { parseError: parseErr instanceof Error ? parseErr.message : String(parseErr) },
    });
    return {
      status: 502,
      body: {
        error: 'AI_INVALID_JSON',
        stage: 'json_parse',
        upstreamStatus: 502,
        message: 'Fairy Coach received an unreadable response format. Please try clicking Hint again.',
      },
    };
  }

  const highlightedText = findMatchingHighlight(cleanDraft, String(parsed.highlightedText || ''));

  logCoachEvent('info', {
    stage: 'success',
    httpStatus: 200,
    authAndRequestStatus: 'ok',
    jsonParseFailed: false,
    meta: { hintLevel: validHintLevel, elapsedMs: Date.now() - startedAt },
  });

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
}

export default async function handler(req: NodeApiRequest, res: NodeApiResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    logCoachEvent('error', {
      stage: 'request_received',
      httpStatus: 405,
      authAndRequestStatus: 'method_not_allowed',
      jsonParseFailed: false,
      meta: { method: req.method },
    });
    sendJson(res, 405, {
      error: 'METHOD_NOT_ALLOWED',
      stage: 'request_received',
      message: 'Method not allowed. Use POST for /api/coach.',
    });
    return;
  }

  let body: CoachRequestBody;
  try {
    body = (await readJsonBody(req)) as CoachRequestBody;
  } catch (err) {
    logCoachEvent('error', {
      stage: 'request_validation',
      httpStatus: 400,
      authAndRequestStatus: 'invalid_request_json',
      jsonParseFailed: true,
      responseBodyPreview: err instanceof Error ? err.message : String(err),
    });
    sendJson(res, 400, {
      error: 'INVALID_REQUEST_BODY',
      stage: 'request_validation',
      message: 'Invalid JSON request payload.',
    });
    return;
  }

  try {
    const result = await runCoachHint(body);
    sendJson(res, result.status, result.body);
  } catch (err) {
    logCoachEvent('error', {
      stage: 'error',
      httpStatus: 500,
      authAndRequestStatus: 'unhandled_server_error',
      jsonParseFailed: false,
      responseBodyPreview: err instanceof Error ? err.message : String(err),
    });
    sendJson(res, 500, {
      error: 'INTERNAL_SERVER_ERROR',
      stage: 'error',
      message: 'Fairy Coach encountered an unexpected error. Please try again.',
    });
  }
}
