import { runRewriteCheck, type RewriteCheckBody } from './_lib/coachCore';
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
      message: 'Method not allowed. Use POST for /api/check-rewrite.',
    });
    return;
  }

  try {
    const body = (await readJsonBody(req)) as RewriteCheckBody;
    const result = await runRewriteCheck(body);
    sendJson(res, result.status, result.body);
  } catch (err) {
    console.error('[Vercel /api/check-rewrite] Unhandled error:', err);
    sendJson(res, 500, {
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Could not check your rewrite right now. Please try again.',
    });
  }
}
