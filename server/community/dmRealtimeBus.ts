import type { Response } from 'express';
import { runAfterCommunityCommit } from './db';

const MAX_CONNECTIONS_PER_USER = 8;
const HEARTBEAT_MS = 25_000;

interface SseClientEntry {
  res: Response;
  heartbeat: NodeJS.Timeout;
}

const clientsByUser = new Map<string, Set<SseClientEntry>>();

function writeSseFrame(res: Response, eventName: string, data: unknown): void {
  if (res.writableEnded || res.destroyed) return;
  try {
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Client disconnected mid-write
  }
}

export function registerDmSseClient(userId: string, res: Response): void {
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId) {
    res.end();
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof (res as any).flushHeaders === 'function') {
    (res as any).flushHeaders();
  }

  let set = clientsByUser.get(cleanUserId);
  if (!set) {
    set = new Set<SseClientEntry>();
    clientsByUser.set(cleanUserId, set);
  }

  // Cap concurrent open streams per user to prevent resource exhaustion
  while (set.size >= MAX_CONNECTIONS_PER_USER) {
    const oldest = set.values().next().value as SseClientEntry | undefined;
    if (!oldest) break;
    clearInterval(oldest.heartbeat);
    set.delete(oldest);
    try {
      oldest.res.end();
    } catch {
      // ignore
    }
  }

  const heartbeat = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      cleanup();
      return;
    }
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      cleanup();
    }
  }, HEARTBEAT_MS);
  if (typeof heartbeat.unref === 'function') {
    heartbeat.unref();
  }

  const entry: SseClientEntry = { res, heartbeat };
  set.add(entry);

  const cleanup = () => {
    clearInterval(heartbeat);
    const currentSet = clientsByUser.get(cleanUserId);
    if (currentSet) {
      currentSet.delete(entry);
      if (currentSet.size === 0) {
        clientsByUser.delete(cleanUserId);
      }
    }
  };

  res.on('close', cleanup);
  res.on('error', cleanup);

  writeSseFrame(res, 'dm:connected', { ok: true, ts: new Date().toISOString() });
}

export function emitDmEvent(
  userIds: string[],
  eventName: string,
  payload: Record<string, unknown>
): void {
  const uniqueUsers = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueUsers.length === 0) return;

  runAfterCommunityCommit(() => {
    for (const uid of uniqueUsers) {
      const set = clientsByUser.get(uid);
      if (!set || set.size === 0) continue;
      for (const entry of Array.from(set)) {
        writeSseFrame(entry.res, eventName, payload);
      }
    }
  });
}

export function getActiveDmSseClientCount(): number {
  let total = 0;
  for (const set of clientsByUser.values()) {
    total += set.size;
  }
  return total;
}
