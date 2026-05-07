import { Router } from 'express';
import { db } from './db';
import { requireAuth } from './middleware';

const router = Router();

router.post('/', requireAuth, (req, res) => {
  const { score } = req.body ?? {};
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    res.status(400).json({ error: 'score must be a number' });
    return;
  }
  const result = db
    .prepare('INSERT INTO scores (user_id, score) VALUES (?, ?)')
    .run(req.user!.id, score);
  const row = db
    .prepare('SELECT id, score, played_at FROM scores WHERE id = ?')
    .get(result.lastInsertRowid);
  res.json(row);
});

router.get('/me', requireAuth, (req, res) => {
  const scores = db
    .prepare(
      'SELECT id, score, played_at FROM scores WHERE user_id = ? ORDER BY played_at DESC LIMIT 20'
    )
    .all(req.user!.id);
  const bestRow = db
    .prepare('SELECT MAX(score) as best FROM scores WHERE user_id = ?')
    .get(req.user!.id) as { best: number | null };
  res.json({
    user: req.user,
    scores,
    best: bestRow?.best ?? null,
  });
});

export default router;
