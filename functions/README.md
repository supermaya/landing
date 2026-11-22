# Meta Quest Functions 배포 설정

Meta Quest 앱 동기화와 홈페이지 계정 연결을 배포하기 전에 Firebase Functions Secret을 설정한다.

```powershell
firebase functions:secrets:set META_APP_ID
firebase functions:secrets:set META_APP_SECRET
firebase functions:secrets:set META_ORG_ID
npm run deploy
```

- `META_APP_ID`: Unity `Assets/Resources/OculusPlatformSettings.asset`의 모바일 App ID와 같은 값 (`7047676595341307`)
- `META_APP_SECRET`: 위 앱의 서버 전용 App Secret
- `META_ORG_ID`: Meta Developer Dashboard의 Team/Organization ID

Meta Developer Dashboard의 **Team > SSO**에 다음 로그인 URI도 등록한다.

```text
https://us-central1-vr-stepmaster.cloudfunctions.net/metaCallback
```

`npm run deploy`는 `predeploy`에서 TypeScript를 먼저 빌드하므로 `lib/`가 오래된 상태로 배포되지 않는다. User Verification을 운영 계정에 사용하려면 Meta Data Use Checkup(DUC) 승인도 확인한다.
