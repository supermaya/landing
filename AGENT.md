# AGENT.md — StepMaster Landing Page

> AI 에이전트 및 신규 개발자가 이 프로젝트를 이해하고 작업하기 위한 핵심 참고 문서입니다.

---

## 1. 프로젝트 개요

| 항목 | 내용 |
|------|------|
| **프로젝트명** | StepMaster Landing Page |
| **도메인** | `stepmaster.io` (Firebase Hosting) |
| **Firebase 프로젝트** | `vr-stepmaster` |
| **목적** | VR 동작 학습 플랫폼 StepMaster의 마케팅 랜딩 + 회원 인증 + 콘텐츠 관리 |
| **배포 환경** | Firebase Hosting (`public/` 디렉터리) |
| **로컬 서버** | `python -m http.server 8080` — **반드시 `public/` 폴더에서 실행** |

---

## 2. 기술 스택

### Frontend
- **HTML5** — 단일 파일 SPA 구조 (`index.html`, 3200+ 라인)
- **Tailwind CSS** (CDN, v3) — 유틸리티 클래스 기반 스타일링
- **Vanilla CSS** (`src/styles/main.css`) — 커스텀 디자인 시스템 (CSS 변수, 카드, 애니메이션)
- **Google Fonts** — Inter + Noto Sans KR
- **JavaScript (ES Modules)** — `type="module"` 스크립트로 분리된 모듈 사용

### Firebase (v10.7.1 CDN)
| 서비스 | 용도 |
|--------|------|
| **Authentication** | 이메일/비밀번호 + Google 소셜 로그인 |
| **Firestore** | 콘텐츠 데이터 (카드, 슬라이드, 후기, 설정) |
| **Storage** | 이미지 업로드 (카드, 슬라이드, 아이콘) |
| **Analytics** | 쿠폰 생성/사용 이벤트 추적 |
| **Hosting** | 정적 파일 배포 (`public/` → `stepmaster.io`) |

### 외부 라이브러리
- **Chart.js v4.4** — 마케팅/수익 차트 렌더링
- **Vimeo Player API** — 데모 영상 임베드

---

## 3. 프로젝트 파일 구조

```
c:\Project\Landing\
├── public/                     ← Firebase Hosting 배포 대상 (로컬 서버 루트)
│   ├── index.html              ← 랜딩 페이지 (production 복사본)
│   ├── admin.html              ← 관리자 대시보드 (production 복사본)
│   └── src/                   ← JS/CSS/데이터 (production 복사본)
│
├── src/                        ← 소스 파일 (개발 원본)
│   ├── js/
│   │   ├── firebase.js         ← Firebase 초기화, window 전역 등록
│   │   ├── auth.js             ← 인증 (로그인/회원가입/로그아웃/상태관리)
│   │   ├── loaders.js          ← Firestore → DOM 데이터 로딩 (카드·슬라이드·영상)
│   │   ├── router.js           ← 페이지 전환 (showPage 함수)
│   │   └── ui.js               ← UI 유틸리티
│   ├── data/
│   │   ├── contentCards.json   ← 메인 콘텐츠 카드 폴백 데이터 (6개)
│   │   ├── styleCards.json     ← 태권도·요가·댄스 스타일 카드 폴백
│   │   └── siteContent.json    ← 판매 번들, 후기, WhyFeatures 폴백
│   └── styles/
│       └── main.css            ← CSS 변수, 카드 스타일, 애니메이션
│
├── index.html                  ← 소스 원본 (변경 후 public/ 동기화 필요)
├── admin.html                  ← 관리자 대시보드 소스 원본
├── firebase.json               ← Firebase 설정 (Hosting, Firestore, Storage, Emulator)
├── firestore.rules             ← Firestore 보안 규칙
├── storage.rules               ← Storage 보안 규칙
├── firestore.indexes.json      ← Firestore 복합 인덱스
└── lib/
    └── whyFeatures.js          ← "왜 StepMaster인가" 섹션 Firestore 로직
```

> ⚠️ **중요**: 소스 파일 수정 후 반드시 `public/` 으로 동기화해야 로컬/배포에 반영됩니다.
> ```powershell
> Copy-Item "src\js\auth.js" "public\src\js\auth.js" -Force
> Copy-Item "index.html" "public\index.html" -Force
> ```

---

## 4. 아키텍처 — SPA 페이지 전환 방식

`index.html`은 단일 파일에 **모든 페이지 섹션**이 포함된 SPA입니다.

```
showPage(pageId)          ← router.js
  → 모든 .page-container에 'hidden' 추가
  → 해당 pageId 요소만 'hidden' 제거
```

### 주요 페이지 ID
| ID | 설명 |
|----|------|
| `landing-page` | 메인 랜딩 (히어로·카드·영상·후기) |
| `user-info-page` | 회원 정보 페이지 (로그인 필요) |
| `taekwondo-style-selection-page` | 태권도 스타일 선택 |
| `wt-poomsae-selection-page` | WT 품새 선택 |
| `yoga-style-selection-page` | 요가 스타일 선택 |
| `dance-style-selection-page` | 댄스 스타일 선택 |
| `taichi-content-page` | 태극권 콘텐츠 |
| `health-content-page` | 헬스 콘텐츠 |

---

## 5. Firestore 데이터 구조

### 컬렉션 목록
| 컬렉션 | 문서 | 내용 |
|--------|------|------|
| `settings/contentCards` | `.cards[]` | 메인 6개 콘텐츠 카드 (타이틀, 이미지, 설명) |
| `settings/styleCards` | `.cards{}` | 스타일별 서브 카드 이미지 |
| `settings/videoSettings` | `.url`, `.title`, `.description` | Vimeo 영상 정보 |
| `settings/pageCards` | `.cards{}` | 각 콘텐츠 페이지 카드 데이터 |
| `heroSlides/{slideId}` | `.title`, `.imageUrl`, `.active`, `.order` | 히어로 슬라이더 슬라이드 |
| `whyStepMasterFeatures/{id}` | `.title`, `.iconUrl`, `.active`, `.order` | "왜 StepMaster인가" 피처 |
| `testimonials/{id}` | `.name`, `.review`, `.rating`, `.active` | 사용자 후기 |
| `users/{uid}` | `.email`, `.name`, `.role`, `.createdAt`, `.metaLinked`, `.metaUserId` | 회원 정보 + Meta 연동 상태 |
| `users/{uid}/coupons/{code}` | `.code`, `.used`, `.createdAt` | 회원 쿠폰 |
| `users/{uid}/metaPurchases/{sku}` | `.sku`, `.name`, `.grantTime`, `.syncedAt` | Meta Quest 구매 아이템 (Functions Admin SDK만 쓰기) |
| `email_signups/{id}` | `.email`, `.createdAt` | 무료 체험 신청 이메일 |

### 데이터 로딩 전략 (`loaders.js`)
1. **sessionStorage 캐시 확인** → 있으면 즉시 렌더링 + 백그라운드 갱신
2. **JSON 폴백 즉시 렌더** (캐시 미스 시) → 사용자에게 카드 즉시 표시
3. **Firestore 병렬 fetch** (JSON + Firestore import 동시) → 완료 후 업데이트 + 캐시 저장

---

## 6. Firebase Storage 경로 구조

```
vr-stepmaster.firebasestorage.app/
├── main-cards/{cardId}/{fileName}     ← 메인 콘텐츠 카드 이미지
├── style-cards/{category}/{fileName}  ← 스타일 선택 카드 이미지
├── page-cards/{pageId}/{fileName}     ← 콘텐츠 페이지 카드 이미지
├── slides/{fileName}                  ← 히어로 슬라이더 이미지
└── why-features/{fileName}            ← "왜 StepMaster인가" 아이콘
```

---

## 7. 인증 (auth.js)

### 지원 방식
- 이메일/비밀번호 (`signInWithEmailAndPassword`)
- Google 소셜 (`signInWithPopup`)

### 상태 관리 흐름
```
onAuthStateChanged(user)
  ├─ user != null → login-button 숨김, nav에 avatar 버튼 추가
  │               → 클릭 시 user-menu 토글 (외부 클릭 시 자동 닫힘)
  └─ user == null → login-button 표시, avatar 버튼 제거
                  → user-info-page 보고 있으면 landing-page로 강제 이동
```

### 관리자 계정
- `admin@metamotion.io` — 로그인 시 자동으로 `/admin.html` 리다이렉트

### 보호 페이지
- `user-info-page` — 로그인 해제 시 자동으로 `landing-page`로 이동

---

## 8. 관리자 대시보드 (admin.html)

| 탭 | 기능 |
|----|------|
| 히어로 슬라이드 | Firestore `heroSlides` CRUD, 이미지 업로드 |
| VR 레슨 카드 | `settings/contentCards` CRUD, 순서 변경 |
| 스타일 카드 | `settings/styleCards` 이미지 교체 |
| 페이지 카드 | `settings/pageCards` 각 페이지별 카드 데이터 |
| WhyFeatures | `whyStepMasterFeatures` 특징 CRUD |
| 사용자 후기 | `testimonials` CRUD |

---

## 9. 보안 규칙 요약

### Firestore
| 컬렉션 | 읽기 | 쓰기 |
|--------|------|------|
| `settings/*` | 전체 공개 | 인증된 사용자 |
| `heroSlides`, `whyStepMasterFeatures`, `testimonials`, `translations` | 전체 공개 | 인증된 사용자 |
| `users/{uid}` | 본인만 | 본인만 |
| `email_signups` | 인증된 사용자 | 누구나 (생성만) |

### Storage
- **읽기**: 전체 공개 (이미지 URL 직접 접근 가능)
- **쓰기/삭제**: 인증된 사용자만

---

## 10. 개발 워크플로우

### 로컬 개발
```powershell
# 1. 로컬 서버 시작 (반드시 public/ 에서!)
cd c:\Project\Landing\public
python -m http.server 8080

# 2. 브라우저에서 접속
# http://localhost:8080
```

### 파일 수정 후 동기화
```powershell
# 단일 파일
Copy-Item "c:\Project\Landing\src\js\auth.js" "c:\Project\Landing\public\src\js\auth.js" -Force

# 전체 동기화 (주요 파일)
$files = @("index.html", "admin.html")
foreach ($f in $files) {
    Copy-Item "c:\Project\Landing\$f" "c:\Project\Landing\public\$f" -Force
}
Copy-Item "c:\Project\Landing\src\js\*" "c:\Project\Landing\public\src\js\" -Force
Copy-Item "c:\Project\Landing\src\data\*" "c:\Project\Landing\public\src\data\" -Force
Copy-Item "c:\Project\Landing\src\styles\*" "c:\Project\Landing\public\src\styles\" -Force
```

### Firebase 배포
```bash
firebase deploy --only hosting
```

---

## 11. 주요 주의사항

> [!IMPORTANT]
> **이미지는 반드시 Firebase Storage에 업로드** 후 Firestore에 URL 저장 방식을 사용하세요.
> `metamotion.io` 외부 링크는 hotlink 차단으로 일부 환경에서 404가 발생합니다.

> [!WARNING]
> **`contentCards.json` 등 JSON 파일은 폴백 데이터**입니다. 실제 서비스는 Firestore 데이터를 사용합니다.
> Firestore 이미지 URL의 token이 만료되면 404가 발생하므로 관리자 대시보드에서 재업로드가 필요합니다.

> [!NOTE]
> **`type="module"` 스크립트의 DOMContentLoaded 처리**: 모듈 파싱 완료 시점이 DOMContentLoaded 이후일 수 있으므로 `document.readyState` 체크를 반드시 사용합니다.
> ```js
> if (document.readyState === 'loading') {
>     window.addEventListener('DOMContentLoaded', init);
> } else {
>     init(); // 이미 로드됨
> }
> ```

> [!TIP]
> 브라우저 캐시로 변경사항이 안 보일 때: **Ctrl+Shift+R** (강제 새로고침)
> sessionStorage 캐시 초기화: 개발자 도구 → Application → Storage → Clear site data

---

## 12. Firebase 설정 정보

```javascript
// firebase.js
const firebaseConfig = {
    apiKey: "AIzaSyA9JtVmWgW_rVnWA-mRrphJCIRCldNno94",
    authDomain: "vr-stepmaster.firebaseapp.com",
    projectId: "vr-stepmaster",
    storageBucket: "vr-stepmaster.firebasestorage.app",
    messagingSenderId: "74238643380",
    appId: "1:74238643380:web:b247a246661723957f5be1",
    measurementId: "G-SQ7H8EJ90F"
};
```

| 항목 | 값 |
|------|-----|
| Firebase SDK 버전 | **10.7.1** (CDN, ESM) |
| Firestore 위치 | `nam5` (us-central) |
| Storage Bucket | `vr-stepmaster.firebasestorage.app` |
| Auth Domain | `vr-stepmaster.firebaseapp.com` |

---

## 13. Meta Quest 연동 (AGENT_INSTRUCTIONS 구현 완료)

### 구현 파일

| 파일 | 역할 |
|------|------|
| `src/js/metaAuth.js` | 프론트엔드 Meta Auth 모듈 (window.MetaAuth 전역 등록) |
| `functions/src/index.ts` | Firebase Functions 4개 엔드포인트 |
| `functions/src/metaApi.ts` | Meta Graph API 유틸리티 (S2S 호출) |

### Firebase Functions 엔드포인트

| 엔드포인트 | 메서드 | 설명 |
|---|---|---|
| `/metaAuthUrl` | GET | Meta OAuth URL 생성 (Firebase ID Token 필요) |
| `/metaCallback` | GET | OAuth 콜백 → 팝업으로 postMessage 전달 |
| `/linkMetaAccount` | POST | orgScopedId + oauthToken 검증 및 Firestore 저장 |
| `/syncMetaPurchases` | POST | Meta S2S viewer_purchases 조회 → Firestore 배치 쓰기 |

Functions base URL: `https://us-central1-vr-stepmaster.cloudfunctions.net`

### 프론트엔드 window.MetaAuth API

```javascript
window.MetaAuth.init()             // Meta OAuth 팝업 열기
window.MetaAuth.sync()             // 구매 내역 강제 동기화
window.MetaAuth.getPurchases()     // Firestore에서 구매 목록 반환
window.MetaAuth.getRecommendations(purchases) // 미보유 아이템 추천
window.MetaAuth.isLinked()         // Meta 연동 여부 (boolean)
```

### SKU 목록 (ALL_SKUS)

| SKU | 이름 | 가격 |
|-----|------|------|
| `taekwondo_basic` | 태권도 베이직 | ₩9,900 |
| `taekwondo_poomsae` | 태권도 품새 풀팩 | ₩19,900 |
| `yoga_beginner` | 요가 입문 | ₩7,900 |
| `yoga_advanced` | 요가 어드밴스드 | ₩14,900 |
| `dance_kpop` | K-POP 댄스 | ₩12,900 |
| `health_full` | 헬스 풀팩 | ₩16,900 |
| `taichi_basic` | 태극권 입문 | ₩8,900 |

> ⚠️ SKU는 Meta Developer Dashboard → Add-ons 탭과 반드시 일치해야 함

### Secrets 관리

```bash
# Firebase Secret Manager (절대 코드에 직접 넣지 말 것)
firebase functions:secrets:set META_APP_ID
firebase functions:secrets:set META_APP_SECRET
```

### user-info-page Meta 섹션 구조

```
user-info-page
├── 프로필 카드 (기존)
├── 빠른 액세스 / 로그아웃 (기존)
├── [섹션 A] #meta-link-banner      ← 미연동 시 표시
├── [섹션 B] #meta-purchases-section ← 연동 후 표시 (내 VR 콘텐츠)
└── [섹션 C] #meta-recommendations-section ← 항상 표시 (추천 + 프로모 배너)
```

### 보안 원칙

1. **App Secret 프론트엔드 노출 절대 금지** — Firebase Secret Manager에서만 관리
2. **metaPurchases 서브컬렉션 직접 쓰기 금지** — Firestore Rules에서 `allow write: if false`
3. **Meta 연동 필드(`metaLinked`, `metaUserId`) 프론트 직접 수정 금지** — Rules에서 `affectedKeys` 차단
4. **CORS 허용 오리진** — `https://stepmaster.io` + `http://localhost:8080`만 허용
