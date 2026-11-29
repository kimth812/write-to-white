import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { runCoachHint } from './api/coach';
import { runRewriteCheck } from './api/check-rewrite';
import { appendRecord, readRecords, TEACHER_EMAIL } from './api/records';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.post('/api/coach', async (req, res) => {
    try {
      const result = await runCoachHint(req.body ?? {});
      return res.status(result.status).json(result.body);
    } catch (error) {
      console.error('[Express /api/coach] Unhandled error:', error);
      return res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Fairy Coach encountered an unexpected error. Please try again.',
      });
    }
  });

  app.post('/api/check-rewrite', async (req, res) => {
    try {
      const result = await runRewriteCheck(req.body ?? {});
      return res.status(result.status).json(result.body);
    } catch (error) {
      console.error('[Express /api/check-rewrite] Unhandled error:', error);
      return res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Could not check your rewrite right now. Please try again.',
      });
    }
  });

  app.get('/api/records', (req, res) => {
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Sign in required.' });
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
    try {
      const body = req.body ?? {};
      const studentEmail = String(body.studentEmail || '').trim().toLowerCase();
      const studentName = String(body.studentName || '').trim();
      if (!studentEmail || !studentName) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Student name and email are required.',
        });
      }

      const newRecord = appendRecord(body);
      return res.status(201).json({ record: newRecord });
    } catch (error) {
      console.error('[Express /api/records] Unhandled error:', error);
      return res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Could not save your record right now.',
      });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: 'API endpoint not found.',
    });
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
