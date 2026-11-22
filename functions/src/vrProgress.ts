/**
 * vrProgress.ts — Quest 플레이 기록 수신(syncVrProgress) + 홈페이지 My Page 조회(getMyVrRecords)
 *
 * 저장 기준: Meta org-scoped ID (홈페이지 Meta 연동이 저장하는 users/{uid}.metaUserId 와 같은 값)
 *   vr_app_users/{appScopedId}                 app-scoped → org-scoped 변환 캐시 (서버 전용)
 *   vr_members/{orgScopedId}                   회원 요약: 마지막 활동, 마지막 콘텐츠, 누적 횟수, 구매 확인 캐시
 *   vr_members/{orgScopedId}/content/{id}      콘텐츠별: 연습 횟수, Contest 횟수·최고점·최근 10개
 *   vr_members/{orgScopedId}/progressEvents/{eventId}   중복 수신 방지
 * 홈페이지 연동 여부와 관계없이 모든 Quest 사용자 기록을 저장한다 (연동하면 지난 기록도 보인다).
 * 구매 정보는 클라이언트 보고를 쓰지 않고 조회할 때 Meta verify_entitlement 로 직접 확인한다.
 */
import type { Request, Response } from 'express';
import { VR_PACKAGES, findContent, purchasableSkus } from './vrCatalog';

// ── 의존성 (테스트에서 가짜로 교체) ─────────────────────────────────────────
export interface DocSnap { exists: boolean; data(): Record<string, any> | undefined; id: string }
export interface DocRef { path: string; id: string; get(): Promise<DocSnap>; set(data: Record<string, any>, opts?: { merge?: boolean }): Promise<unknown> }
export interface Tx {
  get(ref: DocRef): Promise<DocSnap>;
  set(ref: DocRef, data: Record<string, any>, opts?: { merge?: boolean }): unknown;
}
export interface Db {
  doc(path: string): DocRef;
  listDocs(collectionPath: string): Promise<DocSnap[]>;
  runTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}
export interface VrDeps {
  db: Db;
  now(): number;
  timestamp(ms: number): unknown;                 // Firestore Timestamp (관리자 화면 호환용)
  verifyProof(appScopedId: string, nonce: string): Promise<boolean>;
  getOrgScopedId(appScopedId: string): Promise<string>;
  verifyEntitlement(appScopedId: string, sku: string): Promise<boolean>;
  verifyIdToken(idToken: string): Promise<string>; // → Firebase uid
  log?(event: Record<string, unknown>): void;
}

// ── 상수 ─────────────────────────────────────────────────────────────────
const MAX_EVENTS = 50;
const MAX_SCORE = 10_000_000;
const RECENT_LIMIT = 10;
const PAST_LIMIT_MS = 180 * 24 * 3600 * 1000;       // 이보다 오래된 기기 시각은 서버 시각으로 대체
const FUTURE_LIMIT_MS = 10 * 60 * 1000;
const ENTITLEMENT_CACHE_MS = 10 * 60 * 1000;
const ENTITLEMENT_REFRESH_MIN_MS = 60 * 1000;
const ENTITLEMENT_CONCURRENCY = 8;

const ALLOWED_ORIGINS = ['https://stepmaster.io', 'https://www.stepmaster.io', 'http://localhost:8080', 'http://127.0.0.1:8080'];
const PREVIEW_ORIGIN = /^https:\/\/vr-stepmaster(--[a-z0-9-]+)?\.(web\.app|firebaseapp\.com)$/;

export const EVENT_TYPES = ['practice_completed', 'contest_score', 'session_start'] as const;
type EventType = typeof EVENT_TYPES[number];

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function sendJson(res: Response, status: number, body: Record<string, unknown>): void {
  res.set('Cache-Control', 'no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  res.status(status).json(body);
}

function parseBody(req: Request): Record<string, any> {
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  if (rawBody && rawBody.length > 256 * 1024) throw new HttpError(413, 'payload-too-large');
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body as Record<string, any>;
  const raw = typeof req.body === 'string' ? req.body : rawBody?.toString('utf8');
  if (!raw) throw new HttpError(400, 'invalid-json');
  try { return JSON.parse(raw); } catch { throw new HttpError(400, 'invalid-json'); }
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. syncVrProgress — Quest → 서버
// ═══════════════════════════════════════════════════════════════════════════
interface CleanEvent {
  eventId: string;
  eventType: EventType;
  contentId: string;
  score: number;
  metaBestScore: number;
  occurredAtMs: number;
  clockAdjusted: boolean;
}

export function validateEvent(raw: any, nowMs: number): { ok: true; event: CleanEvent } | { ok: false; eventId: string; reason: string } {
  const eventId = typeof raw?.eventId === 'string' ? raw.eventId.trim() : '';
  if (!/^[a-f0-9]{32}$/i.test(eventId)) return { ok: false, eventId, reason: 'invalid-event-id' };
  const eventType = raw.eventType as EventType;
  if (!EVENT_TYPES.includes(eventType)) return { ok: false, eventId, reason: 'invalid-event-type' };

  const contentId = typeof raw.contentId === 'string' ? raw.contentId.trim() : '';
  let score = 0;
  let metaBestScore = 0;
  if (eventType !== 'session_start') {
    const found = findContent(contentId);
    if (!found) return { ok: false, eventId, reason: 'unknown-content' };
    if (eventType === 'practice_completed' && !found.content.practice) return { ok: false, eventId, reason: 'not-tracked' };
    if (eventType === 'contest_score') {
      if (!found.content.contest) return { ok: false, eventId, reason: 'not-tracked' };
      score = Number(raw.score);
      if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) return { ok: false, eventId, reason: 'invalid-score' };
      const mb = Number(raw.metaBestScore ?? 0);
      metaBestScore = Number.isInteger(mb) && mb > 0 && mb <= MAX_SCORE ? mb : 0;
    }
  }

  let occurredAtMs = Number(raw.occurredAtMs);
  let clockAdjusted = false;
  if (!Number.isFinite(occurredAtMs) || occurredAtMs < nowMs - PAST_LIMIT_MS || occurredAtMs > nowMs + FUTURE_LIMIT_MS) {
    occurredAtMs = nowMs;
    clockAdjusted = true;
  }
  return { ok: true, event: { eventId: eventId.toLowerCase(), eventType, contentId, score, metaBestScore, occurredAtMs: Math.trunc(occurredAtMs), clockAdjusted } };
}

async function resolveOrgScopedId(deps: VrDeps, appScopedId: string): Promise<string> {
  const ref = deps.db.doc(`vr_app_users/${appScopedId}`);
  const snap = await ref.get();
  const cached = snap.exists ? String(snap.data()?.orgScopedId ?? '') : '';
  if (/^\d{1,32}$/.test(cached)) return cached;
  const orgScopedId = await deps.getOrgScopedId(appScopedId);
  if (!/^\d{1,32}$/.test(orgScopedId)) throw new HttpError(503, 'org-scoped-id-unavailable');
  await ref.set({ orgScopedId, updatedAtMs: deps.now() }, { merge: true });
  return orgScopedId;
}

async function applyEvent(deps: VrDeps, orgScopedId: string, appScopedId: string, ev: CleanEvent,
  client: { versionCode: number; appVersion: string }): Promise<'accepted' | 'duplicate'> {
  const db = deps.db;
  const memberRef = db.doc(`vr_members/${orgScopedId}`);
  const eventRef = db.doc(`vr_members/${orgScopedId}/progressEvents/${ev.eventId}`);
  const contentRef = ev.eventType === 'session_start' ? null : db.doc(`vr_members/${orgScopedId}/content/${ev.contentId}`);
  const nowMs = deps.now();

  return db.runTransaction(async (tx) => {
    const [eventSnap, memberSnap, contentSnap] = await Promise.all([
      tx.get(eventRef), tx.get(memberRef), contentRef ? tx.get(contentRef) : Promise.resolve(null),
    ]);
    if (eventSnap.exists) return 'duplicate';

    const member = memberSnap.data() ?? {};
    const memberUpdate: Record<string, any> = {
      metaUserId: orgScopedId,
      orgScopedId,
      appScopedUserId: appScopedId,
      source: 'meta-quest',
      progressUpdatedAtMs: nowMs,
    };
    if (!memberSnap.exists) { memberUpdate.firstSeenAt = deps.timestamp(ev.occurredAtMs); memberUpdate.firstSeenAtMs = ev.occurredAtMs; }
    if (client.versionCode > 0) memberUpdate.versionCode = client.versionCode;
    if (client.appVersion) memberUpdate.appVersion = client.appVersion;

    const prevActivity = Number(member.lastActivityAtMs) || 0;
    if (ev.occurredAtMs >= prevActivity) {
      memberUpdate.lastActivityAtMs = ev.occurredAtMs;
      memberUpdate.lastActivityAt = deps.timestamp(ev.occurredAtMs);
      memberUpdate.lastActivityType = ev.eventType;
      // 관리자 VR 회원 탭과 같은 필드 이름
      memberUpdate.lastSeenAt = deps.timestamp(ev.occurredAtMs);
    }

    if (ev.eventType === 'session_start') {
      memberUpdate.appLaunchCount = (Number(member.appLaunchCount) || 0) + 1;
    } else {
      const found = findContent(ev.contentId)!;
      const prevContentAt = Number(member.lastContentAtMs) || 0;
      if (ev.occurredAtMs >= prevContentAt) {
        memberUpdate.lastContentId = ev.contentId;
        memberUpdate.lastContentAtMs = ev.occurredAtMs;
      }
      const record = contentSnap?.data() ?? {};
      const contentUpdate: Record<string, any> = {
        contentId: ev.contentId,
        packageTag: found.pkg.packageTag,
        updatedAtMs: nowMs,
      };
      const prevPlayed = Number(record.lastPlayedAtMs) || 0;
      if (ev.occurredAtMs >= prevPlayed) contentUpdate.lastPlayedAtMs = ev.occurredAtMs;

      if (ev.eventType === 'practice_completed') {
        contentUpdate.practiceCount = (Number(record.practiceCount) || 0) + 1;
        if (ev.occurredAtMs >= (Number(record.lastPracticedAtMs) || 0)) contentUpdate.lastPracticedAtMs = ev.occurredAtMs;
        memberUpdate.totalPracticeCount = (Number(member.totalPracticeCount) || 0) + 1;
      } else {
        const recent: Array<{ eventId: string; score: number; atMs: number }> =
          Array.isArray(record.recentScores) ? record.recentScores.slice() : [];
        recent.push({ eventId: ev.eventId, score: ev.score, atMs: ev.occurredAtMs });
        recent.sort((a, b) => b.atMs - a.atMs);
        recent.splice(RECENT_LIMIT);
        const prevBest = Number(record.bestScore) || 0;
        const metaBest = Math.max(Number(record.metaBestScore) || 0, ev.metaBestScore);
        contentUpdate.recentScores = recent;
        contentUpdate.contestCount = (Number(record.contestCount) || 0) + 1;
        contentUpdate.metaBestScore = metaBest;
        const hasBest = record.bestScore !== undefined && record.bestScore !== null;
        if (!hasBest || ev.score > prevBest) {
          contentUpdate.bestScore = Math.max(ev.score, prevBest);
          contentUpdate.bestAtMs = ev.occurredAtMs;
        }
        if (ev.occurredAtMs >= (Number(record.lastContestAtMs) || 0)) contentUpdate.lastContestAtMs = ev.occurredAtMs;
        memberUpdate.totalContestCount = (Number(member.totalContestCount) || 0) + 1;
      }
      tx.set(contentRef!, contentUpdate, { merge: true });
    }

    tx.set(memberRef, memberUpdate, { merge: true });
    tx.set(eventRef, {
      eventType: ev.eventType,
      contentId: ev.contentId || null,
      occurredAtMs: ev.occurredAtMs,
      receivedAtMs: nowMs,
      ...(ev.clockAdjusted ? { clockAdjusted: true } : {}),
    });
    return 'accepted';
  });
}

export async function handleVrProgressSync(req: Request, res: Response, deps: VrDeps): Promise<void> {
  if (req.method !== 'POST') {
    res.set('Allow', 'POST');
    sendJson(res, 405, { ok: false, error: 'method-not-allowed' });
    return;
  }
  try {
    const body = parseBody(req);
    const appScopedId = typeof body.metaUserId === 'string' ? body.metaUserId.trim() : '';
    const nonce = typeof body.nonce === 'string' ? body.nonce.trim() : '';
    if (!/^\d{1,32}$/.test(appScopedId) || !nonce || nonce.length > 4096) throw new HttpError(400, 'invalid-request');
    if (!Array.isArray(body.events) || body.events.length === 0 || body.events.length > MAX_EVENTS) throw new HttpError(400, 'invalid-events');
    const versionCode = Number.isInteger(Number(body.versionCode)) ? Math.max(0, Math.min(1_000_000_000, Number(body.versionCode))) : 0;
    const appVersion = typeof body.appVersion === 'string' ? body.appVersion.trim().slice(0, 40) : '';

    if (!await deps.verifyProof(appScopedId, nonce)) {
      deps.log?.({ event: 'vr-progress-rejected', status: 401, code: 'invalid-meta-user-proof' });
      sendJson(res, 401, { ok: false, error: 'invalid-meta-user-proof' });
      return;
    }
    const orgScopedId = await resolveOrgScopedId(deps, appScopedId);

    const nowMs = deps.now();
    const accepted: string[] = [];
    const duplicates: string[] = [];
    const rejected: Array<{ eventId: string; reason: string }> = [];
    for (const raw of body.events) {
      const v = validateEvent(raw, nowMs);
      if (!v.ok) { rejected.push({ eventId: v.eventId, reason: v.reason }); continue; }
      const result = await applyEvent(deps, orgScopedId, appScopedId, v.event, { versionCode, appVersion });
      (result === 'accepted' ? accepted : duplicates).push(v.event.eventId);
    }
    if (rejected.length) deps.log?.({ event: 'vr-progress-events-rejected', count: rejected.length, reasons: rejected.map((r) => r.reason) });
    sendJson(res, 200, { ok: true, accepted, duplicates, rejected });
  } catch (error: any) {
    if (error instanceof HttpError) { sendJson(res, error.status, { ok: false, error: error.message }); return; }
    console.error('[syncVrProgress] 오류:', error?.message);
    sendJson(res, 503, { ok: false, error: 'sync-unavailable' });
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. getMyVrRecords — 홈페이지 My Page (로그인 회원 본인만)
// ═══════════════════════════════════════════════════════════════════════════
function applyCors(req: Request, res: Response): boolean {
  const origin = String(req.headers.origin ?? '');
  if (ALLOWED_ORIGINS.includes(origin) || PREVIEW_ORIGIN.test(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
  }
  res.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') { res.status(204).send(''); return true; }
  return false;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  });
  await Promise.all(workers);
  return out;
}

type PurchaseStatus = 'ok' | 'cached' | 'needs-app-launch' | 'error';

async function loadEntitlements(deps: VrDeps, member: Record<string, any> | undefined, orgScopedId: string, refresh: boolean)
  : Promise<{ status: PurchaseStatus; owned: Set<string> | null; checkedAtMs: number | null }> {
  const appScopedId = String(member?.appScopedUserId ?? '');
  if (!/^\d{1,32}$/.test(appScopedId)) return { status: 'needs-app-launch', owned: null, checkedAtMs: null };

  const nowMs = deps.now();
  const cache = member?.entitlementCache;
  const cacheAt = Number(cache?.checkedAtMs) || 0;
  const cachedOwned = Array.isArray(cache?.owned) ? new Set<string>(cache.owned.map(String)) : null;
  const fresh = cachedOwned && nowMs - cacheAt < ENTITLEMENT_CACHE_MS;
  const refreshAllowed = nowMs - cacheAt >= ENTITLEMENT_REFRESH_MIN_MS;
  if (fresh && !(refresh && refreshAllowed)) return { status: 'cached', owned: cachedOwned, checkedAtMs: cacheAt };

  try {
    const skus = purchasableSkus();
    const results = await mapLimit(skus, ENTITLEMENT_CONCURRENCY, (sku) => deps.verifyEntitlement(appScopedId, sku));
    const owned = new Set(skus.filter((_, i) => results[i]));
    await deps.db.doc(`vr_members/${orgScopedId}`).set({ entitlementCache: { checkedAtMs: nowMs, owned: [...owned] } }, { merge: true });
    return { status: 'ok', owned, checkedAtMs: nowMs };
  } catch (error: any) {
    deps.log?.({ event: 'vr-records-entitlement-failed', message: String(error?.message ?? '') });
    if (cachedOwned) return { status: 'cached', owned: cachedOwned, checkedAtMs: cacheAt };
    return { status: 'error', owned: null, checkedAtMs: null };
  }
}

export async function handleMyVrRecords(req: Request, res: Response, deps: VrDeps): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    res.set('Allow', 'GET, OPTIONS');
    sendJson(res, 405, { ok: false, error: 'method-not-allowed' });
    return;
  }
  let uid: string;
  try {
    const header = String(req.headers.authorization ?? '');
    if (!header.startsWith('Bearer ')) throw new Error('no-token');
    uid = await deps.verifyIdToken(header.slice(7));
  } catch {
    sendJson(res, 401, { ok: false, error: 'login-required' });
    return;
  }

  try {
    const userSnap = await deps.db.doc(`users/${uid}`).get();
    const user = userSnap.data() ?? {};
    const orgScopedId = String(user.metaUserId ?? '').trim();
    if (user.metaLinked !== true || !/^\d{1,32}$/.test(orgScopedId)) {
      sendJson(res, 200, { ok: true, linked: false });
      return;
    }

    const memberSnap = await deps.db.doc(`vr_members/${orgScopedId}`).get();
    const member = memberSnap.exists ? memberSnap.data() : undefined;
    const contentSnaps = memberSnap.exists ? await deps.db.listDocs(`vr_members/${orgScopedId}/content`) : [];
    const records = new Map(contentSnaps.map((s) => [s.id, s.data() ?? {}]));
    const refresh = String((req.query as any)?.refresh ?? '') === '1';
    const ent = await loadEntitlements(deps, member, orgScopedId, refresh);

    const packages = VR_PACKAGES.map((pkg) => {
      const packageOwned = ent.owned ? ent.owned.has(pkg.bundleSku) : null;
      return {
        packageTag: pkg.packageTag,
        bundleSku: pkg.bundleSku,
        name: pkg.name,
        packageOwned,
        contents: pkg.contents.map((c) => {
          const r = records.get(c.id) ?? {};
          const owned = c.free ? true : ent.owned ? (packageOwned === true || ent.owned.has(c.dlcSku)) : null;
          return {
            id: c.id,
            name: c.name,
            free: c.free,
            owned,
            practiceCount: Number(r.practiceCount) || 0,
            lastPracticedAtMs: Number(r.lastPracticedAtMs) || null,
            lastPlayedAtMs: Number(r.lastPlayedAtMs) || null,
            contest: c.contest ? {
              count: Number(r.contestCount) || 0,
              // Meta 리더보드의 이전 최고점(1134 이전 기록)도 함께 반영
              bestScore: Math.max(Number(r.bestScore) || 0, Number(r.metaBestScore) || 0) || null,
              bestAtMs: (Number(r.bestScore) || 0) >= (Number(r.metaBestScore) || 0) ? (Number(r.bestAtMs) || null) : null,
              recent: (Array.isArray(r.recentScores) ? r.recentScores : []).map((s: any) => ({ score: Number(s.score) || 0, atMs: Number(s.atMs) || null })),
            } : null,
          };
        }),
      };
    });

    const lastContentId = String(member?.lastContentId ?? '');
    const last = lastContentId ? findContent(lastContentId) : undefined;
    sendJson(res, 200, {
      ok: true,
      linked: true,
      metaAlias: typeof user.metaAlias === 'string' ? user.metaAlias : null,
      played: !!member && (Number(member.lastActivityAtMs) || 0) > 0,
      firstSeenAtMs: Number(member?.firstSeenAtMs) || null,
      lastActivityAtMs: Number(member?.lastActivityAtMs) || null,
      lastContent: last ? { id: last.content.id, name: last.content.name, packageName: last.pkg.name, atMs: Number(member?.lastContentAtMs) || null } : null,
      totals: {
        practiceCount: Number(member?.totalPracticeCount) || 0,
        contestCount: Number(member?.totalContestCount) || 0,
        appLaunchCount: Number(member?.appLaunchCount) || 0,
      },
      purchases: { status: ent.status, checkedAtMs: ent.checkedAtMs },
      packages,
    });
  } catch (error: any) {
    console.error('[getMyVrRecords] 오류:', error?.message);
    sendJson(res, 503, { ok: false, error: 'records-unavailable' });
  }
}
