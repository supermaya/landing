# StepMaster "StepMaster가 다른 이유" 섹션 관리 가이드

## 📋 목차
1. [개요](#개요)
2. [파일 구조](#파일-구조)
3. [설치 및 설정](#설치-및-설정)
4. [사용 방법](#사용-방법)
5. [데이터 구조](#데이터-구조)
6. [보안 규칙](#보안-규칙)
7. [트러블슈팅](#트러블슈팅)

---

## 개요

StepMaster 랜딩페이지의 "StepMaster가 다른 이유" 섹션을 Firebase Firestore와 Storage를 활용하여 동적으로 관리할 수 있는 시스템입니다.

### 주요 기능
- ✅ 랜딩페이지에서 Firestore 데이터를 기반으로 동적 렌더링
- ✅ 관리자 페이지에서 CRUD(생성/수정/삭제) 관리
- ✅ Firebase Storage를 통한 아이콘 이미지 업로드
- ✅ 정렬 순서 및 활성화 여부 관리
- ✅ 실시간 미리보기 및 즉시 반영

---

## 파일 구조

```
Landing/
├── components/
│   ├── why-stepmaster.js           # 랜딩페이지 렌더링 컴포넌트
│   └── admin-why-features.js       # 관리자 페이지 CRUD 컴포넌트
│
├── lib/
│   ├── whyFeatures.js              # Firestore CRUD 헬퍼 함수
│   └── storage.js                  # Firebase Storage 헬퍼 함수
│
├── index.html                       # 랜딩페이지 (수정됨)
├── admin.html                       # 관리자 페이지 (수정됨)
│
├── firestore.rules                  # Firestore 보안 규칙 (업데이트됨)
├── storage.rules                    # Storage 보안 규칙 (업데이트됨)
│
└── WHY_FEATURES_README.md          # 이 문서
```

---

## 설치 및 설정

### 1. Firebase 보안 규칙 배포

#### Firestore 규칙 배포
```bash
firebase deploy --only firestore:rules
```

#### Storage 규칙 배포
```bash
firebase deploy --only storage:rules
```

### 2. 초기 데이터 추가 (선택사항)

관리자 페이지(admin.html)에 로그인하여 "StepMaster가 다른 이유" 탭으로 이동한 후, 다음 예시 데이터를 추가할 수 있습니다:

| 제목 | 설명 | 순서 |
|------|------|------|
| 모션캡처 기반 피드백 | VR 센서로 실시간 동작을 분석하여 정확한 자세 교정 피드백을 제공합니다 | 1 |
| VR 실시간 체험 | 몰입감 넘치는 VR 환경에서 마치 도장에 있는 것처럼 훈련할 수 있습니다 | 2 |
| 전문가 커리큘럼 | 고단자 사범이 직접 설계한 체계적인 커리큘럼으로 단계별 학습이 가능합니다 | 3 |
| 자세 점수(스코어링) | AI 기반 자세 분석으로 정확한 점수를 산출하여 향상도를 확인할 수 있습니다 | 4 |

### 3. 로컬 개발 서버 실행

```bash
# Firebase 로컬 호스팅
firebase serve
```

또는

```bash
# 간단한 HTTP 서버
python -m http.server 8000
# 또는
npx serve
```

브라우저에서 `http://localhost:8000` 접속

---

## 사용 방법

### 랜딩페이지 (index.html)

#### 자동 렌더링
- 페이지 로드 시 자동으로 Firestore에서 데이터를 가져와 렌더링됩니다
- `isActive: true`인 항목만 표시됩니다
- `order` 필드 기준 오름차순으로 정렬됩니다

#### 더미 데이터 모드
Firestore 연결 전 테스트를 위해 더미 데이터 모드를 사용할 수 있습니다:

```javascript
// components/why-stepmaster.js 파일에서
window.renderWhyStepMaster('why-stepmaster-list', true);  // true = 더미 데이터 사용
```

### 관리자 페이지 (admin.html)

#### 1. 로그인
1. `admin.html` 접속
2. Firebase 인증 이메일/비밀번호로 로그인

#### 2. "StepMaster가 다른 이유" 탭 선택
상단 네비게이션에서 "StepMaster가 다른 이유" 탭 클릭

#### 3. 새 항목 추가
1. **"새 항목 추가"** 버튼 클릭
2. 폼 작성:
   - **제목**: 기능 이름 (최대 50자)
   - **설명**: 기능 설명 (최대 200자)
   - **아이콘 이미지**: 이미지 파일 선택 (권장: 64x64 ~ 128x128px, 최대 5MB)
   - **정렬 순서**: 숫자 입력 (낮을수록 먼저 표시)
   - **랜딩페이지에 노출**: 체크박스로 활성화/비활성화
3. **"추가"** 버튼 클릭

#### 4. 항목 수정
1. 테이블에서 수정할 항목의 **"수정"** 버튼 클릭
2. 모달에서 내용 수정
3. 새 아이콘 이미지를 선택하지 않으면 기존 이미지 유지
4. **"수정"** 버튼 클릭

#### 5. 항목 삭제
1. 테이블에서 삭제할 항목의 **"삭제"** 버튼 클릭
2. 확인 다이얼로그에서 **"확인"** 클릭
3. Firestore 문서 및 Storage 이미지가 모두 삭제됨

#### 6. 활성화/비활성화 토글
- 테이블의 "활성화" 열에 있는 토글 스위치 클릭
- 즉시 Firestore에 반영됨
- 비활성화된 항목은 랜딩페이지에 표시되지 않음

---

## 데이터 구조

### Firestore 문서 구조

**컬렉션**: `whyStepMasterFeatures`

**문서 필드**:
```javascript
{
  id: string,              // 문서 ID (자동 생성)
  title: string,           // 기능 제목 (필수)
  description: string,     // 기능 설명 (필수)
  iconUrl: string,         // 아이콘 이미지 URL (필수)
  order: number,           // 정렬 순서 (기본값: 0)
  isActive: boolean,       // 활성화 여부 (기본값: true)
  createdAt: timestamp,    // 생성 시간 (자동)
  updatedAt: timestamp     // 수정 시간 (자동)
}
```

### 예시 문서
```json
{
  "id": "abc123",
  "title": "모션캡처 기반 피드백",
  "description": "VR 센서로 실시간 동작을 분석하여 정확한 자세 교정 피드백을 제공합니다",
  "iconUrl": "https://firebasestorage.googleapis.com/.../icon.png",
  "order": 1,
  "isActive": true,
  "createdAt": "2025-01-15T10:30:00Z",
  "updatedAt": "2025-01-15T10:30:00Z"
}
```

### Firebase Storage 경로

아이콘 이미지는 다음 경로에 저장됩니다:
```
/why-features/{timestamp}_{random}_{filename}
```

예시:
```
/why-features/1737036000_a7b3c9d_motion-capture-icon.png
```

---

## 보안 규칙

### Firestore 규칙

```javascript
// whyStepMasterFeatures 컬렉션
match /whyStepMasterFeatures/{featureId} {
  allow read: if true;  // 누구나 읽기 가능 (랜딩페이지 표시용)
  allow create, update, delete: if request.auth != null;  // 인증된 사용자만 쓰기
}
```

### Storage 규칙

```javascript
// why-features 폴더
match /why-features/{fileName} {
  allow read: if true;  // 누구나 읽기 가능
  allow write, delete: if request.auth != null;  // 인증된 사용자만 쓰기/삭제
}
```

---

## 트러블슈팅

### 1. 랜딩페이지에 데이터가 표시되지 않음

#### 원인 및 해결방법

**a) Firebase 초기화 문제**
```javascript
// 브라우저 콘솔에서 확인
console.log(window.firebaseDB);  // undefined가 아니어야 함
```
해결: `index.html`의 Firebase SDK 초기화 코드 확인

**b) Firestore 규칙 문제**
- Firebase Console > Firestore > 규칙 확인
- `whyStepMasterFeatures` 컬렉션 읽기 권한 확인

**c) 데이터가 없음**
- Firebase Console > Firestore에서 `whyStepMasterFeatures` 컬렉션 확인
- 관리자 페이지에서 데이터 추가

**d) isActive가 false**
- 관리자 페이지에서 해당 항목의 활성화 토글 확인

### 2. 관리자 페이지에서 데이터를 추가할 수 없음

#### 원인 및 해결방법

**a) 로그인 문제**
- 관리자 계정으로 로그인되어 있는지 확인
- Firebase Console > Authentication에서 사용자 확인

**b) Firestore 규칙 문제**
```bash
# 규칙 재배포
firebase deploy --only firestore:rules
```

**c) 네트워크 오류**
- 브라우저 개발자 도구 > Network 탭에서 오류 확인
- Firebase 프로젝트 설정 확인

### 3. 이미지 업로드가 실패함

#### 원인 및 해결방법

**a) 파일 크기 초과**
- 최대 5MB 제한 확인
- 이미지 압축 후 재시도

**b) 파일 형식 문제**
- 지원 형식: JPEG, PNG, GIF, WebP, SVG
- 올바른 형식인지 확인

**c) Storage 규칙 문제**
```bash
# 규칙 재배포
firebase deploy --only storage:rules
```

**d) 권한 문제**
- Firebase Console > Storage > 규칙 확인
- 인증된 사용자로 로그인되어 있는지 확인

### 4. CORS 오류 발생

#### 해결방법
Firebase Storage CORS 설정:

1. `cors.json` 파일 생성:
```json
[
  {
    "origin": ["*"],
    "method": ["GET", "HEAD", "PUT", "POST", "DELETE"],
    "maxAgeSeconds": 3600
  }
]
```

2. Firebase CLI로 배포:
```bash
gsutil cors set cors.json gs://your-project-id.appspot.com
```

### 5. 콘솔 에러 메시지 해석

| 에러 메시지 | 원인 | 해결방법 |
|------------|------|---------|
| `Firebase Firestore가 초기화되지 않았습니다` | Firebase SDK 미초기화 | Firebase 설정 확인 |
| `Required fields are missing` | 필수 필드 누락 | 제목, 설명, 아이콘 모두 입력 |
| `Invalid file type` | 지원하지 않는 파일 형식 | JPEG, PNG 등 지원 형식 사용 |
| `File size exceeds 5MB limit` | 파일 크기 초과 | 이미지 압축 또는 작은 파일 선택 |
| `Permission denied` | 권한 없음 | 관리자 계정으로 로그인 |

---

## API 참조

### lib/whyFeatures.js

```javascript
// 활성화된 기능 목록 가져오기
await getWhyFeatures(db);

// 모든 기능 목록 가져오기 (관리자용)
await getAllWhyFeatures(db);

// 특정 기능 가져오기
await getWhyFeatureById(db, id);

// 기능 추가
await createWhyFeature(db, {
  title: '제목',
  description: '설명',
  iconUrl: 'URL',
  order: 1,
  isActive: true
});

// 기능 수정
await updateWhyFeature(db, id, {
  title: '새 제목'
});

// 기능 삭제
await deleteWhyFeature(db, id);

// 활성화 토글
await toggleWhyFeature(db, id, true);
```

### lib/storage.js

```javascript
// 이미지 업로드
const url = await uploadImage(storage, file, 'why-features', (progress) => {
  console.log(`업로드 진행률: ${progress}%`);
});

// 이미지 삭제
await deleteImage(storage, fileUrl);

// 폴더 내 이미지 목록
const files = await listImagesInFolder(storage, 'why-features');

// 미리보기 URL 생성
const previewUrl = await createImagePreview(file);
```

---

## 라이센스 및 기여

이 프로젝트는 StepMaster 팀의 내부 프로젝트입니다.

**개발자**: Claude Code Assistant
**마지막 업데이트**: 2025-01-15

---

## 추가 지원

문제가 계속되면 다음을 확인하세요:

1. Firebase Console에서 프로젝트 설정 확인
2. 브라우저 개발자 도구 콘솔 확인
3. Firebase CLI 최신 버전 확인: `firebase --version`
4. 네트워크 연결 상태 확인

**Firebase 공식 문서**:
- Firestore: https://firebase.google.com/docs/firestore
- Storage: https://firebase.google.com/docs/storage
- Security Rules: https://firebase.google.com/docs/rules
