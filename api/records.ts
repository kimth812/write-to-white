import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

export const TEACHER_EMAIL = 'kimth812@gmail.com';

export interface LearningRecordServer {
  id: string;
  date: string;
  studentName: string;
  studentEmail: string;
  topicId: string;
  topicTitle: string;
  level: 1 | 2 | 3;
  nextLevel: 1 | 2 | 3;
  hintsUsed: number;
  hintLevelsUsed: number[];
  firstDraft: string;
  finalText: string;
  studentNote: string;
}

export interface NodeApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export interface NodeApiResponse extends ServerResponse {
  status?: (code: number) => NodeApiResponse;
  json?: (data: unknown) => void;
}

const INITIAL_RECORDS: LearningRecordServer[] = [
  {
    id: 'seed-1',
    date: '2026-11-24',
    studentName: 'Minho (Sample Student A)',
    studentEmail: 'minho.student@school.edu',
    topicId: 'break-apple-curse',
    topicTitle: 'Break the Apple Curse',
    level: 1,
    nextLevel: 2,
    hintsUsed: 1,
    hintLevelsUsed: [1],
    firstDraft: 'I want meet Snow White. I have a magic apple. My spell can open the door.',
    finalText: 'I want to meet Snow White. I have a magic apple. My spell can open the door.',
    studentNote: 'I added "to" after "want" to save Snow White!',
  },
  {
    id: 'seed-2',
    date: '2026-11-25',
    studentName: 'Sora (Sample Student B)',
    studentEmail: 'sora.student@school.edu',
    topicId: 'shield-of-light',
    topicTitle: 'Shield of Light',
    level: 1,
    nextLevel: 1,
    hintsUsed: 2,
    hintLevelsUsed: [1, 2],
    firstDraft: 'I want to meet seven dwarfs. I have a wood wand. Spell make person kind.',
    finalText: 'I want to meet seven dwarfs. I have a wood wand. My spell can make person kind.',
    studentNote: 'I added "My" and "can" in the third sentence.',
  },
];

function getStoragePaths() {
  const localDir = path.resolve(process.cwd(), 'data');
  const tmpDir = '/tmp/write-to-white-data';
  const useTmp = Boolean(process.env.VERCEL);
  const dir = useTmp ? tmpDir : localDir;
  return {
    dir,
    file: path.join(dir, 'records.json'),
    fallbackDir: tmpDir,
    fallbackFile: path.join(tmpDir, 'records.json'),
  };
}

function ensureSeededFile(dir: string, file: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(INITIAL_RECORDS, null, 2), 'utf-8');
  }
}

export function readRecords(): LearningRecordServer[] {
  const { dir, file, fallbackDir, fallbackFile } = getStoragePaths();
  try {
    ensureSeededFile(dir, file);
    const raw = fs.readFileSync(file, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_RECORDS;
  } catch {
    try {
      ensureSeededFile(fallbackDir, fallbackFile);
      const raw = fs.readFileSync(fallbackFile, 'utf-8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : INITIAL_RECORDS;
    } catch {
      return INITIAL_RECORDS;
    }
  }
}

export function appendRecord(body: Record<string, unknown>): LearningRecordServer {
  const studentEmail = String(body.studentEmail || '').trim().toLowerCase();
  const studentName = String(body.studentName || '').trim();
  const hintLevelsRaw = Array.isArray(body.hintLevelsUsed) ? body.hintLevelsUsed : [];

  const newRecord: LearningRecordServer = {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: String(body.date || new Date().toISOString().slice(0, 10)),
    studentName: studentName.slice(0, 80),
    studentEmail: studentEmail.slice(0, 120),
    topicId: String(body.topicId || ''),
    topicTitle: String(body.topicTitle || ''),
    level: body.level === 2 ? 2 : body.level === 3 ? 3 : 1,
    nextLevel: body.nextLevel === 2 ? 2 : body.nextLevel === 3 ? 3 : 1,
    hintsUsed: Math.max(0, Number(body.hintsUsed || 0)),
    hintLevelsUsed: hintLevelsRaw.map((n) => Number(n)).filter((n) => !Number.isNaN(n)),
    firstDraft: String(body.firstDraft || '').slice(0, 2000),
    finalText: String(body.finalText || '').slice(0, 2000),
    studentNote: String(body.studentNote || '').slice(0, 500),
  };

  const records = readRecords();
  records.unshift(newRecord);

  const { dir, file, fallbackDir, fallbackFile } = getStoragePaths();
  try {
    ensureSeededFile(dir, file);
    fs.writeFileSync(file, JSON.stringify(records, null, 2), 'utf-8');
  } catch {
    ensureSeededFile(fallbackDir, fallbackFile);
    fs.writeFileSync(fallbackFile, JSON.stringify(records, null, 2), 'utf-8');
  }

  return newRecord;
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

function getQueryParam(req: NodeApiRequest, key: string): string {
  if (req.query && key in req.query) {
    const val = req.query[key];
    return Array.isArray(val) ? String(val[0] || '') : String(val || '');
  }
  const urlObj = new URL(req.url || '/', 'http://localhost');
  return urlObj.searchParams.get(key) || '';
}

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
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, {
        error: 'INVALID_REQUEST_BODY',
        message: 'Invalid JSON request payload.',
      });
      return;
    }

    try {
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
