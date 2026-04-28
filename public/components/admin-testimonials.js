// components/admin-testimonials.js
// 관리자 페이지 - "사용자들의 생생한 경험" CRUD 관리 컴포넌트

import {
  getAllTestimonials,
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
  toggleTestimonial
} from '../lib/testimonials.js';

import {
  uploadImage,
  deleteImage,
  createImagePreview
} from '../lib/storage.js';

// 전역 상태
let currentTestimonials = [];
let currentEditingId = null;
let currentImageFile = null;
let currentImagePreview = null;

/**
 * Toast 알림 표시
 */
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg text-white z-50 animate-slide-up ${
    type === 'success' ? 'bg-green-600' : type === 'error' ? 'bg-red-600' : 'bg-blue-600'
  }`;
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

/**
 * 리스트 테이블 HTML 생성
 */
function createTestimonialRowHTML(testimonial) {
  const titleKo = testimonial.titleKo || '';
  const authorKo = testimonial.authorKo || '';

  return `
    <tr class="border-b hover:bg-gray-50 transition-colors" data-testimonial-id="${testimonial.id}">
      <td class="px-4 py-3">
        <img
          src="${testimonial.imageUrl}"
          alt="${titleKo}"
          class="w-12 h-12 rounded-full object-cover"
          onerror="this.src='https://placehold.co/100x100/CCCCCC/666666?text=User'"
        />
      </td>
      <td class="px-4 py-3">
        <div class="font-medium text-gray-800">${titleKo}</div>
        <div class="text-sm text-gray-500">${authorKo}</div>
      </td>
      <td class="px-4 py-3 text-center">
        <span class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gray-100 text-gray-700 font-medium">
          ${testimonial.order}
        </span>
      </td>
      <td class="px-4 py-3 text-center">
        <button
          onclick="toggleTestimonialStatus('${testimonial.id}', ${!testimonial.isActive})"
          class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
            testimonial.isActive ? 'bg-green-600' : 'bg-gray-300'
          }"
          title="${testimonial.isActive ? '활성화됨 - 클릭하여 비활성화' : '비활성화됨 - 클릭하여 활성화'}"
        >
          <span class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            testimonial.isActive ? 'translate-x-6' : 'translate-x-1'
          }"></span>
        </button>
      </td>
      <td class="px-4 py-3 text-right">
        <button
          onclick="editTestimonial('${testimonial.id}')"
          class="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors mr-2"
        >
          수정
        </button>
        <button
          onclick="deleteTestimonialConfirm('${testimonial.id}')"
          class="px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
        >
          삭제
        </button>
      </td>
    </tr>
  `;
}

/**
 * 빈 상태 HTML
 */
function createEmptyStateHTML() {
  return `
    <tr>
      <td colspan="5" class="px-4 py-12 text-center">
        <div class="flex flex-col items-center gap-3 text-gray-500">
          <svg class="w-16 h-16 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
          </svg>
          <p class="text-lg font-medium">등록된 후기가 없습니다</p>
          <p class="text-sm">상단의 "새 후기 추가" 버튼을 클릭하여 첫 번째 후기를 추가해보세요</p>
        </div>
      </td>
    </tr>
  `;
}

/**
 * 후기 목록 렌더링
 */
async function renderTestimonialList() {
  const tbody = document.getElementById('testimonials-tbody');
  const loadingEl = document.getElementById('testimonials-loading');
  const errorEl = document.getElementById('testimonials-error');

  if (!tbody) {
    return;
  }

  try {
    // 로딩 상태 표시
    if (loadingEl) loadingEl.classList.remove('hidden');
    if (errorEl) errorEl.classList.add('hidden');

    const db = window.firebaseDB;
    if (!db) {
      throw new Error('Firebase Firestore가 초기화되지 않았습니다');
    }

    currentTestimonials = await getAllTestimonials(db);

    if (currentTestimonials.length === 0) {
      tbody.innerHTML = createEmptyStateHTML();
    } else {
      const rowsHTML = currentTestimonials.map(testimonial => createTestimonialRowHTML(testimonial)).join('');
      tbody.innerHTML = rowsHTML;
    }
  } catch (error) {
    console.error('Error rendering testimonial list:', error);
    if (errorEl) {
      errorEl.textContent = `오류: ${error.message}`;
      errorEl.classList.remove('hidden');
    }
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="px-4 py-8 text-center text-red-600">
          데이터를 불러오는 중 오류가 발생했습니다: ${error.message}
        </td>
      </tr>
    `;
  } finally {
    if (loadingEl) loadingEl.classList.add('hidden');
  }
}

/**
 * 모달 열기/닫기
 */
function openModal() {
  const modal = document.getElementById('testimonial-modal');
  if (modal) {
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal() {
  const modal = document.getElementById('testimonial-modal');
  if (modal) {
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    resetForm();
  }
}

/**
 * 폼 초기화
 */
function resetForm() {
  currentEditingId = null;
  currentImageFile = null;
  currentImagePreview = null;

  const form = document.getElementById('testimonial-form');
  if (form) form.reset();

  const modalTitle = document.getElementById('testimonial-modal-title');
  if (modalTitle) modalTitle.textContent = '새 후기 추가';

  const imagePreview = document.getElementById('testimonial-image-preview');
  if (imagePreview) imagePreview.innerHTML = '';

  const submitBtn = document.getElementById('testimonial-submit-btn');
  if (submitBtn) {
    submitBtn.textContent = '추가';
    submitBtn.disabled = false;
  }
}

/**
 * 이미지 파일 선택 핸들러
 */
async function handleImageSelect(event) {
  const file = event.target.files[0];

  if (!file) {
    return;
  }

  // 파일 타입 검증
  const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  if (!validTypes.includes(file.type)) {
    showToast('이미지 파일만 업로드 가능합니다 (JPEG, PNG, GIF, WebP)', 'error');
    event.target.value = '';
    return;
  }

  // 파일 크기 검증 (5MB)
  const maxSize = 5 * 1024 * 1024;
  if (file.size > maxSize) {
    showToast('파일 크기는 5MB를 초과할 수 없습니다', 'error');
    event.target.value = '';
    return;
  }

  try {
    currentImageFile = file;
    currentImagePreview = await createImagePreview(file);

    // 미리보기 표시
    const imagePreview = document.getElementById('testimonial-image-preview');
    if (imagePreview) {
      imagePreview.innerHTML = `
        <div class="relative inline-block">
          <img src="${currentImagePreview}" alt="이미지 미리보기" class="w-24 h-24 object-cover rounded-full border-2 border-gray-300" />
          <button
            type="button"
            onclick="clearImagePreview()"
            class="absolute -top-2 -right-2 w-6 h-6 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors flex items-center justify-center"
            title="이미지 제거"
          >
            ×
          </button>
        </div>
      `;
    }
  } catch (error) {
    console.error('Error creating image preview:', error);
    showToast('이미지 미리보기 생성 실패', 'error');
  }
}

/**
 * 이미지 미리보기 제거
 */
function clearImagePreview() {
  currentImageFile = null;
  currentImagePreview = null;

  const imageInput = document.getElementById('testimonial-image-input');
  if (imageInput) imageInput.value = '';

  const imagePreview = document.getElementById('testimonial-image-preview');
  if (imagePreview) imagePreview.innerHTML = '';
}

/**
 * 새 후기 추가 버튼 클릭
 */
function addNewTestimonial() {
  resetForm();
  openModal();
}

/**
 * 후기 수정 버튼 클릭
 */
function editTestimonial(id) {
  const testimonial = currentTestimonials.find(t => t.id === id);

  if (!testimonial) {
    showToast('후기를 찾을 수 없습니다', 'error');
    return;
  }

  currentEditingId = id;

  // 폼에 데이터 채우기
  document.getElementById('testimonial-title-ko').value = testimonial.titleKo || '';
  document.getElementById('testimonial-title-en').value = testimonial.titleEn || '';
  document.getElementById('testimonial-title-zh').value = testimonial.titleZh || '';
  document.getElementById('testimonial-content-ko').value = testimonial.contentKo || '';
  document.getElementById('testimonial-content-en').value = testimonial.contentEn || '';
  document.getElementById('testimonial-content-zh').value = testimonial.contentZh || '';
  document.getElementById('testimonial-author-ko').value = testimonial.authorKo || '';
  document.getElementById('testimonial-author-en').value = testimonial.authorEn || '';
  document.getElementById('testimonial-author-zh').value = testimonial.authorZh || '';
  document.getElementById('testimonial-order').value = testimonial.order;
  document.getElementById('testimonial-active-checkbox').checked = testimonial.isActive;

  // 기존 이미지 미리보기
  const imagePreview = document.getElementById('testimonial-image-preview');
  if (imagePreview && testimonial.imageUrl) {
    imagePreview.innerHTML = `
      <div class="relative inline-block">
        <img src="${testimonial.imageUrl}" alt="현재 이미지" class="w-24 h-24 object-cover rounded-full border-2 border-gray-300" />
        <span class="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 text-white text-xs px-2 py-1 text-center rounded-b-full">
          현재 이미지
        </span>
      </div>
      <p class="text-sm text-gray-600 mt-2">새 이미지를 선택하지 않으면 현재 이미지가 유지됩니다</p>
    `;
  }

  // 모달 제목 변경
  const modalTitle = document.getElementById('testimonial-modal-title');
  if (modalTitle) modalTitle.textContent = '후기 수정';

  const submitBtn = document.getElementById('testimonial-submit-btn');
  if (submitBtn) submitBtn.textContent = '수정';

  openModal();
}

/**
 * 후기 삭제 확인
 */
function deleteTestimonialConfirm(id) {
  const testimonial = currentTestimonials.find(t => t.id === id);

  if (!testimonial) {
    showToast('후기를 찾을 수 없습니다', 'error');
    return;
  }

  const confirmed = confirm(
    `"${testimonial.titleKo || testimonial.titleEn}" 후기를 정말 삭제하시겠습니까?\n\n이 작업은 되돌릴 수 없습니다.`
  );

  if (confirmed) {
    deleteTestimonialHandler(id);
  }
}

/**
 * 후기 삭제 핸들러
 */
async function deleteTestimonialHandler(id) {
  try {
    const db = window.firebaseDB;
    const storage = window.firebaseStorage;

    if (!db || !storage) {
      throw new Error('Firebase가 초기화되지 않았습니다');
    }

    const testimonial = currentTestimonials.find(t => t.id === id);

    // Firestore에서 삭제
    await deleteTestimonial(db, id);

    // Storage에서 이미지 삭제 (Firebase Storage URL인 경우)
    if (testimonial && testimonial.imageUrl && testimonial.imageUrl.includes('firebasestorage.googleapis.com')) {
      try {
        await deleteImage(storage, testimonial.imageUrl);
      } catch (error) {
        console.warn('이미지 삭제 실패 (계속 진행):', error);
      }
    }

    showToast('후기가 삭제되었습니다', 'success');
    await renderTestimonialList();
  } catch (error) {
    console.error('Error deleting testimonial:', error);
    showToast(`삭제 실패: ${error.message}`, 'error');
  }
}

/**
 * 후기 활성화/비활성화 토글
 */
async function toggleTestimonialStatus(id, isActive) {
  try {
    const db = window.firebaseDB;
    if (!db) {
      throw new Error('Firebase Firestore가 초기화되지 않았습니다');
    }

    await toggleTestimonial(db, id, isActive);
    showToast(`후기가 ${isActive ? '활성화' : '비활성화'}되었습니다`, 'info');
    await renderTestimonialList();
  } catch (error) {
    console.error('Error toggling testimonial:', error);
    showToast(`상태 변경 실패: ${error.message}`, 'error');
  }
}

/**
 * 폼 제출 핸들러
 */
async function handleFormSubmit(event) {
  event.preventDefault();

  const submitBtn = document.getElementById('testimonial-submit-btn');
  const progressBar = document.getElementById('testimonial-upload-progress-bar');
  const progressText = document.getElementById('testimonial-upload-progress-text');

  try {
    // 버튼 비활성화
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = currentEditingId ? '수정 중...' : '추가 중...';
    }

    const db = window.firebaseDB;
    const storage = window.firebaseStorage;

    if (!db || !storage) {
      throw new Error('Firebase가 초기화되지 않았습니다');
    }

    // 폼 데이터 수집
    const titleKo = document.getElementById('testimonial-title-ko').value.trim();
    const titleEn = document.getElementById('testimonial-title-en').value.trim();
    const titleZh = document.getElementById('testimonial-title-zh').value.trim();
    const contentKo = document.getElementById('testimonial-content-ko').value.trim();
    const contentEn = document.getElementById('testimonial-content-en').value.trim();
    const contentZh = document.getElementById('testimonial-content-zh').value.trim();
    const authorKo = document.getElementById('testimonial-author-ko').value.trim();
    const authorEn = document.getElementById('testimonial-author-en').value.trim();
    const authorZh = document.getElementById('testimonial-author-zh').value.trim();
    const order = parseInt(document.getElementById('testimonial-order').value) || 0;
    const isActive = document.getElementById('testimonial-active-checkbox').checked;

    // 유효성 검사
    if (!titleKo) {
      throw new Error('한글 제목은 필수 입력 항목입니다');
    }
    if (!contentKo) {
      throw new Error('한글 본문은 필수 입력 항목입니다');
    }
    if (!authorKo) {
      throw new Error('한글 작성자 이름은 필수 입력 항목입니다');
    }

    let imageUrl;

    // 이미지 업로드 (새 파일이 선택된 경우)
    if (currentImageFile) {
      if (progressBar && progressText) {
        progressBar.parentElement.classList.remove('hidden');
        progressText.textContent = '이미지 업로드 중...';
      }

      imageUrl = await uploadImage(storage, currentImageFile, 'testimonials', (progress) => {
        if (progressBar) {
          progressBar.style.width = `${progress}%`;
        }
        if (progressText) {
          progressText.textContent = `업로드 중... ${Math.round(progress)}%`;
        }
      });

      console.log('Image uploaded:', imageUrl);
    } else if (currentEditingId) {
      // 수정 모드이고 새 파일이 없으면 기존 URL 유지
      const existingTestimonial = currentTestimonials.find(t => t.id === currentEditingId);
      imageUrl = existingTestimonial?.imageUrl;
    }

    // imageUrl이 없으면 에러
    if (!imageUrl) {
      throw new Error('이미지를 선택해주세요');
    }

    const payload = {
      titleKo,
      titleEn,
      titleZh,
      contentKo,
      contentEn,
      contentZh,
      authorKo,
      authorEn,
      authorZh,
      imageUrl,
      order,
      isActive
    };

    if (currentEditingId) {
      // 수정
      await updateTestimonial(db, currentEditingId, payload);
      showToast('후기가 수정되었습니다', 'success');
    } else {
      // 추가
      await createTestimonial(db, payload);
      showToast('후기가 추가되었습니다', 'success');
    }

    closeModal();
    await renderTestimonialList();
  } catch (error) {
    console.error('Error submitting form:', error);
    showToast(`저장 실패: ${error.message}`, 'error');
  } finally {
    // 버튼 활성화
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = currentEditingId ? '수정' : '추가';
    }

    // 진행률 바 숨기기
    if (progressBar && progressText) {
      progressBar.parentElement.classList.add('hidden');
      progressBar.style.width = '0%';
      progressText.textContent = '';
    }
  }
}

/**
 * 초기화
 */
export async function initAdminTestimonials() {
  console.log('Initializing admin testimonials...');

  // 이벤트 리스너 등록
  const form = document.getElementById('testimonial-form');
  if (form) {
    form.addEventListener('submit', handleFormSubmit);
  }

  const imageInput = document.getElementById('testimonial-image-input');
  if (imageInput) {
    imageInput.addEventListener('change', handleImageSelect);
  }

  const addBtn = document.getElementById('add-testimonial-btn');
  if (addBtn) {
    addBtn.addEventListener('click', addNewTestimonial);
  }

  const closeBtn = document.getElementById('close-testimonial-modal-btn');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeModal);
  }

  const cancelBtn = document.getElementById('testimonial-cancel-btn');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', closeModal);
  }

  // 모달 배경 클릭 시 닫기
  const modal = document.getElementById('testimonial-modal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });
  }

  // 초기 렌더링
  await renderTestimonialList();
}

// 전역으로 export (HTML에서 직접 사용 가능)
window.initAdminTestimonials = initAdminTestimonials;
window.addNewTestimonial = addNewTestimonial;
window.editTestimonial = editTestimonial;
window.deleteTestimonialConfirm = deleteTestimonialConfirm;
window.toggleTestimonialStatus = toggleTestimonialStatus;
window.clearImagePreview = clearImagePreview;
