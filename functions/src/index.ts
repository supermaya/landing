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

import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import type { Request, Response } from 'express';
import { fetchAllPurchases, exchangeCode, fetchMetaUser } from './metaApi';
import { handleVrMemberSync } from './vrMember';

// ── Firebase Admin 초기화 ──────────────────────────────────────────────────
admin.initializeApp();
const db = admin.firestore();

// ── Secrets ────────────────────────────────────────────────────────────────
const metaAppId     = defineSecret('META_APP_ID');
const metaAppSecret = defineSecret('META_APP_SECRET');

// ── 상수 ───────────────────────────────────────────────────────────────────
const REDIRECT_URI    = 'https://us-central1-vr-stepmaster.cloudfunctions.net/metaCallback';
const ALLOWED_ORIGINS = ['https://stepmaster.io', 'http://localhost:8080'];

// ── CORS 헬퍼 ──────────────────────────────────────────────────────────────
function setCorsHeaders(req: Request, res: Response): boolean {
  const origin = (req.headers.origin as string) ?? '';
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
async function verifyFirebaseToken(req: Request): Promise<string> {
  const authHeader = (req.headers.authorization as string) ?? '';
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
export const metaAuthUrl = functions.onRequest(
  { secrets: [metaAppId] },
  async (req, res) => {
    if (setCorsHeaders(req, res)) return;
    try {
      const uid = await verifyFirebaseToken(req);
      const appId = metaAppId.value();

      const authUrl =
        `https://auth.oculus.com/united/authorize/` +
        `?response_type=code` +
        `&client_id=${appId}` +
        `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
        `&scope=user_id` +
        `&state=${uid}`;

      res.json({ authUrl });
    } catch (e: any) {
      console.error('[metaAuthUrl] 오류:', e.message);
      res.status(e.message.includes('Unauthorized') ? 401 : 500)
         .json({ error: e.message });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// 2. metaCallback — OAuth 콜백 처리
// ─────────────────────────────────────────────────────────────────────────────
export const metaCallback = functions.onRequest(
  { secrets: [metaAppId, metaAppSecret] },
  async (req, res) => {
    const code       = req.query.code as string;
    const orgScopedId = req.query.state as string; // state에 uid 대신 org_scoped_id 전달

    if (!code) {
      const errHtml = `<script>
        window.opener?.postMessage({ type:'META_AUTH_ERROR', error:'code 파라미터 없음' },'*');
        window.close();
      </script>`;
      res.status(400).send(errHtml);
      return;
    }

    try {
      const result = await exchangeCode(
        metaAppId.value(),
        metaAppSecret.value(),
        code,
        orgScopedId
      );

      const successHtml = `<script>
        window.opener?.postMessage({
          type: 'META_AUTH_SUCCESS',
          orgScopedId: '${orgScopedId}',
          oauthToken: '${result.oauth_token}'
        }, 'https://stepmaster.io');
        window.close();
      </script>`;
      res.send(successHtml);
    } catch (e: any) {
      console.error('[metaCallback] 오류:', e.message);
      const errHtml = `<script>
        window.opener?.postMessage({ type:'META_AUTH_ERROR', error:${JSON.stringify(e.message)} },'*');
        window.close();
      </script>`;
      res.status(500).send(errHtml);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// 3. linkMetaAccount — Meta 계정 연동
// ─────────────────────────────────────────────────────────────────────────────
export const linkMetaAccount = functions.onRequest(
  { secrets: [] },
  async (req, res) => {
    if (setCorsHeaders(req, res)) return;
    try {
      const uid = await verifyFirebaseToken(req);
      const { orgScopedId, oauthToken } = req.body as {
        orgScopedId: string;
        oauthToken: string;
      };

      if (!orgScopedId || !oauthToken) {
        res.status(400).json({ error: 'orgScopedId, oauthToken 필수' });
        return;
      }

      // Meta User alias 조회 (선택)
      let metaAlias: string | undefined;
      try {
        const metaUser = await fetchMetaUser(oauthToken);
        metaAlias = metaUser.alias;
      } catch {
        // alias 조회 실패는 무시
      }

      // Firestore 업데이트 (Admin SDK → 보안 규칙 우회)
      await db.doc(`users/${uid}`).set(
        {
          metaUserId: orgScopedId,
          metaLinked: true,
          metaLinkedAt: admin.firestore.Timestamp.now(),
          ...(metaAlias ? { metaAlias } : {}),
        },
        { merge: true }
      );

      res.json({ success: true, metaAlias });
    } catch (e: any) {
      console.error('[linkMetaAccount] 오류:', e.message);
      res.status(e.message.includes('Unauthorized') ? 401 : 500)
         .json({ error: e.message });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// 4. syncMetaPurchases — 구매 내역 동기화
// ─────────────────────────────────────────────────────────────────────────────
export const syncMetaPurchases = functions.onRequest(
  { secrets: [metaAppId, metaAppSecret] },
  async (req, res) => {
    if (setCorsHeaders(req, res)) return;
    try {
      const uid = await verifyFirebaseToken(req);

      // Firestore에서 metaUserId 조회
      const userDoc = await db.doc(`users/${uid}`).get();
      const metaUserId = userDoc.data()?.metaUserId as string | undefined;
      if (!metaUserId) {
        res.status(400).json({ error: 'Meta 계정이 연동되지 않았습니다.' });
        return;
      }

      // Meta S2S API → 전체 구매 목록
      const purchases = await fetchAllPurchases(
        metaAppId.value(),
        metaAppSecret.value(),
        metaUserId
      );

      // Firestore 배치 쓰기 (Admin SDK)
      const batch = db.batch();
      for (const p of purchases) {
        const ref = db.doc(`users/${uid}/metaPurchases/${p.item.sku}`);
        batch.set(
          ref,
          {
            sku: p.item.sku,
            name: p.item.name,
            grantTime: admin.firestore.Timestamp.fromMillis(p.grant_time * 1000),
            expirationTime: p.expiration_time
              ? admin.firestore.Timestamp.fromMillis(p.expiration_time * 1000)
              : null,
            syncedAt: admin.firestore.Timestamp.now(),
          },
          { merge: true }
        );
      }
      await batch.commit();

      res.json({ success: true, count: purchases.length });
    } catch (e: any) {
      console.error('[syncMetaPurchases] 오류:', e.message);
      res.status(e.message.includes('Unauthorized') ? 401 : 500)
         .json({ error: e.message });
    }
  }
);

// Meta Quest 앱의 User Proof를 검증하고 VR 사용 통계를 관리자용 컬렉션에 동기화합니다.
export const syncVrMember = functions.onRequest(
  {
    region: 'asia-northeast3',
    memory: '256MiB',
    timeoutSeconds: 30,
    maxInstances: 20,
    secrets: [metaAppId, metaAppSecret],
  },
  async (req, res) => handleVrMemberSync(req, res, metaAppId.value(), metaAppSecret.value())
);
