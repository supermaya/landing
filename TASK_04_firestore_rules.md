# TASK 04 — Firestore 보안 규칙 업데이트

## 목적
`metaPurchases` 서브컬렉션과 Meta 연동 필드에 대한 접근 제어를 추가한다.
Firebase Functions에서만 구매 데이터를 쓸 수 있도록 한다.

## 작업 파일
- **수정**: `firestore.rules`
- **배포**: `firebase deploy --only firestore:rules`

---

## 현재 규칙 (AGENT.md 기준)

```javascript
// 기존
match /users/{uid} {
  allow read, write: if request.auth.uid == uid;
}
```

---

## 변경 후 전체 규칙

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // ── 공개 읽기 컬렉션 ──────────────────────────────
    match /settings/{docId} {
      allow read: if true;
      allow write: if request.auth != null;
    }

    match /heroSlides/{slideId} {
      allow read: if true;
      allow write: if request.auth != null;
    }

    match /whyStepMasterFeatures/{id} {
      allow read: if true;
      allow write: if request.auth != null;
    }

    match /testimonials/{id} {
      allow read: if true;
      allow write: if request.auth != null;
    }

    match /translations/{id} {
      allow read: if true;
      allow write: if request.auth != null;
    }

    // ── 이메일 수신 동의 ──────────────────────────────
    match /email_signups/{id} {
      allow read: if request.auth != null;
      allow create: if true;
    }

    // ── 사용자 문서 ───────────────────────────────────
    match /users/{uid} {
      // 기본 사용자 필드: 본인만 읽기/쓰기
      allow read: if request.auth.uid == uid;
      allow write: if request.auth.uid == uid
        // 보호 필드: 프론트에서 직접 수정 불가
        // metaUserId, metaLinked, metaLinkedAt 은 Functions에서만 설정
        // → 프론트에서 write 시 해당 필드 포함 여부 차단
        && !request.resource.data.diff(resource.data).affectedKeys()
            .hasAny(['metaUserId', 'metaLinked', 'metaLinkedAt']);

      // ── metaPurchases 서브컬렉션 ──────────────────
      match /metaPurchases/{sku} {
        // 본인만 읽기 가능
        allow read: if request.auth.uid == uid;

        // 직접 쓰기 금지: Functions Admin SDK에서만 쓰기 가능
        // (Admin SDK는 규칙을 우회하므로 별도 차단 불필요)
        allow write: if false;
      }

      // ── coupons 서브컬렉션 (기존 유지) ───────────
      match /coupons/{code} {
        allow read: if request.auth.uid == uid;
        allow write: if request.auth.uid == uid;
      }
    }

  }
}
```

---

## 변경 사항 요약

| 컬렉션 | 변경 전 | 변경 후 |
|--------|---------|---------|
| `users/{uid}` | 본인 read/write 전체 허용 | write 시 Meta 연동 필드 수정 차단 |
| `users/{uid}/metaPurchases/{sku}` | 없음 (신규) | 본인 read만 / write는 Functions Admin SDK 전용 |
| `users/{uid}/coupons/{code}` | 기존 유지 | 기존 유지 |

---

## 핵심 보안 원칙

1. **Meta 구매 데이터는 Functions Admin SDK에서만 쓴다**
   - `syncMetaPurchases` Function이 Admin SDK를 사용하므로 Firestore 규칙 우회
   - 프론트에서 `allow write: if false` 로 직접 위변조 차단

2. **metaUserId, metaLinked 등 연동 필드는 프론트에서 직접 수정 불가**
   - `request.resource.data.diff(resource.data).affectedKeys()` 로 변경 필드 감지
   - 해당 필드 포함된 write 요청 자동 거부

3. **Functions는 Admin SDK 사용 (규칙 우회)**
   - `admin.firestore()` 로 초기화된 Firestore는 보안 규칙 적용 안 됨
   - 별도의 서버 사이드 검증 로직으로 보안 유지

---

## 배포 명령
```bash
firebase deploy --only firestore:rules
```

## 규칙 테스트 (Firebase Emulator 사용)
```bash
# Emulator 실행
firebase emulators:start --only firestore

# 테스트 케이스
# 1. 비로그인 → metaPurchases 읽기 → 실패 확인
# 2. 본인 uid → metaPurchases 읽기 → 성공 확인
# 3. 본인 uid → metaPurchases 직접 쓰기 → 실패 확인
# 4. 본인 uid → users/{uid} 쓰기 (metaLinked 포함) → 실패 확인
# 5. 본인 uid → users/{uid} 쓰기 (일반 필드만) → 성공 확인
```

---

## 완료 기준
- [ ] `firestore.rules` 수정 완료
- [ ] `metaPurchases` 서브컬렉션 규칙 추가 (read: 본인, write: false)
- [ ] Meta 연동 필드 직접 수정 차단 로직 추가
- [ ] Emulator에서 주요 케이스 테스트 완료
- [ ] `firebase deploy --only firestore:rules` 배포 완료
