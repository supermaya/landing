"use strict";
/**
 * index.ts — Firebase Functions 진입점
 * TASK 03: Meta Quest 연동 4개 Functions 구현
 *
 * 엔드포인트:
 *   GET  /metaAuthUrl       — Meta Account Linking URL 생성
 *   GET  /metaCallback      — hash 콜백 해석 페이지 (팝업 → postMessage)
 *   POST /linkMetaAccount   — Meta 계정 연동
 *   POST /syncMetaPurchases — Meta 구매 내역 동기화
 */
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
exports.getMyVrRecords = exports.syncVrProgress = exports.syncVrMember = exports.syncMetaPurchases = exports.linkMetaAccount = exports.metaCallback = exports.metaAuthUrl = void 0;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions/v2/https"));
const params_1 = require("firebase-functions/params");
const metaApi_1 = require("./metaApi");
const vrMember_1 = require("./vrMember");
const vrProgress_1 = require("./vrProgress");
// ── Firebase Admin 초기화 ──────────────────────────────────────────────────
admin.initializeApp();
const db = admin.firestore();
// ── Secrets ────────────────────────────────────────────────────────────────
const metaAppId = (0, params_1.defineSecret)('META_APP_ID');
const metaAppSecret = (0, params_1.defineSecret)('META_APP_SECRET');
const metaOrgId = (0, params_1.defineSecret)('META_ORG_ID');
// ── 상수 ───────────────────────────────────────────────────────────────────
const REDIRECT_URI = 'https://us-central1-vr-stepmaster.cloudfunctions.net/metaCallback';
const ALLOWED_ORIGINS = ['https://stepmaster.io', 'http://localhost:8080'];
// ── CORS 헬퍼 ──────────────────────────────────────────────────────────────
function setCorsHeaders(req, res) {
    const origin = req.headers.origin ?? '';
    if (ALLOWED_ORIGINS.includes(origin)) {
        res.set('Access-Control-Allow-Origin', origin);
    }
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return true;
    }
    return false;
}
// ── Firebase Auth 검증 헬퍼 ────────────────────────────────────────────────
async function verifyFirebaseToken(req) {
    const authHeader = req.headers.authorization ?? '';
    if (!authHeader.startsWith('Bearer ')) {
        throw new Error('Unauthorized: Bearer 토큰 없음');
    }
    const idToken = authHeader.split('Bearer ')[1];
    const decoded = await admin.auth().verifyIdToken(idToken);
    return decoded.uid;
}
// Meta 공식 Account Linking 계약에 따라 인증 코드를 서버에서만 교환한다.
async function exchangeAccountLinkCode(code, orgScopedId) {
    const url = new URL('https://graph.oculus.com/sso_authorize_code');
    url.searchParams.set('code', code);
    url.searchParams.set('access_token', `OC|${metaAppId.value()}|${metaAppSecret.value()}`);
    url.searchParams.set('org_scoped_id', orgScopedId);
    const response = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
        throw new Error(`Meta 인증 코드 교환 실패 (${response.status})`);
    }
    const result = await response.json();
    if (typeof result.oauth_token !== 'string' || !result.oauth_token) {
        throw new Error('Meta 인증 코드 교환 응답에 OAuth 토큰이 없습니다.');
    }
    return result.oauth_token;
}
// ─────────────────────────────────────────────────────────────────────────────
// 1. metaAuthUrl — Meta Account Linking URL 생성
// ─────────────────────────────────────────────────────────────────────────────
exports.metaAuthUrl = functions.onRequest({ secrets: [metaOrgId] }, async (req, res) => {
    if (setCorsHeaders(req, res))
        return;
    try {
        if (req.method !== 'GET') {
            res.set('Allow', 'GET, OPTIONS');
            res.status(405).json({ error: 'method-not-allowed' });
            return;
        }
        await verifyFirebaseToken(req);
        const organizationId = metaOrgId.value().trim();
        if (!/^\d{1,32}$/.test(organizationId)) {
            throw new Error('META_ORG_ID 설정이 올바르지 않습니다.');
        }
        const authUrl = new URL('https://auth.oculus.com/sso/');
        authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
        authUrl.searchParams.set('organization_id', organizationId);
        res.set('Cache-Control', 'no-store');
        res.json({ authUrl: authUrl.toString() });
    }
    catch (e) {
        console.error('[metaAuthUrl] 오류:', e.message);
        res.status(e.message.includes('Unauthorized') ? 401 : 500)
            .json({ error: e.message });
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// 2. metaCallback — Meta가 URL hash에 전달한 base64 JSON을 브라우저에서 해석
// ─────────────────────────────────────────────────────────────────────────────
exports.metaCallback = functions.onRequest(async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.set('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'");
    res.type('html').send(`<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Meta 계정 연결</title>
  <style>body{font-family:system-ui,sans-serif;margin:2rem;color:#222}</style>
</head>
<body>
  <p id="status">Meta 계정 연결을 처리하고 있습니다.</p>
  <script>
    (() => {
      const openerOrigins = ['https://stepmaster.io', 'http://localhost:8080'];
      const sendToOpener = (message) => {
        if (window.opener) {
          for (const origin of openerOrigins) window.opener.postMessage(message, origin);
        }
      };
      try {
        const encoded = decodeURIComponent(window.location.hash.slice(1));
        if (!encoded) throw new Error('Meta 응답 데이터가 없습니다.');
        const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
        const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
        const binary = atob(padded);
        const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        const result = JSON.parse(new TextDecoder().decode(bytes));
        const code = typeof result.code === 'string' ? result.code.trim() : '';
        const orgScopedId = String(result.org_scoped_id ?? '').trim();
        if (!code || code.length > 4096 || !/^\\d{1,32}$/.test(orgScopedId)) {
          throw new Error('Meta 응답 데이터가 올바르지 않습니다.');
        }
        sendToOpener({ type: 'META_AUTH_SUCCESS', code, orgScopedId });
        document.getElementById('status').textContent = 'Meta 계정 연결 정보를 확인했습니다. 이 창을 닫아도 됩니다.';
      } catch (error) {
        sendToOpener({ type: 'META_AUTH_ERROR', error: error instanceof Error ? error.message : 'Meta 인증 실패' });
        document.getElementById('status').textContent = 'Meta 계정 연결에 실패했습니다. 다시 시도해주세요.';
      }
      window.setTimeout(() => window.close(), 100);
    })();
  </script>
</body>
</html>`);
});
// ─────────────────────────────────────────────────────────────────────────────
// 3. linkMetaAccount — Meta 계정 연동
// ─────────────────────────────────────────────────────────────────────────────
exports.linkMetaAccount = functions.onRequest({ secrets: [metaAppId, metaAppSecret] }, async (req, res) => {
    if (setCorsHeaders(req, res))
        return;
    try {
        if (req.method !== 'POST') {
            res.set('Allow', 'POST, OPTIONS');
            res.status(405).json({ error: 'method-not-allowed' });
            return;
        }
        const uid = await verifyFirebaseToken(req);
        const { code, orgScopedId } = req.body;
        const normalizedCode = typeof code === 'string' ? code.trim() : '';
        const normalizedOrgScopedId = typeof orgScopedId === 'string' ? orgScopedId.trim() : '';
        if (!normalizedCode || normalizedCode.length > 4096 || !/^\d{1,32}$/.test(normalizedOrgScopedId)) {
            res.status(400).json({ error: 'code, orgScopedId 형식이 올바르지 않습니다.' });
            return;
        }
        // 인증 코드는 서버에서만 OAuth 토큰으로 교환하며 토큰은 브라우저에 반환하지 않는다.
        const oauthToken = await exchangeAccountLinkCode(normalizedCode, normalizedOrgScopedId);
        const metaUser = await (0, metaApi_1.fetchMetaUser)(oauthToken);
        const verifiedOrgScopedId = String(metaUser.id ?? '').trim();
        if (verifiedOrgScopedId !== normalizedOrgScopedId) {
            console.error('[linkMetaAccount] org_scoped_id 불일치', {
                uid,
                callbackOrgScopedId: normalizedOrgScopedId,
                verifiedOrgScopedId,
            });
            res.status(403).json({ error: 'Meta 사용자 확인에 실패했습니다.' });
            return;
        }
        const metaAlias = metaUser.alias;
        // Firestore 업데이트 (Admin SDK → 보안 규칙 우회)
        await db.doc(`users/${uid}`).set({
            // /me 응답과 일치함을 검증한 조직 범위 ID만 저장
            metaUserId: verifiedOrgScopedId,
            metaLinked: true,
            metaLinkedAt: admin.firestore.Timestamp.now(),
            ...(metaAlias ? { metaAlias } : {}),
        }, { merge: true });
        res.json({ success: true, metaAlias });
    }
    catch (e) {
        console.error('[linkMetaAccount] 오류:', e.message);
        const unauthorized = e.message.includes('Unauthorized');
        res.status(unauthorized ? 401 : 500).json({
            error: unauthorized ? '로그인이 필요합니다.' : 'Meta 계정 연동에 실패했습니다. 다시 시도해주세요.',
        });
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// 4. syncMetaPurchases — 구매 내역 동기화
// ─────────────────────────────────────────────────────────────────────────────
exports.syncMetaPurchases = functions.onRequest({ secrets: [metaAppId, metaAppSecret] }, async (req, res) => {
    if (setCorsHeaders(req, res))
        return;
    try {
        const uid = await verifyFirebaseToken(req);
        // Firestore에서 metaUserId 조회
        const userDoc = await db.doc(`users/${uid}`).get();
        const metaUserId = userDoc.data()?.metaUserId;
        if (!metaUserId) {
            res.status(400).json({ error: 'Meta 계정이 연동되지 않았습니다.' });
            return;
        }
        // Meta S2S API → 전체 구매 목록
        const purchases = await (0, metaApi_1.fetchAllPurchases)(metaAppId.value(), metaAppSecret.value(), metaUserId);
        // Firestore 배치 쓰기 (Admin SDK)
        const batch = db.batch();
        for (const p of purchases) {
            const ref = db.doc(`users/${uid}/metaPurchases/${p.item.sku}`);
            batch.set(ref, {
                sku: p.item.sku,
                name: p.item.name,
                grantTime: admin.firestore.Timestamp.fromMillis(p.grant_time * 1000),
                expirationTime: p.expiration_time
                    ? admin.firestore.Timestamp.fromMillis(p.expiration_time * 1000)
                    : null,
                syncedAt: admin.firestore.Timestamp.now(),
            }, { merge: true });
        }
        await batch.commit();
        res.json({ success: true, count: purchases.length });
    }
    catch (e) {
        console.error('[syncMetaPurchases] 오류:', e.message);
        res.status(e.message.includes('Unauthorized') ? 401 : 500)
            .json({ error: e.message });
    }
});
// Meta Quest 앱의 User Proof를 검증하고 VR 사용 통계를 관리자용 컬렉션에 동기화합니다.
exports.syncVrMember = functions.onRequest({
    // 다른 Meta 연동 Functions와 동일한 기본 리전을 사용해 앱 호출 URL을 일관되게 유지
    region: 'us-central1',
    memory: '256MiB',
    timeoutSeconds: 30,
    maxInstances: 20,
    secrets: [metaAppId, metaAppSecret],
}, async (req, res) => (0, vrMember_1.handleVrMemberSync)(req, res, metaAppId.value(), metaAppSecret.value()));
// ─────────────────────────────────────────────────────────────────────────────
// 6. syncVrProgress / getMyVrRecords — Quest 플레이 기록 저장 + My Page 조회
// ─────────────────────────────────────────────────────────────────────────────
const firestoreDb = {
    doc: (path) => db.doc(path),
    listDocs: async (collectionPath) => (await db.collection(collectionPath).get()).docs,
    runTransaction: (fn) => db.runTransaction((tx) => fn(tx)),
};
async function verifySkuEntitlement(appScopedId, sku) {
    const form = new URLSearchParams({
        access_token: `OC|${metaAppId.value()}|${metaAppSecret.value()}`,
        user_id: appScopedId,
        sku,
    });
    const response = await fetch(`https://graph.oculus.com/${metaAppId.value()}/verify_entitlement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
        signal: AbortSignal.timeout(8000),
    });
    if (!response.ok)
        throw new Error(`meta-entitlement-http-${response.status}`);
    const result = await response.json();
    return result.success === true;
}
function vrDeps() {
    return {
        db: firestoreDb,
        now: () => Date.now(),
        timestamp: (ms) => admin.firestore.Timestamp.fromMillis(ms),
        verifyProof: (appScopedId, nonce) => (0, vrMember_1.verifyProof)(appScopedId, nonce, metaAppId.value(), metaAppSecret.value()),
        getOrgScopedId: (appScopedId) => (0, vrMember_1.getOrgScopedId)(appScopedId, metaAppId.value(), metaAppSecret.value()),
        verifyEntitlement: verifySkuEntitlement,
        verifyIdToken: async (idToken) => (await admin.auth().verifyIdToken(idToken)).uid,
        log: (event) => console.log(JSON.stringify(event)),
    };
}
// Quest 앱 → 연습 완료 / Contest 점수 / 앱 시작 기록 (Meta User Proof 검증, 모든 Quest 사용자)
exports.syncVrProgress = functions.onRequest({ region: 'us-central1', memory: '256MiB', timeoutSeconds: 30, maxInstances: 20, secrets: [metaAppId, metaAppSecret] }, async (req, res) => (0, vrProgress_1.handleVrProgressSync)(req, res, vrDeps()));
// 홈페이지 My Page → 로그인 회원 본인의 구매·연습·Contest·마지막 활동
exports.getMyVrRecords = functions.onRequest({ region: 'us-central1', memory: '256MiB', timeoutSeconds: 30, maxInstances: 10, secrets: [metaAppId, metaAppSecret] }, async (req, res) => (0, vrProgress_1.handleMyVrRecords)(req, res, vrDeps()));
//# sourceMappingURL=index.js.map