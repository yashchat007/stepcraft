import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { checkCompiler, executeTrace } from './tracer/executor.js';

const app = express();
const PORT = Number(process.env.PORT ?? 3001);

app.use(express.json({ limit: '256kb' }));

app.get('/api/health', async (_req, res) => {
  const compiler = await checkCompiler();
  res.json({ ok: true, compiler });
});

app.post('/api/trace', async (req, res) => {
  const body = req.body as { code?: unknown; input?: unknown; maxSteps?: unknown } | undefined;
  if (!body || typeof body.code !== 'string') {
    res.status(400).json({
      ok: false,
      error: { stage: 'parse', message: 'Missing required `code` string.' },
    });
    return;
  }

  const input = typeof body.input === 'string' ? body.input : '';
  const maxSteps = typeof body.maxSteps === 'number' ? body.maxSteps : undefined;

  const result = await executeTrace({ code: body.code, input, maxSteps });
  res.json(result);
});

// Serve built client in production
const distDir = path.join(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Stepcraft API listening on http://localhost:${PORT}`);
});
