import { appendRecord, readRecords, TEACHER_EMAIL } from './_lib/recordsStore';
import { getQueryParam, readJsonBody, sendJson, type NodeApiRequest, type NodeApiResponse } from './_lib/httpHelper';

export default async function handler(req: NodeApiRequest, res: NodeApiResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method === 'GET') {
    const email = getQueryParam(req, 'email').trim().toLowerCase();
    if (!email) {
      sendJson(res, 401, { error: 'UNAUTHORIZED', message: 'Sign in required.' });
      return;
    }

    const allRecords = readRecords();
    if (email === TEACHER_EMAIL.toLowerCase()) {
      sendJson(res, 200, { records: allRecords, role: 'teacher' });
      return;
    }

    const ownRecords = allRecords.filter(
      (rec) => rec.studentEmail.toLowerCase() === email
    );
    sendJson(res, 200, { records: ownRecords, role: 'student' });
    return;
  }

  if (req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const studentEmail = String(body.studentEmail || '').trim().toLowerCase();
      const studentName = String(body.studentName || '').trim();
      if (!studentEmail || !studentName) {
        sendJson(res, 400, {
          error: 'VALIDATION_ERROR',
          message: 'Student name and email are required.',
        });
        return;
      }

      const record = appendRecord(body);
      sendJson(res, 201, { record });
      return;
    } catch (err) {
      console.error('[Vercel /api/records] Unhandled error:', err);
      sendJson(res, 500, {
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Could not save your record right now.',
      });
      return;
    }
  }

  sendJson(res, 405, {
    error: 'METHOD_NOT_ALLOWED',
    message: 'Method not allowed.',
  });
}
