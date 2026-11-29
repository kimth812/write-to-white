export class ApiRequestError extends Error {
  status: number;
  code?: string;
  details?: string;

  constructor(message: string, status: number, code?: string, details?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options?.headers || {}),
      },
    });
  } catch (networkErr) {
    console.error('[API Client] Network error while calling', url, networkErr);
    throw new ApiRequestError(
      'Could not connect to the server. Please check your internet connection and try again.',
      0,
      'NETWORK_ERROR'
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const rawText = await response.text();
  const trimmed = rawText.trim();

  let parsed: unknown = null;
  const looksLikeJson =
    contentType.toLowerCase().includes('application/json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (looksLikeJson && trimmed.length > 0) {
    try {
      parsed = JSON.parse(trimmed);
    } catch (parseErr) {
      console.error('[API Client] Failed to parse JSON response', {
        url,
        status: response.status,
        statusText: response.statusText,
        contentType,
        bodyPreview: rawText.slice(0, 300),
        parseErr,
      });
      throw new ApiRequestError(
        'Fairy Coach received an unexpected response from the server. Please try again.',
        response.status,
        'INVALID_JSON',
        rawText.slice(0, 300)
      );
    }
  } else if (trimmed.length > 0) {
    console.error('[API Client] Non-JSON response received', {
      url,
      status: response.status,
      statusText: response.statusText,
      contentType,
      bodyPreview: rawText.slice(0, 300),
    });
  }

  if (!response.ok || parsed === null) {
    const serverPayload =
      parsed && typeof parsed === 'object'
        ? (parsed as {
            error?: string;
            message?: string;
            stage?: string;
            upstreamStatus?: number;
          })
        : null;

    console.error('[API Client] Request failed', {
      url,
      status: response.status,
      statusText: response.statusText,
      contentType,
      serverError: serverPayload?.error,
      stage: serverPayload?.stage,
      upstreamStatus: serverPayload?.upstreamStatus,
      bodyPreview: rawText.slice(0, 300),
    });

    const userMessage =
      serverPayload?.message ||
      (response.status === 404
        ? 'The Fairy Coach API could not be found on this deployment. Please check the server setup.'
        : response.status === 503
        ? 'Fairy Coach AI is not ready yet. Please check the server API key settings.'
        : response.status === 504
        ? 'Fairy Coach took too long to answer on the server. Please try clicking Hint again.'
        : response.status === 500
        ? 'The Fairy Coach server function encountered a runtime error. Check Vercel function logs for details.'
        : 'Fairy Coach could not answer right now. Please try again in a moment.');

    throw new ApiRequestError(
      userMessage,
      response.status,
      serverPayload?.error,
      rawText.slice(0, 300)
    );
  }

  return parsed as T;
}
