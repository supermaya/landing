# Asset Admin Functions staging

이 디렉터리는 Landing의 기존 Functions와 분리된 Firebase Functions codebase용 소스입니다.
실제 배치 시 `asset-admin-functions/` 같은 독립 source로 복사하고 Firebase 설정에
`codebase: "asset-admin"`을 지정해야 합니다. 기존 Landing `functions/src/index.ts`에
병합하거나 기본 codebase 전체를 배포하지 않습니다.

## Callable API

- `getAssetReleaseDashboard({})`
- `saveAssetReleaseDraft({ baseRevision, catalog, settings, note? })`
- `queueAssetReleaseJob({ action: "refresh" })`
- `queueAssetReleaseJob({ action: "validate", draftRevision })`
- `queueAssetReleaseJob({ action: "prepare", draftRevision, generation, pruneStaging })`
- `queueAssetReleaseJob({ action: "resume_manifest", sourceJobId, metaVerificationConfirmed: true })`
- `queueAssetReleaseJob({ action: "retry_release", sourceJobId })`
- `approveAssetRelease({ preparedJobId, expectedManifestSha256, expectedConfigSha256 })`
- `cancelAssetReleaseJob({ jobId, reason? })`

Dashboard 응답은 singleton 계약인 `{ draft, currentRelease, jobs, runners }`를 사용합니다.
초기 상태에는 `draft`와 `currentRelease`가 `null`, 배열은 빈 배열입니다. Windows
runner의 `refresh`가 로컬 settings/catalog로 최초 draft를 bootstrap합니다.

Firestore 문서는 `assetReleaseState/draft`, `assetReleaseState/current`,
`assetReleaseJobs/{jobId}`, `assetReleaseRunners/{runnerId}`를 사용합니다. prepare 성공
작업은 `awaiting_approval`이 됩니다. 승인은 그 작업을 `upload_queued`로 바꾸고,
별도의 `action: "release"`, `status: "upload_queued"` 작업을 원자적으로 생성합니다.
prepare 요청은 `assetReleaseGenerations/{generation}`도 함께 예약합니다. 한 번 사용한
generation은 실패·취소 후에도 재사용하지 않으며 승인과 취소 상태가 예약 문서에
연결됩니다. 서버가 만드는 모든 실행 job과 generation 예약은 대상
`appId: "7047676595341307"`, `channel: "alpha"`를 명시하며 Windows runner도 두 값을
claim 이후 다시 검증합니다.

draft 저장 시 settings/catalog 전체 JSON의 안전한 깊이와 자료형을 확인하고, 정규화된
두 JSON의 합산 크기를 250,000 bytes 이하로 제한합니다. 파이프라인 필드의 앞뒤 공백은
자동 수정하지 않고 요청을 거절합니다. SKU와 fileName은 `settings.json`, `*.manifest`,
`.`/`..`, Windows 장치명과 경로·예약문자를 조기에 거절합니다. settings 최상위의 향후
확장 필드는 보존하지만 `bundles`/`packages`와 각 항목 계약은 엄격히 검사합니다.

`pruneStaging`은 prepare에서만 허용되는 엄격한 boolean입니다. UI의
`PRUNE <generation>` 재입력 확인과 별개로 서버가 action별 스키마와 감사 기록을
검사합니다. `resume_manifest`는 source release 작업이 `requires_review`이고 worker가
`artifacts.pendingManifestReceipt.canResume: true`를 기록했으며 관리자가 Meta Dashboard의
처리·보안 검사·alpha Asset File 연결 확인을 `metaVerificationConfirmed: true`로 명시한 경우에만 허용됩니다. 호출
시마다 public 밖의 pending receipt/payload 쌍이 모두 존재하는지 먼저 확인하고, receipt schema 3의 `state=awaiting_meta_verification`, Meta App ID, `channel=alpha`,
선택적 Meta build ID, generation/entryCount/manifest·manifest payload·APK·Meta config
SHA-256/업로드 시각을 검사합니다. manifest payload SHA-256은 승인된 manifest SHA-256과
같아야 하고 보존된 payload의 실제 해시와도 일치해야 하며, 이 증거와
source release, prepared fingerprint, generation 예약을 다시 대조합니다. 실행 중인 attempt가
있으면 같은 UUID를 반환하고, `failed` 또는 `cancelled` attempt 뒤에는 새 UUID로 재시도합니다.
기존 attempt가 `requires_review`이면 자동 재개하지 않습니다.

미해결 pending receipt/payload 쌍 또는 둘 중 하나만 남은 orphan이 연결된 `requires_review` release가 있으면 새 `validate`와 `prepare`를
서버 transaction에서 거절합니다. 기존 Meta 업로드의 manifest 게시를 해결하기 전에 로컬
settings/catalog/policy 또는 생성 artifact를 바꾸어 복구 증거가 사라지는 것을 막기 위한 gate입니다.
draft 저장은 로컬 release artifact를 바꾸지 않으므로 계속 허용합니다.

`retry_release`는 source가 `action: release`, `status: failed`이고 reviewReason이 없으며
worker와 generation이 `failureStage: preflight`, `externalSideEffectStarted: false`,
`retryable: true`, `retrySafe: true`, `retryAction: release`를 모두 명시한 경우에만 새 release
attempt를 만듭니다.
필드가 없거나 외부 부작용 가능성이 있는 `requires_review` 작업은 재업로드하지 않습니다.
중복 요청은 이미 연결된 active/completed attempt를 반환하고, 그 attempt도 실패한 경우에는
최신 failed attempt를 source로 사용해야 합니다. 승인 재호출도 처음 승인한 manifest/config
hash와 같을 때만 idempotent하게 기존 release job을 반환합니다.

generation 정상 흐름은 `queued → preparing → awaiting_approval → upload_queued → releasing → requires_review → manifest_resume_queued → manifest_resuming → published`
입니다. 안전한 release preflight 실패는
`release_preflight_failed`, manifest 복구 대기는 `manifest_resume_queued`, 실행 중은
`manifest_resuming`, 복구 실패는 `manifest_resume_failed`, 취소는
`manifest_resume_cancelled`입니다. Meta 업로드 시작 이후 또는 lease 불명확 실패는
`requires_review`에 남겨 자동 재업로드를 금지합니다. resume 성공 transaction은 resume job,
source release, prepared job, generation, `assetReleaseState/current`를 함께 완료/게시 상태로 바꾸고 global lock을 해제합니다.

Dashboard는 worker의 nested artifact를 상위 manifest/config hash, 제한된 JSON preview,
staging 누락/초과 목록과 pending receipt/payload 검증 결과의 allowlist 요약으로 정규화합니다. 로그는 작업당 최근 8행,
행당 400자로 다시 제한하고 알려진 credential 형태를 한 번 더 마스킹합니다. 전체 raw
JSON preview 예산도 128 KiB로 제한하고, preview가 생략돼도 크기가 제한된 manifest와
catalog 요약을 반환합니다.

쓰기 API는 최근 10분 안에 로그인한 관리자만 허용합니다. 관리자는
`assetReleaseAdmin: true` custom claim을 갖거나, 이메일 인증이 완료된
`admin@metamotion.io` 계정이어야 합니다.

## 로컬 검증

```powershell
cd .\Tools\AssetSync\AdminIntegration\LandingStage\functions
npm ci
npm test
npm run check
npm run build
```

staging의 `firebase.asset-admin.json`은 실제 Landing에 이 디렉터리를
`asset-admin-functions/`로 복사한 뒤 사용하는 독립 codebase 설정입니다.

```json
{
  "functions": [
    {
      "source": "asset-admin-functions",
      "codebase": "asset-admin",
      "runtime": "nodejs20"
    }
  ]
}
```

기존 default Functions와 합치지 말고 해당 codebase만 지정합니다.

```powershell
firebase deploy --config firebase.asset-admin.json --only functions:asset-admin --project vr-stepmaster
```

Firestore Rules는 프로젝트 전체에 하나만 적용되므로 staging의 병합본을 기존 Landing
rules와 대조한 뒤 별도 검토·배포해야 합니다. Asset release 컬렉션은 브라우저 직접
read/write가 모두 거부되고 callable/Admin SDK만 접근합니다.
