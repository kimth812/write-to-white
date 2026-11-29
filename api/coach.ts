import { runCoachHint, type CoachRequestBody } from './_lib/coachCore';
import { readJsonBody, sendJson, type NodeApiRequest, type NodeApiResponse } from './_lib/httpHelper';

export default async function handler(req: NodeApiRequest, res: NodeApiResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, {
      error: 'METHOD_NOT_ALLOWED',
      message: 'Method not allowed. Use POST for /api/coach.',
    });
    return;
  }

  try {
    const body = (await readJsonBody(req)) as CoachRequestBody;
    const result = await runCoachHint(body);
    sendJson(res, result.status, result.body);
  } catch (err) {
    console.error('[Vercel /api/coach] Unhandled error:', err);
    sendJson(res, 500, {
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Fairy Coach encountered an unexpected error. Please try again.',
    });
  }
}
