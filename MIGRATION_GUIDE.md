# FastComet → Firestore 마이그레이션 완료 가이드

## 마이그레이션 개요

이 프로젝트는 FastComet 서버에서 Firebase Firestore로 성공적으로 마이그레이션되었습니다.

## 변경 사항

### 1. Firestore Security Rules
`firestore.rules` 파일이 업데이트되어 다음 기능을 지원합니다:
- **콘텐츠 카드** (`settings/contentCards`): 모든 사용자가 읽을 수 있고, 인증된 사용자만 쓸 수 있음
- **사용자 데이터** (`users/{userId}`): 본인 데이터만 읽고 쓸 수 있음
- **이메일 수집** (`email_signups/{emailId}`): 누구나 생성 가능, 인증된 사용자만 읽기 가능

### 2. 이메일 수집 기능 (index.html)
무료 체험 신청 폼이 Firestore에 연동되었습니다:
- **위치**: index.html의 두 곳 (line 2891, line 3519)
- **저장 컬렉션**: `email_signups`
- **저장 데이터**:
  - email: 사용자가 입력한 이메일
  - timestamp: 신청 시간 (ISO 8601 형식)
  - source: 폼 출처 (예: 'free_trial_form', 'legacy_free_trial_form')
  - userAgent: 브라우저 정보
  - language: 사용자 언어 설정

### 3. 회원가입/로그인 (index.html)
Firebase Authentication과 Firestore가 통합되었습니다:
- **이메일/비밀번호 회원가입**: 사용자 정보를 `users` 컬렉션에 저장
- **Google 로그인**: 신규 사용자의 경우 자동으로 `users` 컬렉션에 기본 정보 저장
- **저장 데이터**:
  - email: 사용자 이메일
  - name: 사용자 이름
  - role: 역할 (user, creator, admin)
  - createdAt: 가입 시간
  - photoURL: 프로필 사진 URL

### 4. 관리자 페이지 (admin.html)
관리자 페이지에 새로운 기능이 추가되었습니다:
- **Firebase 설정 통일**: index.html과 동일한 Firebase 프로젝트 사용
- **이메일 수집 현황**: `email_signups` 컬렉션의 데이터를 테이블 형태로 표시
- **새로고침 버튼**: 최신 데이터를 실시간으로 확인 가능
- **콘텐츠 카드 관리**: 기존 기능 유지

## 배포 완료 사항

✅ Firestore security rules 배포 완료
✅ index.html 이메일 수집 기능 Firestore 연동
✅ admin.html 이메일 현황 조회 기능 추가
✅ Firebase 설정 통일

## 테스트 방법

### 1. 로컬 개발 환경
```bash
# Firebase 에뮬레이터 시작
firebase emulators:start
```

에뮬레이터는 다음 포트에서 실행됩니다:
- Firestore: http://localhost:8080
- Auth: http://localhost:9099
- Emulator UI: http://localhost:4000

### 2. 프로덕션 테스트

#### 이메일 수집 테스트
1. index.html을 브라우저에서 열기
2. 무료 체험 신청 폼에 이메일 입력
3. admin.html에서 로그인하여 수집된 이메일 확인

#### 회원가입 테스트
1. index.html에서 회원가입 버튼 클릭
2. 이메일/비밀번호로 회원가입
3. Firebase Console → Firestore → users 컬렉션에서 데이터 확인

#### 콘텐츠 카드 관리 테스트
1. admin.html에 로그인
2. 콘텐츠 카드 이미지 URL 또는 텍스트 수정
3. "전체 저장" 버튼 클릭
4. index.html을 새로고침하여 변경사항 확인

## Firebase Console 링크

- **프로젝트 콘솔**: https://console.firebase.google.com/project/vr-stepmaster/overview
- **Firestore 데이터베이스**: https://console.firebase.google.com/project/vr-stepmaster/firestore
- **Authentication**: https://console.firebase.google.com/project/vr-stepmaster/authentication

## 데이터 구조

### email_signups 컬렉션
```javascript
{
  email: "user@example.com",
  timestamp: "2025-10-15T12:00:00.000Z",
  source: "free_trial_form",
  userAgent: "Mozilla/5.0...",
  language: "ko-KR"
}
```

### users 컬렉션
```javascript
{
  email: "user@example.com",
  name: "홍길동",
  role: "user", // user, creator, admin
  createdAt: "2025-10-15T12:00:00.000Z",
  photoURL: "https://..."
}
```

### settings/contentCards 문서
```javascript
{
  cards: [
    {
      id: "taekwondo",
      title: "태권도",
      imageUrl: "https://...",
      description: ["...", "...", "..."],
      buttonText: "태권도 시작하기"
    },
    // ... 더 많은 카드
  ],
  updatedAt: "2025-10-15T12:00:00.000Z"
}
```

## 주의사항

1. **API 키 보안**: firebase-config.js 파일의 API 키가 불완전합니다. 실제 배포 시 완전한 API 키로 업데이트해야 합니다.

2. **관리자 계정**: admin.html 로그인 시 admin@metamotion.io 계정을 사용합니다. 이 계정을 Firebase Authentication에 생성해야 합니다.

3. **CORS 설정**: 로컬 개발 시 파일:// 프로토콜이 아닌 로컬 웹 서버를 사용해야 합니다 (예: `python -m http.server` 또는 `npx serve`).

## 다음 단계

- [ ] Firebase Hosting 설정 및 배포
- [ ] 이메일 자동 응답 설정 (Cloud Functions)
- [ ] Analytics 설정
- [ ] 백업 및 복구 전략 수립

## 문제 해결

### Firestore 권한 오류
- Firebase Console에서 Firestore rules가 제대로 배포되었는지 확인
- 사용자가 로그인되어 있는지 확인 (인증이 필요한 작업의 경우)

### 이메일 수집이 안 됨
- 브라우저 콘솔에서 에러 메시지 확인
- Firebase 프로젝트 ID가 올바른지 확인
- Firestore가 활성화되어 있는지 확인

### 관리자 페이지 로그인 안 됨
- admin@metamotion.io 계정이 Firebase Authentication에 생성되어 있는지 확인
- Firebase 설정이 올바른지 확인
