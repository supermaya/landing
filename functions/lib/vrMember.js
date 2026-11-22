"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyProof = verifyProof;
exports.getOrgScopedId = getOrgScopedId;
exports.handleVrMemberSync = handleVrMemberSync;
const admin = __importStar(require("firebase-admin"));
const NONCE_VALIDATION_URL = 'https://graph.oculus.com/user_nonce_validate';
const MAX_REQUEST_BYTES = 512 * 1024;
function sendJson(res, status, body) {
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    res.status(status).json(body);
}
function requiredString(value, field, max, pattern) {
    if (typeof value !== 'string')
        throw new Error(`invalid-${field}`);
    const normalized = value.trim();
    if (!normalized || normalized.length > max || (pattern && !pattern.test(normalized))) {
        throw new Error(`invalid-${field}`);
    }
    return normalized;
}
function optionalString(value, max) {
    return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function optionalDate(value) {
    if (typeof value !== 'string' || value.length > 40)
        return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}
function boundedInteger(value, min, max) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.trunc(parsed))) : min;
}
function sanitizeList(value, maxItems, mapper) {
    if (!Array.isArray(value))
        return [];
    return value.slice(0, maxItems).flatMap((item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item))
            return [];
        const mapped = mapper(item);
        return mapped ? [mapped] : [];
    });
}
function parseBody(req) {
    const rawBody = req.rawBody;
    if (rawBody && rawBody.length > MAX_REQUEST_BYTES)
        throw new Error('payload-too-large');
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body))
        return req.body;
    const raw = typeof req.body === 'string' ? req.body : rawBody?.toString('utf8');
    if (!raw)
        throw new Error('invalid-json');
    return JSON.parse(raw);
}
function sanitizeProfile(body) {
    const ageCategory = optionalString(body.ageCategory, 8);
    return {
        metaUserId: requiredString(body.metaUserId, 'meta-user-id', 32, /^\d+$/),
        displayName: optionalString(body.displayName, 100),
        ageCategory: ['Ch', 'Tn', 'Ad'].includes(ageCategory) ? ageCategory : '',
        userProofNonce: requiredString(body.userProofNonce, 'user-proof', 4096),
        sessionId: requiredString(body.sessionId, 'session-id', 32, /^[a-f0-9]{32}$/i),
        sessionStartedAt: optionalDate(body.sessionStartedAt),
        elapsedSeconds: boundedInteger(body.elapsedSeconds, 0, 7 * 24 * 60 * 60),
        appVersion: optionalString(body.appVersion, 40),
        deviceModel: optionalString(body.deviceModel, 128),
        language: optionalString(body.language, 32),
        achievements: sanitizeList(body.achievements, 200, (item) => {
            const name = optionalString(item.name, 100);
            return name ? {
                name,
                isUnlocked: item.isUnlocked === true,
                unlockTime: optionalDate(item.unlockTime),
                bitField: optionalString(item.bitField, 256),
                count: optionalString(String(item.count ?? ''), 32),
            } : null;
        }),
        entries: sanitizeList(body.entries, 200, (item) => {
            const name = optionalString(item.name, 100);
            return name ? {
                name,
                rank: boundedInteger(item.rank, 0, 100000000),
                score: optionalString(String(item.score ?? ''), 32),
            } : null;
        }),
        receipts: sanitizeList(body.receipts, 100, (item) => {
            const sku = optionalString(item.sku, 128);
            return sku ? {
                sku,
                id: optionalString(item.id, 128),
                grantTime: optionalDate(item.grantTime),
            } : null;
        }),
    };
}
async function verifyProof(metaUserId, nonce, appId, appSecret) {
    const form = new URLSearchParams({
        access_token: `OC|${appId}|${appSecret}`,
        nonce,
        user_id: metaUserId,
    });
    const response = await fetch(NONCE_VALIDATION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
        signal: AbortSignal.timeout(8000),
    });
    if (!response.ok)
        return false;
    const result = await response.json();
    return result.is_valid === true;
}
async function getOrgScopedId(metaUserId, appId, appSecret) {
    const url = new URL(`https://graph.oculus.com/${encodeURIComponent(metaUserId)}`);
    url.searchParams.set('access_token', `OC|${appId}|${appSecret}`);
    url.searchParams.set('fields', 'org_scoped_id');
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok)
        throw new Error(`org-scoped-id-lookup-failed-${response.status}`);
    const result = await response.json();
    return requiredString(String(result.org_scoped_id ?? ''), 'org-scoped-id', 32, /^\d+$/);
}
async function saveProfile(profile, orgScopedId) {
    const db = admin.firestore();
    const memberRef = db.collection('vr_members').doc(orgScopedId);
    const sessionRef = memberRef.collection('sessions').doc(profile.sessionId);
    await db.runTransaction(async (transaction) => {
        const [memberSnapshot, sessionSnapshot] = await Promise.all([
            transaction.get(memberRef),
            transaction.get(sessionRef),
        ]);
        const member = memberSnapshot.data() ?? {};
        const session = sessionSnapshot.data() ?? {};
        const previousSessions = Number(member.totalSessions) || 0;
        const previousPlaySeconds = Number(member.totalPlaySeconds) || 0;
        const previousSessionSeconds = Number(session.elapsedSeconds) || 0;
        const now = admin.firestore.FieldValue.serverTimestamp();
        transaction.set(memberRef, {
            metaUserId: orgScopedId,
            orgScopedId,
            appScopedUserId: profile.metaUserId,
            displayName: profile.displayName,
            ageCategory: profile.ageCategory,
            appVersion: profile.appVersion,
            deviceModel: profile.deviceModel,
            language: profile.language,
            achievements: profile.achievements,
            entries: profile.entries,
            // Quest 클라이언트의 영수증 스냅샷은 참고용이며 entitlement 근거로 사용하지 않는다.
            clientReportedReceipts: profile.receipts,
            clientReportedReceiptVerification: 'unverified',
            totalSessions: previousSessions + (sessionSnapshot.exists ? 0 : 1),
            totalPlaySeconds: previousPlaySeconds + Math.max(0, profile.elapsedSeconds - previousSessionSeconds),
            lastSeenAt: now,
            updatedAt: now,
            ...(!memberSnapshot.exists ? { firstSeenAt: now } : {}),
            source: 'meta-quest',
            schemaVersion: 1,
        }, { merge: true });
        transaction.set(sessionRef, {
            sessionId: profile.sessionId,
            elapsedSeconds: Math.max(previousSessionSeconds, profile.elapsedSeconds),
            lastSeenAt: now,
            appVersion: profile.appVersion,
            deviceModel: profile.deviceModel,
            ...(profile.sessionStartedAt
                ? { startedAt: admin.firestore.Timestamp.fromDate(new Date(profile.sessionStartedAt)) }
                : {}),
            ...(!sessionSnapshot.exists ? { createdAt: now } : {}),
        }, { merge: true });
    });
}
async function handleVrMemberSync(req, res, appId, appSecret) {
    if (req.method !== 'POST') {
        res.set('Allow', 'POST');
        sendJson(res, 405, { ok: false, error: 'method-not-allowed' });
        return;
    }
    let profile;
    try {
        profile = sanitizeProfile(parseBody(req));
    }
    catch (error) {
        sendJson(res, error.message === 'payload-too-large' ? 413 : 400, { ok: false, error: 'invalid-request' });
        return;
    }
    try {
        if (!await verifyProof(profile.metaUserId, profile.userProofNonce, appId, appSecret)) {
            sendJson(res, 401, { ok: false, error: 'invalid-meta-user-proof' });
            return;
        }
        const orgScopedId = await getOrgScopedId(profile.metaUserId, appId, appSecret);
        await saveProfile(profile, orgScopedId);
        sendJson(res, 200, { ok: true, orgScopedId });
    }
    catch (error) {
        console.error('[syncVrMember] 오류:', error.message);
        sendJson(res, 503, { ok: false, error: 'sync-unavailable' });
    }
}
//# sourceMappingURL=vrMember.js.map