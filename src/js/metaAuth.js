/**
 * metaAuth.js — Meta Quest Account Linking Module
 * TASK 01: Meta Quest 구매 내역 조회 및 Firebase 연동
 *
 * 보안 원칙:
 * - App Secret은 절대 이 파일에 포함하지 않음
 * - Meta API 및 OAuth 토큰 교환은 반드시 Firebase Functions에서만 수행
 * - 브라우저는 1회용 code와 org_scoped_id만 서버로 전달
 */

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

// Firebase Functions base URL
const FUNCTIONS_BASE = 'https://us-central1-vr-stepmaster.cloudfunctions.net';

// ─── StepMaster 패키지 목록 (추천 카드용) ───────────────────────────────────
// sku = Meta Developer Dashboard Add-on SKU (Quest settings.json packages.bundleSku)
// 개별 콘텐츠 구매·보유 여부는 서버(getMyVrRecords)가 Meta에서 직접 확인한다.
const ALL_SKUS = [
  {
    sku: 'TaegekPoomsaeBundlePackage',
    name: 'WT 일반품새 패키지',
    description: '태극 1~8장 (태극 1장 무료)',
    price: '',
    imageUrl: '',
    promoTag: null,
  },
  {
    sku: 'TaichiFormBundle',
    name: '태극권 패키지',
    description: '태극권 8식·16식·24식 (태극기공 18식 무료)',
    price: '',
    imageUrl: '',
    promoTag: null,
  },
  {
    sku: 'Yoga_Sequences_Bundle',
    name: '요가 패키지',
    description: '자세·골반·허리·다이어트 루틴 9종',
    price: '',
    imageUrl: '',
    promoTag: null,
  },
  {
    sku: 'DanceBundlePackage',
    name: '스트리트 댄스 패키지',
    description: '뉴 잭 스윙·하우스·힙합·스트리트 풋워크·힙합 그루브',
    price: '',
    imageUrl: '',
    promoTag: 'NEW',
  },
];

// ─── 내부 유틸 ────────────────────────────────────────────────────────────────

/**
 * Firebase ID Token을 가져온다 (Functions 인증에 사용)
 */
async function getIdToken() {
  const user = window.firebaseAuth?.currentUser;
  if (!user) throw new Error('로그인이 필요합니다.');
  return user.getIdToken();
}

/**
 * Firestore 인스턴스 반환
 */
function db() {
  return window.firebaseDB;
}

// ─── 함수 구현 ────────────────────────────────────────────────────────────────

/**
 * 1. initMetaAuth()
 * Meta OAuth 팝업을 열고 결과를 수신한다.
 */
async function initMetaAuth() {
  try {
    const idToken = await getIdToken();

    // Functions에서 OAuth URL 생성
    const res = await fetch(`${FUNCTIONS_BASE}/metaAuthUrl`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) throw new Error('OAuth URL 생성 실패');
    const { authUrl } = await res.json();

    // 팝업 창 열기
    const popup = window.open(
      authUrl,
      'MetaAuth',
      'width=500,height=700,scrollbars=yes'
    );
    if (!popup) {
      alert('팝업 차단이 해제되어 있는지 확인해주세요.');
      return;
    }

    // Meta가 callback hash에 전달한 code/org_scoped_id를 팝업에서 수신
    return new Promise((resolve, reject) => {
      let timer;
      const cleanup = () => {
        if (timer) clearInterval(timer);
        window.removeEventListener('message', handler);
      };
      const handler = async (event) => {
        if (event.source !== popup || event.origin !== FUNCTIONS_BASE) return;

        if (event.data?.type === 'META_AUTH_SUCCESS') {
          cleanup();
          const { code, orgScopedId } = event.data;
          try {
            await linkMetaAccount(code, orgScopedId);
            resolve({ success: true });
          } catch (e) {
            reject(e);
          }
        } else if (event.data?.type === 'META_AUTH_ERROR') {
          cleanup();
          reject(new Error(event.data.error || 'Meta 인증 실패'));
        }
      };
      window.addEventListener('message', handler);

      // 팝업이 강제 닫힌 경우 타임아웃
      timer = setInterval(() => {
        if (popup.closed) {
          cleanup();
          reject(new Error('팝업이 닫혔습니다.'));
        }
      }, 1000);
    });
  } catch (error) {
    console.error('[MetaAuth] initMetaAuth 실패:', error);
    throw error;
  }
}

/**
 * 2. linkMetaAccount(code, orgScopedId)
 * Meta 계정을 현재 Firebase 사용자와 연동한다.
 */
async function linkMetaAccount(code, orgScopedId) {
  try {
    const user = window.firebaseAuth?.currentUser;
    if (!user) throw new Error('로그인이 필요합니다.');

    const idToken = await getIdToken();

    // Functions 호출로 검증 + Firestore 업데이트 (Admin SDK 사용)
    const res = await fetch(`${FUNCTIONS_BASE}/linkMetaAccount`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ code, orgScopedId }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Meta 계정 연동 실패');
    }

    console.log('[MetaAuth] Meta 계정 연동 완료:', orgScopedId);

    // 구매 내역 즉시 동기화
    await syncMetaPurchases();
  } catch (error) {
    console.error('[MetaAuth] linkMetaAccount 실패:', error);
    throw error;
  }
}

/**
 * 3. syncMetaPurchases()
 * Meta S2S API에서 구매 내역을 가져와 Firestore에 동기화한다.
 */
async function syncMetaPurchases() {
  try {
    const user = window.firebaseAuth?.currentUser;
    if (!user) return;

    // Firestore에서 metaLinked 확인
    const userSnap = await getDoc(doc(db(), 'users', user.uid));
    if (!userSnap.exists() || !userSnap.data()?.metaLinked) {
      console.log('[MetaAuth] Meta 연동이 되어있지 않습니다.');
      return;
    }

    const idToken = await getIdToken();

    // Functions 호출 → Meta S2S → Firestore 배치 쓰기 (서버에서 처리)
    const res = await fetch(`${FUNCTIONS_BASE}/syncMetaPurchases`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || '구매 내역 동기화 실패');
    }

    const { count } = await res.json();
    console.log(`[MetaAuth] 구매 내역 동기화 완료: ${count}개`);

    // 동기화 완료 이벤트 dispatch (UI 업데이트 트리거)
    window.dispatchEvent(new CustomEvent('metaPurchasesUpdated'));
  } catch (error) {
    console.error('[MetaAuth] syncMetaPurchases 실패:', error);
    // graceful degradation: 에러여도 UI 흐름 중단하지 않음
  }
}

/**
 * 4. getMetaPurchases()
 * Firestore에서 현재 사용자의 구매 내역을 읽어온다.
 * @returns {Promise<Array>} 구매 아이템 배열
 */
async function getMetaPurchases() {
  try {
    const user = window.firebaseAuth?.currentUser;
    if (!user) return [];

    const purchasesRef = collection(db(), 'users', user.uid, 'metaPurchases');
    const snapshot = await getDocs(purchasesRef);

    if (snapshot.empty) return [];

    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.error('[MetaAuth] getMetaPurchases 실패:', error);
    return [];
  }
}

/**
 * 4-1. getVrRecords({ refresh })
 * 서버(getMyVrRecords)에서 구매 콘텐츠, 콘텐츠별 연습 횟수, Contest 기록, 마지막 활동을 가져온다.
 * refresh=true 이면 Meta 구매 확인을 다시 한다 (서버에서 1분에 한 번으로 제한).
 * @returns {Promise<object>} { linked, played, lastActivityAtMs, lastContent, totals, purchases, packages }
 */
async function getVrRecords({ refresh = false } = {}) {
  const idToken = await getIdToken();
  const res = await fetch(`${FUNCTIONS_BASE}/getMyVrRecords${refresh ? '?refresh=1' : ''}`, {
    headers: { Authorization: `Bearer ${idToken}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    let message = `VR 기록 조회 실패 (${res.status})`;
    try { message = (await res.json()).error || message; } catch (_) { /* 본문 없음 */ }
    throw new Error(message);
  }
  return res.json();
}

/**
 * 5. getRecommendations(purchases)
 * 보유하지 않은 아이템을 추천 목록으로 반환한다.
 * @param {Array} purchases - 보유 아이템 배열 (getMetaPurchases 반환값)
 * @returns {Array} 추천 아이템 배열
 */
function getRecommendations(purchases) {
  const ownedSkus = new Set((purchases || []).map((p) => p.sku));
  return ALL_SKUS.filter((item) => !ownedSkus.has(item.sku));
}

/**
 * 6. isMetaLinked()
 * 현재 사용자의 Meta 계정 연동 여부를 확인한다.
 * @returns {Promise<boolean>}
 */
async function isMetaLinked() {
  try {
    const user = window.firebaseAuth?.currentUser;
    if (!user) return false;

    const userSnap = await getDoc(doc(db(), 'users', user.uid));
    if (!userSnap.exists()) return false;

    return userSnap.data()?.metaLinked === true;
  } catch (error) {
    console.error('[MetaAuth] isMetaLinked 확인 실패:', error);
    return false;
  }
}

// ─── 모듈 export ──────────────────────────────────────────────────────────────
export {
  initMetaAuth,
  linkMetaAccount,
  syncMetaPurchases,
  getMetaPurchases,
  getVrRecords,
  getRecommendations,
  isMetaLinked,
  ALL_SKUS,
};

// ─── window 전역 등록 (firebase.js 패턴과 동일) ───────────────────────────────
window.MetaAuth = {
  init: initMetaAuth,
  link: linkMetaAccount,
  sync: syncMetaPurchases,
  getPurchases: getMetaPurchases,
  getVrRecords,
  getRecommendations,
  isLinked: isMetaLinked,
  ALL_SKUS,
};

console.log('✅ MetaAuth 모듈 로드 완료');
