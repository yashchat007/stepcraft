import type { IncomingMessage, ServerResponse } from 'node:http';
import { executeTrace } from '../server/tracer/executor.js';
import { executeTraceInSandbox } from '../server/tracer/sandboxExecutor.js';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status(code: number): VercelResponse;
  json(body: unknown): void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: { stage: 'parse', message: 'Method not allowed' } });
    return;
  }

  let body = req.body as { code?: unknown; input?: unknown; maxSteps?: unknown } | string | undefined;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body) as { code?: unknown; input?: unknown; maxSteps?: unknown };
    } catch {
      res.status(400).json({ ok: false, error: { stage: 'parse', message: 'Invalid JSON body.' } });
      return;
    }
  }

  if (!body || typeof body.code !== 'string') {
    res.status(400).json({
      ok: false,
      error: { stage: 'parse', message: 'Missing required `code` string.' },
    });
    return;
  }

  const input = typeof body.input === 'string' ? body.input : '';
  const maxSteps = typeof body.maxSteps === 'number' ? body.maxSteps : undefined;

  try {
    const result = process.env.VERCEL
      ? await executeTraceInSandbox({ code: body.code, input, maxSteps })
      : await executeTrace({ code: body.code, input, maxSteps });
    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({
      ok: false,
      steps: [],
      stdout: '',
      returnValue: null,
      truncated: false,
      maxSteps: maxSteps ?? 300,
      mode: 'solution',
      compileTimeMs: 0,
      runTimeMs: 0,
      error: {
        stage: 'runtime',
        message: err instanceof Error ? err.message : 'Sandbox execution failed.',
      },
    });
  }
}
