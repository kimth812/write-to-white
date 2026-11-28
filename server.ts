import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const TEACHER_EMAIL = 'kimth812@gmail.com';
const DATA_DIR = path.join(__dirname, 'data');
const RECORDS_FILE = path.join(DATA_DIR, 'records.json');

interface LearningRecordServer {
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

function ensureRecordsFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(RECORDS_FILE)) {
    fs.writeFileSync(RECORDS_FILE, JSON.stringify(INITIAL_RECORDS, null, 2), 'utf-8');
  }
}

function readRecords(): LearningRecordServer[] {
  ensureRecordsFile();
  try {
    const raw = fs.readFileSync(RECORDS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRecords(records: LearningRecordServer[]) {
  ensureRecordsFile();
  fs.writeFileSync(RECORDS_FILE, JSON.stringify(records, null, 2), 'utf-8');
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

function buildFallbackHint(
  draftText: string,
  hintLevel: 1 | 2 | 3,
  planChoices: Record<string, string> = {}
) {
  const who = (planChoices.who || '').trim() || 'Snow White';
  const item = (planChoices.item || '').trim() || 'a magic apple';
  const action = (planChoices.action || '').trim() || 'open the door';

  const firstSentence = draftText.split(/(?<=[.!?])\s+/)[0]?.trim() || draftText.trim();
  const hasMissingToAfterWant =
    /\bwant\s+[a-z]+/i.test(draftText) &&
    !/\bwant\s+(?:to|a|an|the|my|magic)\b/i.test(draftText);

  if (hasMissingToAfterWant) {
    const match = draftText.match(/\bwant\s+[a-z]+/i)?.[0] || firstSentence;
    if (hintLevel === 1) {
      return {
        highlightedText: match,
        praise: 'Great! You used your chosen words well.',
        fix: 'Look closely at the word after "want".',
        question: 'What small word comes after "want"?',
        koreanHelp:
          '잘했어요! 고른 단어를 잘 넣었네요. "want" 뒤에 나오는 말을 살펴볼까요? 어떤 작은 단어가 필요할까요?',
        hintLevel,
        usedFallback: true,
      };
    }
    if (hintLevel === 2) {
      return {
        highlightedText: match,
        praise: 'Good try! Your rescue spell is clear.',
        fix: 'Check how we join "want" and "meet".',
        question: 'Can you add a 2-letter word after "want"?',
        koreanHelp:
          '좋은 시도예요! "want"와 행동을 어떻게 이어 줄까요? "want" 뒤에 두 글자 단어를 넣어 볼까요?',
        hintLevel,
        usedFallback: true,
      };
    }
    return {
      highlightedText: match,
      praise: 'You are so close to saving Snow White!',
      fix: 'Look at this pattern using your Step 1 words.',
      question: 'Can your first sentence match this pattern?',
      patternExample: `I want to meet ${who}.`,
      koreanHelp: `거의 다 왔어요! Step 1 단어만 쓴 예시("${`I want to meet ${who}.`}")를 보고 내 문장을 고쳐 볼까요?`,
      hintLevel,
      usedFallback: true,
    };
  }

  if (hintLevel === 1) {
    return {
      highlightedText: firstSentence,
      praise: 'Great job writing your rescue spell! ✨',
      fix: 'Look at your first sentence carefully.',
      question: 'Did you include all 3 words from Step 1?',
      koreanHelp:
        '백설공주를 구하는 주문을 잘 썼어요! Step 1에서 고른 세 가지 단어가 3개의 문장에 다 들어갔는지 살펴볼까요?',
      hintLevel,
      usedFallback: true,
    };
  }
  if (hintLevel === 2) {
    return {
      highlightedText: firstSentence,
      praise: 'Nice work using your Step 1 words!',
      fix: 'Check the start and ending mark of each sentence.',
      question: 'Does each of your 3 sentences end with a period?',
      koreanHelp:
        'Step 1 단어를 잘 활용했어요! 3개의 문장이 모두 대문자로 시작하고 마침표로 끝나는지 확인해 볼까요?',
      hintLevel,
      usedFallback: true,
    };
  }
  return {
    highlightedText: firstSentence,
    praise: 'Great effort on your 3-sentence spell!',
    fix: 'Check the 3-sentence pattern with your chosen words.',
    question: 'Do your 3 sentences follow this exact pattern?',
    patternExample: `I want to meet ${who}. I have ${item}. My spell can ${action}.`,
    koreanHelp:
      'Step 1에서 고른 단어들만 사용한 3문장 예시를 보고 내 주문을 다듬어 볼까요?',
    hintLevel,
    usedFallback: true,
  };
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

async function startServer() {
  const app = express();
  app.use(express.json());

  app.post('/api/coach', async (req, res) => {
    const {
      draftText = '',
      topicTitle = '',
      scaffoldLevel = 1,
      hintLevel = 1,
      previousFix = '',
      planChoices = {},
    } = req.body ?? {};

    const cleanDraft = String(draftText).trim();
    if (!cleanDraft) {
      return res.status(400).json({ error: 'EMPTY_DRAFT', message: 'Please write your magic spell first.' });
    }

    if (detectPersonalInfoServer(cleanDraft)) {
      return res.status(400).json({
        error: 'PERSONAL_INFO',
        message: 'Please do not write your real name, school, phone number, or address. Rewrite without them.',
      });
    }

    const validHintLevel: 1 | 2 | 3 = hintLevel === 2 ? 2 : hintLevel === 3 ? 3 : 1;
    const who = String(planChoices?.who || '').trim() || 'Snow White';
    const item = String(planChoices?.item || '').trim() || 'a magic apple';
    const action = String(planChoices?.action || '').trim() || 'open the door';

    const ai = getGeminiClient();
    if (!ai) {
      return res.json(buildFallbackHint(cleanDraft, validHintLevel, { who, item, action }));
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

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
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

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const highlightedText = findMatchingHighlight(cleanDraft, parsed.highlightedText);

      return res.json({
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
      });
    } catch (error) {
      console.error('Gemini /api/coach error:', error);
      return res.json(buildFallbackHint(cleanDraft, validHintLevel, { who, item, action }));
    }
  });

  app.post('/api/check-rewrite', async (req, res) => {
    const {
      firstDraft = '',
      rewrittenText = '',
      previousFix = '',
      previousQuestion = '',
      highlightedText = '',
    } = req.body ?? {};

    const cleanRewrite = String(rewrittenText).trim();
    if (!cleanRewrite) {
      return res.status(400).json({ error: 'EMPTY_REWRITE', message: 'Please write your improved spell first.' });
    }

    if (detectPersonalInfoServer(cleanRewrite)) {
      return res.status(400).json({
        error: 'PERSONAL_INFO',
        message: 'Please do not write your real name, school, phone number, or address. Rewrite without them.',
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      const changed = cleanRewrite.toLowerCase() !== String(firstDraft).trim().toLowerCase();
      return res.json({
        fixed: changed,
        message: changed
          ? 'Nice job! You improved your rescue spell!'
          : 'Try changing the highlighted part a little more.',
        koreanMessage: changed
          ? '잘했어요! 백설공주를 구할 주문을 멋지게 고쳤어요!'
          : '강조된 부분을 조금 더 고쳐 볼까요?',
        usedFallback: true,
      });
    }

    try {
      const response = await ai.models.generateContent({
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

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({
        fixed: Boolean(parsed.fixed),
        message: sanitizeCoachText(
          parsed.message || (parsed.fixed ? 'Great job fixing your spell!' : 'Let us look at that part one more time.')
        ),
        koreanMessage:
          parsed.koreanMessage || (parsed.fixed ? '아주 잘 고쳤어요!' : '그 부분을 한 번 더 살펴볼까요?'),
        usedFallback: false,
      });
    } catch (error) {
      console.error('Gemini /api/check-rewrite error:', error);
      const changed = cleanRewrite.toLowerCase() !== String(firstDraft).trim().toLowerCase();
      return res.json({
        fixed: changed,
        message: changed
          ? 'Nice work improving your rescue spell!'
          : 'Try updating the highlighted part before finishing.',
        koreanMessage: changed
          ? '마법 주문을 멋지게 다듬었어요!'
          : '마무리하기 전에 강조된 부분을 조금 고쳐 볼까요?',
        usedFallback: true,
      });
    }
  });

  app.get('/api/records', (req, res) => {
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(401).json({ error: 'Sign in required' });
    }
    const allRecords = readRecords();
    if (email === TEACHER_EMAIL.toLowerCase()) {
      return res.json({ records: allRecords, role: 'teacher' });
    }
    const ownRecords = allRecords.filter(
      (rec) => rec.studentEmail.toLowerCase() === email
    );
    return res.json({ records: ownRecords, role: 'student' });
  });

  app.post('/api/records', (req, res) => {
    const body = req.body ?? {};
    const studentEmail = String(body.studentEmail || '').trim().toLowerCase();
    const studentName = String(body.studentName || '').trim();
    if (!studentEmail || !studentName) {
      return res.status(400).json({ error: 'Student name and email are required.' });
    }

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
      hintLevelsUsed: Array.isArray(body.hintLevelsUsed) ? body.hintLevelsUsed : [],
      firstDraft: String(body.firstDraft || '').slice(0, 2000),
      finalText: String(body.finalText || '').slice(0, 2000),
      studentNote: String(body.studentNote || '').slice(0, 500),
    };

    const records = readRecords();
    records.unshift(newRecord);
    writeRecords(records);

    return res.status(201).json({ record: newRecord });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Write to White! server listening on http://localhost:${PORT}`);
  });
}

startServer();
