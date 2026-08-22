/**
 * metaAuth.js — Meta Quest Account Linking Module
 * TASK 01: Meta Quest 구매 내역 조회 및 Firebase 연동
 *
 * 보안 원칙:
 * - App Secret은 절대 이 파일에 포함하지 않음
 * - Meta API는 반드시 Firebase Functions를 통해서만 호출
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

// ─── StepMaster 전체 SKU 목록 ─────────────────────────────────────────────────
// Meta Developer Dashboard → Add-ons 탭의 SKU와 반드시 일치해야 함
const ALL_SKUS = [
  {
    sku: 'taekwondo_basic',
    name: '태권도 베이직',
    description: '기본 품새 10종',
    price: '₩9,900',
    imageUrl: '',
    promoTag: null,
  },
  {
    sku: 'taekwondo_poomsae',
    name: '태권도 품새 풀팩',
    description: 'WT 공인 품새 전체',
    price: '₩19,900',
    imageUrl: '',
    promoTag: 'BEST',
  },
  {
    sku: 'yoga_beginner',
    name: '요가 입문',
    description: '초급 루틴 20종',
    price: '₩7,900',
    imageUrl: '',
    promoTag: null,
  },
  {
    sku: 'yoga_advanced',
    name: '요가 어드밴스드',
    description: '중·고급 루틴 30종',
    price: '₩14,900',
    imageUrl: '',
    promoTag: null,
  },
  {
    sku: 'dance_kpop',
    name: 'K-POP 댄스',
    description: '인기 안무 15종',
    price: '₩12,900',
    imageUrl: '',
    promoTag: 'NEW',
  },
  {
    sku: 'health_full',
    name: '헬스 풀팩',
    description: '홈트 루틴 전체',
    price: '₩16,900',
    imageUrl: '',
    promoTag: null,
  },
  {
    sku: 'taichi_basic',
    name: '태극권 입문',
    description: '24식 태극권',
    price: '₩8,900',
    imageUrl: '',
    promoTag: null,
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

    // 팝업에서 postMessage 결과 수신
    return new Promise((resolve, reject) => {
      const handler = async (event) => {
        // 허용 origin 확인
        const allowedOrigins = [
          'https://us-central1-vr-stepmaster.cloudfunctions.net',
          'https://stepmaster.io',
          window.location.origin,
        ];
        if (!allowedOrigins.includes(event.origin)) return;

        window.removeEventListener('message', handler);

        if (event.data?.type === 'META_AUTH_SUCCESS') {
          const { orgScopedId, oauthToken } = event.data;
          try {
            await linkMetaAccount(orgScopedId, oauthToken);
            resolve({ success: true });
          } catch (e) {
            reject(e);
          }
        } else if (event.data?.type === 'META_AUTH_ERROR') {
          reject(new Error(event.data.error || 'Meta 인증 실패'));
        }
      };
      window.addEventListener('message', handler);

      // 팝업이 강제 닫힌 경우 타임아웃
      const timer = setInterval(() => {
        if (popup.closed) {
          clearInterval(timer);
          window.removeEventListener('message', handler);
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
 * 2. linkMetaAccount(orgScopedId, oauthToken)
 * Meta 계정을 현재 Firebase 사용자와 연동한다.
 */
async function linkMetaAccount(orgScopedId, oauthToken) {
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
      body: JSON.stringify({ orgScopedId, oauthToken }),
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
  getRecommendations,
  isLinked: isMetaLinked,
  ALL_SKUS,
};

console.log('✅ MetaAuth 모듈 로드 완료');
