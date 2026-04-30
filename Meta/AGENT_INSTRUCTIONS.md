# AGENT INSTRUCTIONS — StepMaster Meta Quest 연동 구현

> 이 문서는 AI 에이전트(Antigravity IDE / Claude Code)가 순서대로 실행해야 할 작업 목록입니다.
> 각 TASK는 독립 파일로 상세 명세가 작성되어 있습니다. 반드시 순서를 지켜 실행하세요.

---

## 프로젝트 컨텍스트

- **프로젝트**: StepMaster Landing Page (AGENT.md 참조)
- **목적**: Meta Quest 구매 아이템 조회 → 랜딩페이지 표시 + 추천/프로모션 연동
- **Firebase 프로젝트**: `vr-stepmaster`
- **작업 루트**: `c:\Project\Landing\`

---

## 실행 전 필수 확인

```powershell
# 작업 전 현재 상태 백업
git add -A && git commit -m "before: Meta Quest integration"
```

---

## TASK 순서

### ✅ TASK 01 — `metaAuth.js` 생성
**파일**: `TASK_01_metaAuth.js`
**작업**:
1. `src/js/metaAuth.js` 생성 (6개 함수 + ALL_SKUS 상수 + window.MetaAuth 등록)
2. `public/src/js/metaAuth.js` 동기화

**완료 확인**:
```powershell
Test-Path "c:\Project\Landing\src\js\metaAuth.js"          # True
Test-Path "c:\Project\Landing\public\src\js\metaAuth.js"   # True
```

---

### ✅ TASK 02 — `user-info-page` UI 확장
**파일**: `TASK_02_user_info_page.md`
**선행 조건**: TASK 01 완료
**작업**:
1. `index.html` 수정 — metaAuth.js import + 3개 섹션 HTML 추가
2. `src/styles/main.css` 수정 — Meta 연동 관련 CSS 추가
3. index.html 내 JS 함수 추가 (renderPurchases, renderRecommendations, initUserInfoMeta)
4. public/ 동기화

**완료 확인**:
```javascript
// 브라우저 콘솔에서 확인 (http://localhost:8080)
document.getElementById('meta-link-banner')           // Element 존재
document.getElementById('meta-purchases-section')     // Element 존재
document.getElementById('meta-recommendations-section') // Element 존재
typeof window.MetaAuth.init                           // 'function'
typeof window.MetaAuth.getPurchases                   // 'function'
```

---

### ✅ TASK 03 — Firebase Functions 구현
**파일**: `TASK_03_firebase_functions.md`
**선행 조건**: TASK 01 완료
**작업**:
1. `firebase init functions` (TypeScript)
2. Secrets 설정: META_APP_ID, META_APP_SECRET
3. `functions/src/metaApi.ts` 구현
4. `functions/src/index.ts` 구현 (4개 Functions)
5. firebase.json 수정
6. 배포

**완료 확인**:
```bash
# 배포 후 엔드포인트 확인
curl https://us-central1-vr-stepmaster.cloudfunctions.net/metaAuthUrl \
  -H "Authorization: Bearer {TEST_FIREBASE_ID_TOKEN}"
# { "authUrl": "https://auth.oculus.com/..." } 반환 확인
```

---

### ✅ TASK 04 — Firestore 보안 규칙 업데이트
**파일**: `TASK_04_firestore_rules.md`
**선행 조건**: TASK 03 완료 (Admin SDK 쓰기 구조 확정 후)
**작업**:
1. `firestore.rules` 수정
2. Emulator 테스트
3. 배포

**완료 확인**:
```bash
firebase deploy --only firestore:rules
# ✓ firestore: released rules 확인
```

---

## 최종 배포

모든 TASK 완료 후:
```bash
# 전체 배포
firebase deploy

# 또는 개별 배포
firebase deploy --only hosting
firebase deploy --only functions
firebase deploy --only firestore:rules
```

---

## 작업 중 주의사항

1. **App Secret 절대 노출 금지** — firebase.js, index.html, 어떤 프론트엔드 파일에도 포함 금지
2. **소스-public 동기화** — `src/` 수정 후 반드시 `public/` 복사
3. **SKU 목록 일치** — `metaAuth.js`의 `ALL_SKUS`와 Meta Developer Dashboard Add-ons SKU가 동일해야 함
4. **DUC 심사** — Meta Developer Dashboard에서 User Profile 권한 DUC 제출 필요 (개발 중에는 테스트 계정으로 우회 가능)
5. **CORS origin** — Functions 배포 후 stepmaster.io 도메인에서 테스트 필수

---

## 에이전트 실행 방식

각 TASK 파일을 열고 **완료 기준 체크리스트**를 하나씩 체크하며 진행.
체크리스트 항목이 모두 완료된 후 다음 TASK로 이동.

```
TASK_01 완료 → TASK_02 시작
TASK_02 완료 → TASK_03 시작  (병렬 가능: TASK_02와 TASK_03은 독립적)
TASK_03 완료 → TASK_04 시작
TASK_04 완료 → 전체 배포
```
