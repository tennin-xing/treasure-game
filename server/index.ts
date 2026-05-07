import express from 'express';
import authRouter from './auth';
import scoresRouter from './scores';
import './db';

const app = express();
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/scores', scoresRouter);

const port = 3001;
app.listen(port, () => {
  console.log(`[server] listening on http://localhost:${port}`);
});
