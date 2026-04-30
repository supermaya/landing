# TASK 01 — `src/js/metaAuth.js` 신규 생성

## 목적
Meta Quest Platform SDK의 Account Linking을 통해 사용자 인증 후,
Meta S2S API로 구매 내역을 가져와 Firestore에 저장하는 모듈.

## 작업 파일
- **생성**: `src/js/metaAuth.js`
- **동기화**: `public/src/js/metaAuth.js` (동일 파일 복사)
- **참조**: `src/js/firebase.js` (기존 Firebase 초기화 참조)

---

## 구현 명세

### 전제 조건
- Firebase 프로젝트: `vr-stepmaster`
- Meta App ID, App Secret은 Firebase Functions 환경변수로만 관리 (절대 프론트엔드 노출 금지)
- 프론트엔드는 Firebase Functions를 통해서만 Meta API 호출

---

### 구현할 함수 목록

#### 1. `initMetaAuth()`
Meta OAuth 팝업 URL을 생성하고 팝업 창을 띄운다.

```
흐름:
1. Firebase Functions의 /metaAuthUrl 엔드포인트 호출
2. 반환된 OAuth URL로 팝업 창 열기 (width:500, height:700)
3. window.addEventListener('message') 로 팝업 결과 수신
4. 수신한 { orgScopedId, oauthToken } 으로 linkMetaAccount() 호출
```

#### 2. `linkMetaAccount(orgScopedId, oauthToken)`
Meta 계정을 현재 Firebase 로그인 사용자와 연동한다.

```
흐름:
1. 현재 Firebase Auth user 확인 (없으면 에러)
2. Firebase Functions의 /linkMetaAccount 호출
   - body: { orgScopedId, oauthToken, firebaseUid: user.uid }
3. 성공 시 Firestore users/{uid} 업데이트:
   - metaUserId: orgScopedId
   - metaLinked: true
   - metaLinkedAt: serverTimestamp()
4. syncMetaPurchases() 자동 호출
```

#### 3. `syncMetaPurchases()`
Meta S2S API에서 구매 내역을 가져와 Firestore에 동기화한다.

```
흐름:
1. 현재 Firebase Auth user 확인
2. Firestore users/{uid}.metaLinked 확인 (false면 종료)
3. Firebase Functions의 /syncMetaPurchases 호출
   - body: { firebaseUid: user.uid }
4. 반환된 purchases 배열을 Firestore에 저장:
   - users/{uid}/metaPurchases/{sku} 형태로 각 아이템 저장
   - 각 문서: { sku, name, grantTime, syncedAt: serverTimestamp() }
5. 동기화 완료 후 CustomEvent('metaPurchasesUpdated') dispatch
```

#### 4. `getMetaPurchases()`
Firestore에서 현재 사용자의 구매 내역을 읽어온다.

```
흐름:
1. 현재 Firebase Auth user 확인 (없으면 빈 배열 반환)
2. Firestore users/{uid}/metaPurchases 컬렉션 전체 조회
3. 배열로 변환하여 반환: [{ sku, name, grantTime, syncedAt }, ...]
4. 에러 시 빈 배열 반환 (UI에서 에러 처리)
```

#### 5. `getRecommendations(purchases)`
보유하지 않은 아이템을 추천 목록으로 반환한다.

```
흐름:
1. SKU 전체 목록 (ALL_SKUS 상수)에서 purchases의 SKU를 제외
2. 남은 SKU 기반으로 추천 아이템 정보 반환
3. 반환 형태: [{ sku, name, description, price, imageUrl, promoTag? }]
```

#### 6. `isMetaLinked()`
현재 사용자의 Meta 계정 연동 여부를 확인한다.

```
흐름:
1. Firestore users/{uid} 문서 조회
2. metaLinked 필드 반환 (boolean)
3. 비로그인 시 false 반환
```

---

### 상수 정의

```javascript
// 스텝마스터 아이템 전체 SKU 목록 (Meta Developer Dashboard와 일치해야 함)
const ALL_SKUS = [
  { sku: 'taekwondo_basic',    name: '태권도 베이직',    description: '기본 품새 10종', price: '₩9,900',  imageUrl: '', promoTag: null },
  { sku: 'taekwondo_poomsae',  name: '태권도 품새 풀팩', description: 'WT 공인 품새 전체', price: '₩19,900', imageUrl: '', promoTag: 'BEST' },
  { sku: 'yoga_beginner',      name: '요가 입문',        description: '초급 루틴 20종', price: '₩7,900',  imageUrl: '', promoTag: null },
  { sku: 'yoga_advanced',      name: '요가 어드밴스드',  description: '중·고급 루틴 30종', price: '₩14,900', imageUrl: '', promoTag: null },
  { sku: 'dance_kpop',         name: 'K-POP 댄스',       description: '인기 안무 15종', price: '₩12,900', imageUrl: '', promoTag: 'NEW' },
  { sku: 'health_full',        name: '헬스 풀팩',        description: '홈트 루틴 전체', price: '₩16,900', imageUrl: '', promoTag: null },
  { sku: 'taichi_basic',       name: '태극권 입문',      description: '24식 태극권',   price: '₩8,900',  imageUrl: '', promoTag: null },
];
```

> ⚠️ SKU 목록은 Meta Developer Dashboard → Add-ons 탭의 SKU와 반드시 일치해야 함.
> imageUrl은 Firebase Storage URL로 추후 업데이트.

---

### Firebase Functions 엔드포인트 (호출 대상 — TASK 03에서 구현)

| 엔드포인트 | 메서드 | 설명 |
|---|---|---|
| `/metaAuthUrl` | GET | Meta OAuth URL 생성 반환 |
| `/linkMetaAccount` | POST | orgScopedId + token 검증 및 저장 |
| `/syncMetaPurchases` | POST | Meta S2S viewer_purchases 호출 |

Functions base URL: `https://us-central1-vr-stepmaster.cloudfunctions.net`

---

### 모듈 export

```javascript
export {
  initMetaAuth,
  linkMetaAccount,
  syncMetaPurchases,
  getMetaPurchases,
  getRecommendations,
  isMetaLinked,
};
```

---

### window 전역 등록 (firebase.js 패턴과 동일하게)

```javascript
// 다른 스크립트에서 window.MetaAuth.xxx() 로 접근 가능하도록
window.MetaAuth = {
  init: initMetaAuth,
  sync: syncMetaPurchases,
  getPurchases: getMetaPurchases,
  getRecommendations,
  isLinked: isMetaLinked,
};
```

---

### 에러 처리 원칙
- 모든 함수는 try/catch로 감싸고 console.error 출력
- UI를 직접 조작하지 않음 (UI는 TASK 02에서 처리)
- 네트워크 에러 시 빈 배열/false 반환으로 graceful degradation

---

### 완료 기준
- [ ] `src/js/metaAuth.js` 파일 생성
- [ ] 6개 함수 모두 구현
- [ ] ALL_SKUS 상수 정의
- [ ] window.MetaAuth 전역 등록
- [ ] `public/src/js/metaAuth.js` 동기화 완료
