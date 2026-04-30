# TASK 03 — Firebase Functions 백엔드 구현

## 목적
Meta S2S API와 통신하는 서버 사이드 로직을 Firebase Functions로 구현한다.
App Secret 등 민감 정보는 절대 프론트엔드에 노출되지 않는다.

## 작업 파일
- **생성**: `functions/` 디렉터리 전체 (신규)
- **생성**: `functions/src/index.ts`
- **생성**: `functions/src/metaApi.ts`
- **수정**: `firebase.json` (functions 설정 추가)

---

## 전제 조건 — 환경 설정

### Firebase Functions 초기화 (프로젝트 루트에서)
```bash
firebase init functions
# TypeScript 선택, ESLint 선택
```

### 환경변수 설정 (App Secret 보안 저장)
```bash
firebase functions:secrets:set META_APP_ID
firebase functions:secrets:set META_APP_SECRET
```

> ⚠️ Meta Developer Dashboard → 앱 → Development → API 에서 App ID, App Secret 확인
> App Secret 형식: `OC|{APP_ID}|{APP_SECRET}` (S2S 호출 시 access_token으로 사용)

---

## 구현할 Functions 목록

### 1. `metaAuthUrl` (GET)
Meta OAuth URL을 생성하여 프론트엔드에 반환한다.

```typescript
엔드포인트: GET /metaAuthUrl
인증: Firebase Auth 토큰 필요 (Authorization: Bearer {idToken})

처리:
1. Authorization 헤더에서 Firebase ID Token 추출 및 검증
2. Meta OAuth URL 생성:
   https://auth.oculus.com/united/authorize/?
     response_type=code
     &client_id={META_APP_ID}
     &redirect_uri={REDIRECT_URI}  ← stepmaster.io/meta-callback
     &scope=user_id
3. { authUrl } 반환

반환:
{ authUrl: "https://auth.oculus.com/united/authorize/?..." }
```

### 2. `metaCallback` (GET)
Meta OAuth 리다이렉트를 처리하고 팝업으로 결과를 전달한다.

```typescript
엔드포인트: GET /metaCallback
파라미터: ?code={authCode}&state={orgScopedId}

처리:
1. code 파라미터로 OAuth 토큰 교환:
   POST https://graph.oculus.com/sso_authorize_code
   params: code, access_token(=OC|APP_ID|APP_SECRET), org_scoped_id
2. { oauth_token, refresh_code } 수신
3. 팝업 창을 닫으면서 opener로 메시지 전달하는 HTML 반환:
   <script>
     window.opener.postMessage({
       type: 'META_AUTH_SUCCESS',
       orgScopedId: '...',
       oauthToken: '...'
     }, 'https://stepmaster.io');
     window.close();
   </script>

에러 시:
   <script>
     window.opener.postMessage({ type: 'META_AUTH_ERROR', error: '...' }, '*');
     window.close();
   </script>
```

### 3. `linkMetaAccount` (POST)
Meta org_scoped_id를 Firebase 사용자에 연결하고 Firestore에 저장한다.

```typescript
엔드포인트: POST /linkMetaAccount
인증: Firebase Auth 토큰 필요
body: { orgScopedId: string, oauthToken: string }

처리:
1. Firebase ID Token 검증 → uid 추출
2. Meta User 정보 조회 (선택):
   GET https://graph.oculus.com/me
   params: access_token={oauthToken}&fields=id,alias
3. Firestore users/{uid} 업데이트:
   {
     metaUserId: orgScopedId,
     metaLinked: true,
     metaLinkedAt: Timestamp.now(),
     metaAlias: alias (있으면)
   }
4. { success: true, metaAlias } 반환
```

### 4. `syncMetaPurchases` (POST)
Meta S2S API로 구매 내역을 조회하고 Firestore에 동기화한다.

```typescript
엔드포인트: POST /syncMetaPurchases
인증: Firebase Auth 토큰 필요
body: {} (uid는 토큰에서 추출)

처리:
1. Firebase ID Token 검증 → uid 추출
2. Firestore users/{uid} 에서 metaUserId 조회
   없으면 400 에러 반환
3. Meta S2S API 호출:
   GET https://graph.oculus.com/{APP_ID}/viewer_purchases
   params:
     access_token=OC|{APP_ID}|{APP_SECRET}
     user_id={metaUserId}
     fields=id,grant_time,expiration_time,item{sku,name}
4. 페이지네이션 처리: after 커서로 전체 목록 수집
5. Firestore 배치 쓰기:
   purchases.forEach(p => {
     batch.set(
       db.doc(`users/${uid}/metaPurchases/${p.item.sku}`),
       {
         sku: p.item.sku,
         name: p.item.name,
         grantTime: Timestamp.fromMillis(p.grant_time * 1000),
         expirationTime: p.expiration_time
           ? Timestamp.fromMillis(p.expiration_time * 1000)
           : null,
         syncedAt: Timestamp.now(),
       },
       { merge: true }
     );
   });
6. { success: true, count: purchases.length } 반환
```

---

## 파일 구조

### `functions/src/metaApi.ts`
Meta API 호출 유틸리티 모듈.

```typescript
// Meta S2S base access token
const getS2SToken = () => `OC|${META_APP_ID}|${META_APP_SECRET}`;

// viewer_purchases 전체 조회 (페이지네이션 포함)
export async function fetchAllPurchases(metaUserId: string): Promise<Purchase[]>

// OAuth 토큰 교환
export async function exchangeCode(code: string, orgScopedId: string): Promise<OAuthResult>

// Meta User 정보 조회
export async function fetchMetaUser(oauthToken: string): Promise<MetaUser>

// 타입 정의
interface Purchase {
  id: string;
  grant_time: number;
  expiration_time: number | null;
  item: { sku: string; name: string };
}
interface OAuthResult { oauth_token: string; refresh_code: string; }
interface MetaUser { id: string; alias: string; }
```

### `functions/src/index.ts`
모든 Functions export.

```typescript
import * as functions from 'firebase-functions/v2';
import { defineSecret } from 'firebase-functions/params';

const metaAppId = defineSecret('META_APP_ID');
const metaAppSecret = defineSecret('META_APP_SECRET');

const REDIRECT_URI = 'https://us-central1-vr-stepmaster.cloudfunctions.net/metaCallback';
const ALLOWED_ORIGIN = 'https://stepmaster.io';

// CORS 처리: 모든 functions에 OPTIONS preflight 처리 추가
// 허용 origin: ALLOWED_ORIGIN (production), http://localhost:8080 (개발)

export { metaAuthUrl, metaCallback, linkMetaAccount, syncMetaPurchases };
```

---

## firebase.json 수정

기존 firebase.json에 functions 설정 추가:
```json
{
  "functions": {
    "source": "functions",
    "runtime": "nodejs20"
  }
}
```

---

## CORS 처리 원칙
```typescript
const ALLOWED_ORIGINS = [
  'https://stepmaster.io',
  'http://localhost:8080'
];

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
  }
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}
```

---

## Firebase Auth 미들웨어 패턴
```typescript
async function verifyFirebaseToken(req): Promise<string> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) throw new Error('Unauthorized');
  const idToken = authHeader.split('Bearer ')[1];
  const decoded = await admin.auth().verifyIdToken(idToken);
  return decoded.uid;
}
```

---

## 에러 응답 형식
```typescript
// 모든 에러는 아래 형식으로 통일
{ error: string, code?: string }

// HTTP 상태 코드:
// 400 — 잘못된 요청 (metaUserId 없음 등)
// 401 — 인증 실패
// 500 — 서버 내부 에러
```

---

## 완료 기준
- [ ] `functions/` 디렉터리 및 TypeScript 설정 완료
- [ ] META_APP_ID, META_APP_SECRET secrets 설정 완료
- [ ] `metaApi.ts` 유틸리티 구현 (fetchAllPurchases, exchangeCode, fetchMetaUser)
- [ ] `metaAuthUrl` Function 구현
- [ ] `metaCallback` Function 구현 (팝업 결과 전달 HTML 반환)
- [ ] `linkMetaAccount` Function 구현
- [ ] `syncMetaPurchases` Function 구현 (페이지네이션 + 배치 쓰기)
- [ ] CORS 처리 완료 (stepmaster.io + localhost:8080)
- [ ] Firebase Auth 토큰 검증 미들웨어 적용
- [ ] `firebase.json` functions 설정 추가
- [ ] `firebase deploy --only functions` 배포 완료
