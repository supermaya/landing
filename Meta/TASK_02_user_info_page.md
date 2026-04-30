# TASK 02 — `index.html` user-info-page 섹션 확장

## 목적
기존 `user-info-page`에 Meta 구매 아이템 목록, 추천 아이템, 프로모션 배너 섹션을 추가한다.

## 작업 파일
- **수정**: `index.html` (소스 원본)
- **동기화**: `public/index.html`
- **수정**: `src/styles/main.css` (신규 CSS 추가)
- **동기화**: `public/src/styles/main.css`
- **참조**: TASK 01의 `metaAuth.js` (window.MetaAuth 사용)

---

## 작업 1 — `index.html` 수정

### 1-1. `<head>` — metaAuth.js 모듈 import 추가

기존 `<script type="module">` 안에 추가:
```html
import { syncMetaPurchases, getMetaPurchases, getRecommendations, isMetaLinked, initMetaAuth }
  from './src/js/metaAuth.js';
```

---

### 1-2. user-info-page 섹션 구조

기존 user-info-page 내부에 아래 3개 섹션을 **순서대로** 추가한다.
기존 회원 정보 영역(이름, 이메일, 로그아웃 버튼) 아래에 배치.

---

#### 섹션 A — Meta 계정 연동 배너 (미연동 상태에서만 표시)

```
id: meta-link-banner
조건: isMetaLinked() === false 일 때만 표시 (기본 표시)
숨김 조건: isMetaLinked() === true

UI 구성:
- 아이콘: Meta Quest 로고 이미지 or SVG 아이콘 (텍스트 대체 가능)
- 타이틀: "Meta Quest 계정 연동"
- 설명: "연동하면 구매한 VR 콘텐츠를 여기서 바로 확인할 수 있습니다"
- 버튼 id="btn-meta-link": "Meta Quest 연동하기"
  → 클릭 시 window.MetaAuth.init() 호출
- 스타일: 둥근 카드, 파란색 계열 배경 (Tailwind: bg-blue-50 border border-blue-200)
```

---

#### 섹션 B — 내 VR 아이템 (연동 후 표시)

```
id: meta-purchases-section
조건: isMetaLinked() === true 일 때만 표시

UI 구성:
- 섹션 헤더:
  - 타이틀: "내 VR 콘텐츠"
  - 우측에 "새로고침" 버튼 id="btn-sync-purchases"
    → 클릭 시 window.MetaAuth.sync() 호출 후 renderPurchases() 재실행
    → 로딩 중 스피너 표시

- 구매 아이템 그리드 id="purchases-grid":
  - 각 아이템 카드 구조:
    ```
    [이미지 영역 — 없으면 gradient placeholder]
    [아이템명 — bold]
    [설명 — 작은 텍스트]
    [구매일 — 날짜 포맷: YYYY.MM.DD]
    [상태 뱃지: "보유중" — 초록색]
    ```
  - 그리드: 2열 (모바일) / 3열 (md 이상) / 4열 (lg 이상)

- 빈 상태 id="purchases-empty" (아이템 없을 때):
  - 텍스트: "아직 구매한 콘텐츠가 없습니다"
  - 서브텍스트: "Meta Quest 스토어에서 StepMaster 콘텐츠를 구매해보세요"
  - 버튼: "Meta Quest 스토어 바로가기" → href="https://www.meta.com/experiences/" target="_blank"
```

---

#### 섹션 C — 추천 아이템 + 프로모션

```
id: meta-recommendations-section
조건: 항상 표시 (비연동 사용자에게는 전체 아이템 목록으로 표시)

UI 구성:
- 섹션 헤더: "추천 콘텐츠"
  - 연동 사용자: "아직 경험하지 못한 콘텐츠"
  - 비연동 사용자: "StepMaster VR 콘텐츠"

- 프로모션 배너 id="promo-banner":
  - 배경: 그라데이션 (Tailwind: bg-gradient-to-r from-purple-600 to-blue-600)
  - 텍스트: "첫 구매 20% 할인 — 쿠폰코드 STEP20"
  - 유효기간 표시
  - 복사 버튼: 클릭 시 클립보드에 'STEP20' 복사 + 토스트 메시지

- 추천 아이템 그리드 id="recommendations-grid":
  - 각 추천 카드 구조:
    ```
    [이미지 영역]
    [promoTag 뱃지: 'NEW' / 'BEST' — 있을 때만]
    [아이템명]
    [설명]
    [가격]
    [버튼: "Meta Quest에서 구매" → Meta 스토어 링크]
    ```
  - 그리드: 2열 (모바일) / 3열 (md 이상)
```

---

## 작업 2 — JavaScript 로직 (index.html 내 module 스크립트에 추가)

### `renderPurchases()` 함수
```
1. purchases-grid, purchases-empty 숨김/표시 초기화
2. window.MetaAuth.getPurchases() 호출
3. 결과가 빈 배열이면: purchases-empty 표시
4. 결과가 있으면: purchases-grid에 카드 HTML 동적 생성 후 삽입
5. 날짜 포맷: grantTime(timestamp) → 'YYYY.MM.DD'
```

### `renderRecommendations(purchases)` 함수
```
1. window.MetaAuth.getRecommendations(purchases) 호출
2. recommendations-grid에 카드 HTML 동적 생성 후 삽입
3. promoTag 있으면 뱃지 추가
4. 추천 아이템 없으면 섹션 전체 숨김
```

### `initUserInfoMeta()` 함수 (user-info-page 진입 시 호출)
```
1. isMetaLinked() 확인
2. true:
   - meta-link-banner 숨김
   - meta-purchases-section 표시
   - renderPurchases() 호출
   - renderRecommendations(purchases) 호출
3. false:
   - meta-link-banner 표시
   - meta-purchases-section 숨김
   - renderRecommendations([]) 호출 (전체 목록 표시)
```

### 이벤트 연결
```javascript
// Meta 연동 완료 이벤트 수신 (metaAuth.js가 dispatch)
window.addEventListener('metaPurchasesUpdated', () => {
  initUserInfoMeta();
});

// user-info-page 진입 시 자동 실행
// 기존 showPage() 함수 or router.js의 페이지 전환 시점에 연결
// user-info-page 표시될 때: initUserInfoMeta() 호출
```

---

## 작업 3 — `src/styles/main.css` 추가 스타일

```css
/* Meta 연동 배너 */
.meta-link-banner {
  background: linear-gradient(135deg, #e8f4fd 0%, #dbeafe 100%);
  border: 1px solid #93c5fd;
  border-radius: 12px;
  padding: 20px 24px;
}

/* 구매 아이템 카드 */
.purchase-card {
  border-radius: 12px;
  overflow: hidden;
  background: var(--card-bg, #fff);
  border: 1px solid var(--border-color, #e5e7eb);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.purchase-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0,0,0,0.1);
}

/* 보유중 뱃지 */
.badge-owned {
  background: #d1fae5;
  color: #065f46;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 99px;
}

/* 프로모 뱃지 */
.badge-promo {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
}
.badge-new { background: #dbeafe; color: #1e40af; }
.badge-best { background: #fef3c7; color: #92400e; }

/* 추천 카드 이미지 placeholder */
.card-img-placeholder {
  width: 100%;
  aspect-ratio: 16/9;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 32px;
}

/* 프로모션 배너 */
.promo-banner {
  border-radius: 12px;
  padding: 20px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  color: white;
}

/* 동기화 스피너 */
.sync-spinner {
  width: 16px; height: 16px;
  border: 2px solid #e5e7eb;
  border-top-color: #6366f1;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
```

---

## 완료 기준
- [ ] meta-link-banner 섹션 구현 (비연동 상태 UI)
- [ ] meta-purchases-section 구현 (구매 목록 그리드)
- [ ] meta-recommendations-section 구현 (추천 + 프로모 배너)
- [ ] renderPurchases() 함수 구현
- [ ] renderRecommendations() 함수 구현
- [ ] initUserInfoMeta() 함수 구현 및 페이지 진입 시 연결
- [ ] metaPurchasesUpdated 이벤트 리스너 등록
- [ ] CSS 스타일 추가
- [ ] public/ 동기화 완료
