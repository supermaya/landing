// lib/testimonials.js
// Testimonials 데이터 관리 (Firestore 연동)

import {
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  where,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

/**
 * Firestore에서 모든 Testimonials 가져오기
 * @param {Object} db - Firestore database instance
 * @returns {Promise<Array>} Testimonials array
 */
export async function getAllTestimonials(db) {
  if (!db) {
    throw new Error('Firestore DB not initialized');
  }

  try {
    const testimonialsRef = collection(db, 'testimonials');
    const q = query(testimonialsRef, orderBy('order', 'asc'));
    const querySnapshot = await getDocs(q);

    const testimonials = [];
    querySnapshot.forEach((docSnap) => {
      testimonials.push({
        id: docSnap.id,
        ...docSnap.data()
      });
    });

    return testimonials;
  } catch (error) {
    console.error('Error loading testimonials from Firestore:', error);
    throw error;
  }
}

/**
 * 새로운 Testimonial 생성
 * @param {Object} db - Firestore database instance
 * @param {Object} data - Testimonial data
 * @returns {Promise<string>} Created document ID
 */
export async function createTestimonial(db, data) {
  if (!db) {
    throw new Error('Firestore DB not initialized');
  }

  try {
    const testimonialsRef = collection(db, 'testimonials');
    const newDocRef = doc(testimonialsRef);

    const testimonialData = {
      titleKo: data.titleKo || '',
      titleEn: data.titleEn || '',
      contentKo: data.contentKo || '',
      contentEn: data.contentEn || '',
      authorKo: data.authorKo || '',
      authorEn: data.authorEn || '',
      imageUrl: data.imageUrl || '',
      order: data.order || 0,
      isActive: data.isActive !== undefined ? data.isActive : true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    await setDoc(newDocRef, testimonialData);
    return newDocRef.id;
  } catch (error) {
    console.error('Error creating testimonial:', error);
    throw error;
  }
}

/**
 * Testimonial 수정
 * @param {Object} db - Firestore database instance
 * @param {string} id - Testimonial document ID
 * @param {Object} data - Updated data
 * @returns {Promise<void>}
 */
export async function updateTestimonial(db, id, data) {
  if (!db) {
    throw new Error('Firestore DB not initialized');
  }

  try {
    const docRef = doc(db, 'testimonials', id);

    const updateData = {
      ...data,
      updatedAt: serverTimestamp()
    };

    await setDoc(docRef, updateData, { merge: true });
  } catch (error) {
    console.error('Error updating testimonial:', error);
    throw error;
  }
}

/**
 * Testimonial 삭제
 * @param {Object} db - Firestore database instance
 * @param {string} id - Testimonial document ID
 * @returns {Promise<void>}
 */
export async function deleteTestimonial(db, id) {
  if (!db) {
    throw new Error('Firestore DB not initialized');
  }

  try {
    const docRef = doc(db, 'testimonials', id);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Error deleting testimonial:', error);
    throw error;
  }
}

/**
 * Testimonial 활성화/비활성화 토글
 * @param {Object} db - Firestore database instance
 * @param {string} id - Testimonial document ID
 * @param {boolean} isActive - Active status
 * @returns {Promise<void>}
 */
export async function toggleTestimonial(db, id, isActive) {
  if (!db) {
    throw new Error('Firestore DB not initialized');
  }

  try {
    const docRef = doc(db, 'testimonials', id);
    await setDoc(docRef, {
      isActive: isActive,
      updatedAt: serverTimestamp()
    }, { merge: true });
  } catch (error) {
    console.error('Error toggling testimonial:', error);
    throw error;
  }
}

/**
 * Testimonial 섹션 타이틀 가져오기
 * @param {Object} db - Firestore database instance
 * @returns {Promise<Object>} Section title data
 */
export async function getTestimonialsSectionTitle(db) {
  if (!db) {
    return {
      ko: '사용자들의 생생한 경험',
      en: 'Real User Experiences'
    };
  }

  try {
    const docRef = doc(db, 'settings', 'testimonials_section');
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        ko: data.titleKo || '사용자들의 생생한 경험',
        en: data.titleEn || 'Real User Experiences'
      };
    } else {
      return {
        ko: '사용자들의 생생한 경험',
        en: 'Real User Experiences'
      };
    }
  } catch (error) {
    console.error('Error loading section title:', error);
    return {
      ko: '사용자들의 생생한 경험',
      en: 'Real User Experiences'
    };
  }
}

/**
 * Testimonial 섹션 타이틀 저장
 * @param {Object} db - Firestore database instance
 * @param {string} titleKo - Korean title
 * @param {string} titleEn - English title
 * @returns {Promise<void>}
 */
export async function saveTestimonialsSectionTitle(db, titleKo, titleEn) {
  if (!db) {
    throw new Error('Firestore DB not initialized');
  }

  try {
    const docRef = doc(db, 'settings', 'testimonials_section');
    await setDoc(docRef, {
      titleKo: titleKo,
      titleEn: titleEn,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error saving section title:', error);
    throw error;
  }
}
