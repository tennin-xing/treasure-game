import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from './db';
import { signToken } from './middleware';

const router = Router();

const USERNAME_RE = /^[a-zA-Z0-9_]{3,32}$/;

router.post('/signup', async (req, res) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || !USERNAME_RE.test(username)) {
    res.status(400).json({ error: 'username must be 3-32 chars, letters/digits/underscore only' });
    return;
  }
  if (typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'password must be at least 6 characters' });
    return;
  }
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    res.status(409).json({ error: 'username already taken' });
    return;
  }
  const password_hash = await bcrypt.hash(password, 10);
  const result = db
    .prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
    .run(username, password_hash);
  const user = { id: Number(result.lastInsertRowid), username };
  res.json({ token: signToken(user), user });
});

router.post('/signin', async (req, res) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'username and password required' });
    return;
  }
  const row = db
    .prepare('SELECT id, username, password_hash FROM users WHERE username = ?')
    .get(username) as { id: number; username: string; password_hash: string } | undefined;
  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    res.status(401).json({ error: 'invalid credentials' });
    return;
  }
  const user = { id: row.id, username: row.username };
  res.json({ token: signToken(user), user });
});

export default router;
