// lib/whyFeatures.js
// Firestore CRUD 헬퍼 함수 - "StepMaster가 다른 이유" 기능 관리

import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

/**
 * WhyFeature 타입 정의 (JSDoc)
 * @typedef {Object} WhyFeature
 * @property {string} id - 문서 ID
 * @property {string} title - 기능 제목
 * @property {string} description - 기능 설명
 * @property {string} iconUrl - 아이콘 이미지 URL (Firebase Storage 또는 외부 URL)
 * @property {number} order - 정렬 순서 (낮을수록 먼저 표시)
 * @property {boolean} isActive - 노출 여부
 * @property {Date} createdAt - 생성 시간
 * @property {Date} updatedAt - 수정 시간
 */

const COLLECTION_NAME = 'whyStepMasterFeatures';

/**
 * 활성화된 기능 목록을 order 기준 오름차순으로 가져오기
 * @param {Object} db - Firestore 인스턴스
 * @returns {Promise<WhyFeature[]>} 기능 목록
 */
export async function getWhyFeatures(db) {
  try {
    console.log('[getWhyFeatures] 시작, db:', db);
    console.log('[getWhyFeatures] COLLECTION_NAME:', COLLECTION_NAME);

    const q = query(
      collection(db, COLLECTION_NAME),
      where('isActive', '==', true),
      orderBy('order', 'asc')
    );

    console.log('[getWhyFeatures] 쿼리 생성 완료, 데이터 조회 시작...');
    const querySnapshot = await getDocs(q);
    console.log('[getWhyFeatures] 쿼리 결과:', querySnapshot.size, '개 문서');

    const features = [];

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      console.log('[getWhyFeatures] 문서:', doc.id, data);
      features.push({
        id: doc.id,
        ...data
      });
    });

    console.log('[getWhyFeatures] 최종 반환:', features);
    return features;
  } catch (error) {
    console.error('[getWhyFeatures] ❌ Error fetching why features:', error);
    console.error('[getWhyFeatures] Error code:', error.code);
    console.error('[getWhyFeatures] Error message:', error.message);
    throw error;
  }
}

/**
 * 모든 기능 목록 가져오기 (관리자용 - isActive 상관없이 모두)
 * @param {Object} db - Firestore 인스턴스
 * @returns {Promise<WhyFeature[]>} 전체 기능 목록
 */
export async function getAllWhyFeatures(db) {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('order', 'asc')
    );

    const querySnapshot = await getDocs(q);
    const features = [];

    querySnapshot.forEach((doc) => {
      features.push({
        id: doc.id,
        ...doc.data()
      });
    });

    return features;
  } catch (error) {
    console.error('Error fetching all why features:', error);
    throw error;
  }
}

/**
 * 특정 기능 가져오기
 * @param {Object} db - Firestore 인스턴스
 * @param {string} id - 문서 ID
 * @returns {Promise<WhyFeature|null>} 기능 데이터 또는 null
 */
export async function getWhyFeatureById(db, id) {
  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return {
        id: docSnap.id,
        ...docSnap.data()
      };
    } else {
      return null;
    }
  } catch (error) {
    console.error('Error fetching why feature by id:', error);
    throw error;
  }
}

/**
 * 새 기능 추가
 * @param {Object} db - Firestore 인스턴스
 * @param {Omit<WhyFeature, 'id'|'createdAt'|'updatedAt'>} payload - 기능 데이터
 * @returns {Promise<string>} 생성된 문서 ID
 */
export async function createWhyFeature(db, payload) {
  try {
    // 필수 필드 검증
    if (!payload.title || !payload.iconUrl) {
      throw new Error('Required fields are missing: title, iconUrl');
    }

    const docData = {
      title: payload.title,
      description: payload.description || '', // description은 선택적 필드로 변경
      iconUrl: payload.iconUrl,
      order: payload.order || 0,
      isActive: payload.isActive !== undefined ? payload.isActive : true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const docRef = await addDoc(collection(db, COLLECTION_NAME), docData);
    console.log('Why feature created with ID:', docRef.id);
    return docRef.id;
  } catch (error) {
    console.error('Error creating why feature:', error);
    throw error;
  }
}

/**
 * 기능 수정
 * @param {Object} db - Firestore 인스턴스
 * @param {string} id - 문서 ID
 * @param {Partial<WhyFeature>} payload - 수정할 데이터
 * @returns {Promise<void>}
 */
export async function updateWhyFeature(db, id, payload) {
  try {
    const docRef = doc(db, COLLECTION_NAME, id);

    const updateData = {
      ...payload,
      updatedAt: serverTimestamp()
    };

    // id, createdAt 필드는 수정하지 않음
    delete updateData.id;
    delete updateData.createdAt;

    await updateDoc(docRef, updateData);
    console.log('Why feature updated:', id);
  } catch (error) {
    console.error('Error updating why feature:', error);
    throw error;
  }
}

/**
 * 기능 삭제
 * @param {Object} db - Firestore 인스턴스
 * @param {string} id - 문서 ID
 * @returns {Promise<void>}
 */
export async function deleteWhyFeature(db, id) {
  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    await deleteDoc(docRef);
    console.log('Why feature deleted:', id);
  } catch (error) {
    console.error('Error deleting why feature:', error);
    throw error;
  }
}

/**
 * 기능 활성화/비활성화 토글
 * @param {Object} db - Firestore 인스턴스
 * @param {string} id - 문서 ID
 * @param {boolean} isActive - 활성화 여부
 * @returns {Promise<void>}
 */
export async function toggleWhyFeature(db, id, isActive) {
  try {
    await updateWhyFeature(db, id, { isActive });
    console.log(`Why feature ${id} set to ${isActive ? 'active' : 'inactive'}`);
  } catch (error) {
    console.error('Error toggling why feature:', error);
    throw error;
  }
}

/**
 * 여러 기능의 순서 일괄 업데이트
 * @param {Object} db - Firestore 인스턴스
 * @param {Array<{id: string, order: number}>} updates - 순서 업데이트 목록
 * @returns {Promise<void>}
 */
export async function batchUpdateOrder(db, updates) {
  try {
    const updatePromises = updates.map(({ id, order }) =>
      updateWhyFeature(db, id, { order })
    );

    await Promise.all(updatePromises);
    console.log('Batch order update completed');
  } catch (error) {
    console.error('Error batch updating order:', error);
    throw error;
  }
}

// window 전역 등록 — firebase.js의 dynamic import 방식과 호환
// firebase.js에서: const { getWhyFeatures } = await import('../../lib/whyFeatures.js');
// 또는 window._getWhyFeatures 직접 참조 시 사용
if (typeof window !== 'undefined') {
  window._getWhyFeatures = getWhyFeatures;
}
