import type { TraceRequest, TraceResponse } from '../../shared/types.js';

export async function runTrace(req: TraceRequest): Promise<TraceResponse> {
  const res = await fetch('/api/trace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `HTTP ${res.status}`);
  }
  return (await res.json()) as TraceResponse;
}
