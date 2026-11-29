import fs from 'node:fs';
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
