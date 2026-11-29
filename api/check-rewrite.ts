import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export interface RewriteCheckBody {
  firstDraft?: string;
  rewrittenText?: string;
  previousFix?: string;
  previousQuestion?: string;
  highlightedText?: string;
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

function redactSensitiveText(input: string): string {
  return input
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/(?:Bearer|key|apiKey|GEMINI_API_KEY)\s*[:=]\s*[^\s"']+/gi, '[REDACTED_SECRET]')
    .slice(0, 400);
}

function logRewriteEvent(
  level: 'info' | 'error',
  details: {
    stage: string;
    httpStatus?: number;
    authAndRequestStatus: string;
    jsonParseFailed: boolean;
    responseBodyPreview?: string;
    meta?: Record<string, unknown>;
  }
) {
  const payload = {
    service: 'api/check-rewrite',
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

function extractGeminiError(error: unknown) {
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

export async function runRewriteCheck(
  payload: RewriteCheckBody
): Promise<ServiceResult<Record<string, unknown>>> {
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
      body: {
        error: 'EMPTY_REWRITE',
        stage: 'request_validation',
        message: 'Please write your improved spell first.',
      },
    };
  }

  if (detectPersonalInfoServer(cleanRewrite)) {
    return {
      status: 400,
      body: {
        error: 'PERSONAL_INFO',
        stage: 'request_validation',
        message: 'Please do not write your real name, school, phone number, or address. Rewrite without them.',
      },
    };
  }

  const { apiKey, keySource } = resolveApiKey();
  if (!apiKey) {
    logRewriteEvent('error', {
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
  const startedAt = Date.now();
  let response: Awaited<ReturnType<typeof ai.models.generateContent>>;

  try {
    let lastError: unknown;
    let succeededResponse: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        succeededResponse = await ai.models.generateContent({
          model: modelName,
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
        });
        break;
      } catch (err) {
        lastError = err;
        const info = extractGeminiError(err);
        const elapsedMs = Date.now() - startedAt;
        logRewriteEvent('error', {
          stage: 'gemini_request',
          httpStatus: info.status,
          authAndRequestStatus: 'upstream_attempt_failed',
          jsonParseFailed: false,
          responseBodyPreview: info.bodyPreview,
          meta: { attempt, retryable: info.retryable, elapsedMs, model: modelName },
        });
        if (!info.retryable || attempt === 3 || elapsedMs > 6500) {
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
      logRewriteEvent('error', {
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
      logRewriteEvent('error', {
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
      logRewriteEvent('error', {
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
          message: 'Fairy Coach is helping many wizards right now. Please wait a few seconds and try again.',
        },
      };
    }

    if (info.status === 503 || /UNAVAILABLE/i.test(info.message)) {
      logRewriteEvent('error', {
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
          message: 'Fairy Coach AI is temporarily busy right now. Please wait a few seconds and try again.',
        },
      };
    }

    logRewriteEvent('error', {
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
        message: 'Fairy Coach could not check your rewrite right now. Please try again.',
      },
    };
  }

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    logRewriteEvent('error', {
      stage: 'gemini_response',
      httpStatus: 502,
      authAndRequestStatus: 'empty_model_response',
      jsonParseFailed: false,
    });
    return {
      status: 502,
      body: {
        error: 'AI_EMPTY_RESPONSE',
        stage: 'gemini_response',
        upstreamStatus: 502,
        message: 'Fairy Coach could not check your rewrite just now. Please try again.',
      },
    };
  }

  let parsed: Record<string, any>;
  try {
    parsed = parseModelJson(rawText);
  } catch (parseErr) {
    logRewriteEvent('error', {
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
        message: 'Fairy Coach received an unreadable response format. Please try again.',
      },
    };
  }

  logRewriteEvent('info', {
    stage: 'success',
    httpStatus: 200,
    authAndRequestStatus: 'ok',
    jsonParseFailed: false,
    meta: { elapsedMs: Date.now() - startedAt },
  });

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
}

export default async function handler(req: NodeApiRequest, res: NodeApiResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, {
      error: 'METHOD_NOT_ALLOWED',
      stage: 'request_received',
      message: 'Method not allowed. Use POST for /api/check-rewrite.',
    });
    return;
  }

  let body: RewriteCheckBody;
  try {
    body = (await readJsonBody(req)) as RewriteCheckBody;
  } catch {
    sendJson(res, 400, {
      error: 'INVALID_REQUEST_BODY',
      stage: 'request_validation',
      message: 'Invalid JSON request payload.',
    });
    return;
  }

  try {
    const result = await runRewriteCheck(body);
    sendJson(res, result.status, result.body);
  } catch (err) {
    logRewriteEvent('error', {
      stage: 'error',
      httpStatus: 500,
      authAndRequestStatus: 'unhandled_server_error',
      jsonParseFailed: false,
      responseBodyPreview: err instanceof Error ? err.message : String(err),
    });
    sendJson(res, 500, {
      error: 'INTERNAL_SERVER_ERROR',
      stage: 'error',
      message: 'Could not check your rewrite right now. Please try again.',
    });
  }
}
