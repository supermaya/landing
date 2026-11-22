# stepmaster.io 회원 VR 기록 (My Page) 구현

작성일: 2026-11-21 (KST)
범위: 홈페이지 회원이 My Page에서 구매한 유료 DLC, 콘텐츠별 전체 연습 횟수, Contest 이력(점수·횟수), 마지막 활동을 확인
상태: 코드 작성 + 로컬 검증 완료 / **배포·기기 테스트 전**

> 키·App Secret·사용자 ID는 이 문서에 적지 않는다.

---

## 1. 결정 사항 (11/21)

| 항목 | 결정 |
|---|---|
| 계정 연동 | 기존 홈페이지 [Meta Quest 연동하기] (Meta SSO 팝업 → `users/{uid}.metaUserId` = org-scoped ID). 아직 실제 동작 확인 전 |
| 저장 대상 | **모든 Quest 사용자** (Meta org-scoped ID 기준). 홈페이지 연동 전 기록도 연동하면 바로 보임 |
| 앱 버전 | 1134에 포함 |
| 구매 정보 | 앱이 보고한 영수증을 쓰지 않고, 조회할 때 서버가 Meta `verify_entitlement`로 직접 확인 (10분 캐시, 새로고침은 1분 1회) |
| 서버 위치 | `D:\Projects\Landing\functions` (홈페이지 Functions, TypeScript). ENCY `firebase/functions`의 `syncProgress`·`linkMetaAccount` 등은 쓰지 않음 |

## 2. 전체 흐름

```
Quest 앱 (1134+)
  연습 완료 / Contest 점수 / 앱 시작  → 기기 Outbox(progress-sync-outbox.json)에 먼저 저장
  → Meta User Proof + 기록 최대 20건  → POST syncVrProgress
        서버: proof 검증 → app-scoped → org-scoped 변환(캐시) → vr_members/{org} 에 반영
  (오프라인·실패 시 Outbox 보관 후 재시도)

홈페이지 My Page (로그인 + Meta 연동 회원)
  → GET getMyVrRecords (Firebase ID 토큰)
        서버: users/{uid}.metaUserId → vr_members/{org} + content/* 읽기
              + Meta verify_entitlement (패키지 4 + DLC 24) → 보유 여부
  → "내 VR 기록" 화면
```

## 3. Firestore

| 경로 | 내용 | 접근 |
|---|---|---|
| `vr_app_users/{appScopedId}` | org-scoped ID 변환 캐시 | 서버 전용 (규칙 없음 = 거부) |
| `vr_members/{org}` | `appScopedUserId`, `lastActivityAtMs`/`lastActivityAt`/`lastSeenAt`, `lastContentId`, `lastContentAtMs`, `totalPracticeCount`, `totalContestCount`, `appLaunchCount`, `versionCode`, `appVersion`, `firstSeenAt`, `entitlementCache` | 관리자 read (기존 규칙), 쓰기는 서버만 |
| `vr_members/{org}/content/{contentId}` | `practiceCount`, `lastPracticedAtMs`, `contestCount`, `bestScore`, `bestAtMs`, `metaBestScore`, `recentScores`(최근 10개), `lastPlayedAtMs` | 서버 전용 |
| `vr_members/{org}/progressEvents/{eventId}` | 중복 수신 방지 | 서버 전용 |

- 관리자 VR 회원 탭(`vr_members`)과 같은 문서를 쓰고 `lastSeenAt` 필드도 갱신한다. `syncVrMember`(관리자용 프로필 전송)는 앱에 아직 없음 — 그대로 둠.
- **Firestore 규칙 배포 불필요** (새 컬렉션은 규칙이 없어 브라우저 접근 거부). ENCY `firebase/firestore.rules`는 Landing 규칙과 다르므로 **ENCY에서 firestore 배포 금지**.

## 4. 서버 (Landing functions)

| 파일 | 내용 |
|---|---|
| `src/vrCatalog.ts` (신규) | 패키지 4 / 콘텐츠 26(연습) / Contest 13 / 유료 DLC 24, 한글·영문 이름. DLC SKU = `level_` + 소문자 contentId. settings.json이 바뀌면 함께 수정 |
| `src/vrProgress.ts` (신규) | `handleVrProgressSync`, `handleMyVrRecords` |
| `src/index.ts` | `syncVrProgress`, `getMyVrRecords` 추가 (secrets: META_APP_ID, META_APP_SECRET) |
| `src/vrMember.ts` | `verifyProof`, `getOrgScopedId` export만 추가 |
| `scripts/test-vr-progress.js` (신규) | 가짜 Firestore로 8개 시나리오 검사 → `npm run test:vr` |

`syncVrProgress` 규칙:
- 요청: `{metaUserId(app-scoped), nonce, versionCode, appVersion, events[≤50]}`, 이벤트 `practice_completed` / `contest_score` / `session_start`.
- 401: proof 실패 / 400: 형식 오류 / 503: Meta·서버 오류 / 200: `{accepted, duplicates, rejected[{eventId, reason}]}`.
- 콘텐츠는 서버 카탈로그로 다시 확인(클라이언트 category 무시). 점수 0~10,000,000 정수. 기기 시각이 180일 전~10분 후 범위를 벗어나면 서버 시각 사용.
- Contest 최고점 = max(1134 이후 최고점, 기록 당시 Meta 리더보드 최고점) → 1134 이전 최고점도 보임. 연습 횟수는 1134부터 집계.

`getMyVrRecords` 응답: `linked`, `played`, `lastActivityAtMs`, `lastContent`, `totals`, `purchases.status`(`ok`/`cached`/`needs-app-launch`/`error`), `packages[].contents[]`(보유·연습·Contest).
CORS: `stepmaster.io`, `www.stepmaster.io`, localhost:8080, Firebase Hosting 미리보기 채널(`vr-stepmaster--*.web.app`).

## 5. Quest 앱 (ENCY, 1134)

| 파일 | 변경 |
|---|---|
| `Assets/Resources/ProgressSyncConfig.json` | `enabled:true`, `syncProgressUrl` = `https://us-central1-vr-stepmaster.cloudfunctions.net/syncVrProgress`, 나머지 URL 비움 |
| `ProgressSyncRepository.cs` | `RecordSession()`(앱 시작, 미전송분은 최신 1건으로 대체) / Contest 이벤트에 `metaBestScore` / 진행 기록 최대 20건 묶음 전송 / 200 → 완료, 400·413·422 → 보내지 않음, 그 외(401·404·5xx·네트워크) → 재시도 / 구매 스냅샷은 URL이 없어 만들지 않음 / 에디터에서는 전송하지 않고 완료 처리 |
| `PrepSceneExecutor.cs` | 시작 단계 5(구매 목록) 뒤 `RecordSession()` (오프라인 실행도 기록 후 나중 전송) |

- 서버 배포 전에 1134를 테스트해도 기록은 기기에 남고(404 → 재시도) 배포 후 전송된다.

## 6. 홈페이지 (Landing)

| 파일 | 변경 |
|---|---|
| `index.html`, `public/index.html` (같은 내용) | My Page 섹션 B를 "내 VR 기록"으로 교체: 요약(마지막 활동·마지막 콘텐츠·전체 연습·Contest), 구매한 콘텐츠(패키지/단품), 콘텐츠별 기록(패키지별 접기, 연습 횟수·Contest 횟수·최고점·최근 점수 10개·마지막 플레이). 상태 안내: 미연동 / 기록 없음 / 오류 / 앱 실행 필요. 연동 버튼 성공 후 화면 갱신 |
| `src/js/metaAuth.js`, `public/src/js/metaAuth.js` | `getVrRecords({refresh})` 추가, 추천용 `ALL_SKUS`를 실제 패키지 4개로 교체 (예전 자리표시 SKU 제거) |

- 기존 `syncMetaPurchases`(viewer_purchases + org ID)는 그대로 두었지만 My Page는 더 이상 쓰지 않는다.
- 프로모션 배너(STEP20, ~2025.12.31)는 손대지 않음 — 기간이 지났으니 정리 필요.

## 7. 배포 순서 (`D:\Projects\Landing`)

1. **Secret 확인·재설정** — 11/13 App Secret 교체 때 ENCY의 `META_APP_ACCESS_TOKEN`만 바꿨으므로 Landing의 `META_APP_SECRET`은 예전 값일 수 있다.
   ```powershell
   cd D:\Projects\Landing
   firebase functions:secrets:get META_APP_ID      # 버전 목록만 표시 (값은 안 보임)
   firebase functions:secrets:get META_APP_SECRET
   firebase functions:secrets:get META_ORG_ID
   # 다시 넣기 (값은 화면·기록에 남기지 않음)
   $s = Read-Host "App secret" -AsSecureString
   [IO.File]::WriteAllText("$env:TEMP\ms.txt", [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)))
   firebase functions:secrets:set META_APP_SECRET --data-file "$env:TEMP\ms.txt"   # 재배포 질문에는 n
   Remove-Item "$env:TEMP\ms.txt"
   ```
2. **빌드·검사·함수 2개만 배포**
   ```powershell
   cd D:\Projects\Landing\functions
   npm install
   npm run test:vr          # all 8 passed
   cd ..
   firebase deploy --only functions:syncVrProgress,functions:getMyVrRecords
   ```
   - 함수 이름을 꼭 지정한다 (ENCY와 같은 default codebase를 쓰므로 전체 배포 금지).
   - 확인: `curl.exe -i https://us-central1-vr-stepmaster.cloudfunctions.net/getMyVrRecords` → 401 `login-required`.
3. **홈페이지 미리보기**: `firebase hosting:channel:deploy vrrecords --expires 3d` → 나온 주소에서 로그인 → 내 정보 확인.
   - `public/` 폴더 전체가 올라가므로 먼저 `git status`로 다른 미배포 변경이 섞여 있지 않은지 확인.
   - Meta 연동 팝업은 stepmaster.io에서만 동작(콜백 origin 제한) — 연동 테스트는 실제 사이트에서.
4. **실제 배포**: `firebase deploy --only hosting`
5. **Meta 연동 동작 확인** (처음): Meta Developer Dashboard → Team → SSO에 `https://us-central1-vr-stepmaster.cloudfunctions.net/metaCallback` 등록, `META_ORG_ID` 설정, 필요 시 Data Use Checkup. stepmaster.io → 내 정보 → [Meta Quest 연동하기] → `users/{uid}.metaLinked = true`.

## 8. 테스트

| 항목 | 확인 |
|---|---|
| 1134 기기, 앱 실행 | Firestore `vr_members/{org}` 생성, `appLaunchCount`, `lastActivityAt` |
| 연습 완료 | `content/{id}.practiceCount` +1, 회원 `totalPracticeCount` +1 |
| Contest | `contestCount`, `bestScore`, `recentScores`, `metaBestScore` |
| 비행기 모드 플레이 → 온라인 | 오프라인 기록이 묶음으로 전송 |
| 같은 기록 재전송 | `duplicates` (횟수 안 늘어남) |
| My Page (연동 전) | "Meta Quest 계정을 연동해 주세요" |
| My Page (연동, 앱 미실행) | "아직 VR 기록이 없습니다" |
| My Page (연동 + 기록) | 구매 패키지·단품 표시, 콘텐츠별 횟수, 마지막 활동 |
| 새로고침 | Meta 구매 다시 확인 (1분에 1번) |
| 서브 계정 | 서브 계정 Meta ID 기준으로 따로 기록 (메인 계정 기록과 섞이지 않음) |

## 9. 남은 결정·주의

- 개인정보 처리방침: 모든 Quest 사용자의 플레이 기록(Meta ID 기준)을 저장하므로 수집 항목·목적·보관 기간 문구 확인 필요.
- 보관 기간: `progressEvents`는 중복 방지용이라 계속 쌓인다 — 필요 시 TTL(예: 90일) 설정.
- 홈페이지 Meta 연동이 Meta SSO 설정 문제로 안 되면: 앱에 6자리 코드를 띄우고 홈페이지에서 입력하는 방식으로 대체 (서버 `vr_app_users`로 연결 가능).
- 관리자 VR 회원 탭에 콘텐츠별 기록 표시는 미구현 (데이터는 같은 문서에 있음).
