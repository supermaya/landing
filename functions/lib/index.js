"use strict";
/**
 * index.ts — Firebase Functions 진입점
 * TASK 03: Meta Quest 연동 4개 Functions 구현
 *
 * 엔드포인트:
 *   GET  /metaAuthUrl       — Meta OAuth URL 생성
 *   GET  /metaCallback      — OAuth 콜백 처리 (팝업 → postMessage)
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
exports.syncVrMember = exports.syncMetaPurchases = exports.linkMetaAccount = exports.metaCallback = exports.metaAuthUrl = void 0;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions/v2/https"));
const params_1 = require("firebase-functions/params");
const metaApi_1 = require("./metaApi");
const vrMember_1 = require("./vrMember");
// ── Firebase Admin 초기화 ──────────────────────────────────────────────────
admin.initializeApp();
const db = admin.firestore();
// ── Secrets ────────────────────────────────────────────────────────────────
const metaAppId = (0, params_1.defineSecret)('META_APP_ID');
const metaAppSecret = (0, params_1.defineSecret)('META_APP_SECRET');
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
// ─────────────────────────────────────────────────────────────────────────────
// 1. metaAuthUrl — Meta OAuth URL 생성
// ─────────────────────────────────────────────────────────────────────────────
exports.metaAuthUrl = functions.onRequest({ secrets: [metaAppId] }, async (req, res) => {
    if (setCorsHeaders(req, res))
        return;
    try {
        const uid = await verifyFirebaseToken(req);
        const appId = metaAppId.value();
        const authUrl = `https://auth.oculus.com/united/authorize/` +
            `?response_type=code` +
            `&client_id=${appId}` +
            `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
            `&scope=user_id` +
            `&state=${uid}`;
        res.json({ authUrl });
    }
    catch (e) {
        console.error('[metaAuthUrl] 오류:', e.message);
        res.status(e.message.includes('Unauthorized') ? 401 : 500)
            .json({ error: e.message });
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// 2. metaCallback — OAuth 콜백 처리
// ─────────────────────────────────────────────────────────────────────────────
exports.metaCallback = functions.onRequest({ secrets: [metaAppId, metaAppSecret] }, async (req, res) => {
    const code = req.query.code;
    const orgScopedId = req.query.state; // state에 uid 대신 org_scoped_id 전달
    if (!code) {
        const errHtml = `<script>
        window.opener?.postMessage({ type:'META_AUTH_ERROR', error:'code 파라미터 없음' },'*');
        window.close();
      </script>`;
        res.status(400).send(errHtml);
        return;
    }
    try {
        const result = await (0, metaApi_1.exchangeCode)(metaAppId.value(), metaAppSecret.value(), code, orgScopedId);
        const successHtml = `<script>
        window.opener?.postMessage({
          type: 'META_AUTH_SUCCESS',
          orgScopedId: '${orgScopedId}',
          oauthToken: '${result.oauth_token}'
        }, 'https://stepmaster.io');
        window.close();
      </script>`;
        res.send(successHtml);
    }
    catch (e) {
        console.error('[metaCallback] 오류:', e.message);
        const errHtml = `<script>
        window.opener?.postMessage({ type:'META_AUTH_ERROR', error:${JSON.stringify(e.message)} },'*');
        window.close();
      </script>`;
        res.status(500).send(errHtml);
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// 3. linkMetaAccount — Meta 계정 연동
// ─────────────────────────────────────────────────────────────────────────────
exports.linkMetaAccount = functions.onRequest({ secrets: [] }, async (req, res) => {
    if (setCorsHeaders(req, res))
        return;
    try {
        const uid = await verifyFirebaseToken(req);
        const { orgScopedId, oauthToken } = req.body;
        if (!orgScopedId || !oauthToken) {
            res.status(400).json({ error: 'orgScopedId, oauthToken 필수' });
            return;
        }
        // Meta User alias 조회 (선택)
        let metaAlias;
        try {
            const metaUser = await (0, metaApi_1.fetchMetaUser)(oauthToken);
            metaAlias = metaUser.alias;
        }
        catch {
            // alias 조회 실패는 무시
        }
        // Firestore 업데이트 (Admin SDK → 보안 규칙 우회)
        await db.doc(`users/${uid}`).set({
            metaUserId: orgScopedId,
            metaLinked: true,
            metaLinkedAt: admin.firestore.Timestamp.now(),
            ...(metaAlias ? { metaAlias } : {}),
        }, { merge: true });
        res.json({ success: true, metaAlias });
    }
    catch (e) {
        console.error('[linkMetaAccount] 오류:', e.message);
        res.status(e.message.includes('Unauthorized') ? 401 : 500)
            .json({ error: e.message });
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
    region: 'asia-northeast3',
    memory: '256MiB',
    timeoutSeconds: 30,
    maxInstances: 20,
    secrets: [metaAppId, metaAppSecret],
}, async (req, res) => (0, vrMember_1.handleVrMemberSync)(req, res, metaAppId.value(), metaAppSecret.value()));
//# sourceMappingURL=index.js.map