// components/admin-why-features.js
// 관리자 페이지 - "StepMaster가 다른 이유" CRUD 관리 컴포넌트

import {
  getAllWhyFeatures,
  createWhyFeature,
  updateWhyFeature,
  deleteWhyFeature,
  toggleWhyFeature
} from '../lib/whyFeatures.js';

import {
  uploadImage,
  deleteImage,
  createImagePreview
} from '../lib/storage.js';

// 전역 상태
let currentFeatures = [];
let currentEditingId = null;
let currentIconFile = null;
let currentIconPreview = null;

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
function createFeatureRowHTML(feature) {
  return `
    <tr class="border-b hover:bg-gray-50 transition-colors" data-feature-id="${feature.id}">
      <td class="px-4 py-3">
        <img
          src="${feature.iconUrl}"
          alt="${feature.title}"
          class="w-10 h-10 object-contain rounded"
          onerror="this.src='https://via.placeholder.com/40?text=?'"
        />
      </td>
      <td class="px-4 py-3 font-medium text-gray-800">${feature.title}</td>
      <td class="px-4 py-3 text-center">
        <span class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gray-100 text-gray-700 font-medium">
          ${feature.order}
        </span>
      </td>
      <td class="px-4 py-3 text-center">
        <button
          onclick="toggleFeatureStatus('${feature.id}', ${!feature.isActive})"
          class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
            feature.isActive ? 'bg-green-600' : 'bg-gray-300'
          }"
          title="${feature.isActive ? '활성화됨 - 클릭하여 비활성화' : '비활성화됨 - 클릭하여 활성화'}"
        >
          <span class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            feature.isActive ? 'translate-x-6' : 'translate-x-1'
          }"></span>
        </button>
      </td>
      <td class="px-4 py-3 text-right">
        <button
          onclick="editFeature('${feature.id}')"
          class="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors mr-2"
        >
          수정
        </button>
        <button
          onclick="deleteFeatureConfirm('${feature.id}')"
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
      <td colspan="6" class="px-4 py-12 text-center">
        <div class="flex flex-col items-center gap-3 text-gray-500">
          <svg class="w-16 h-16 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
          </svg>
          <p class="text-lg font-medium">등록된 기능이 없습니다</p>
          <p class="text-sm">상단의 "새 항목 추가" 버튼을 클릭하여 첫 번째 기능을 추가해보세요</p>
        </div>
      </td>
    </tr>
  `;
}

/**
 * 기능 목록 렌더링
 */
async function renderFeatureList() {
  const tbody = document.getElementById('why-features-tbody');
  const loadingEl = document.getElementById('loading-indicator');
  const errorEl = document.getElementById('error-message');

  if (!tbody) {
    // 페이지가 아직 로드되지 않았거나 다른 섹션에 있음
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

    currentFeatures = await getAllWhyFeatures(db);

    if (currentFeatures.length === 0) {
      tbody.innerHTML = createEmptyStateHTML();
    } else {
      const rowsHTML = currentFeatures.map(feature => createFeatureRowHTML(feature)).join('');
      tbody.innerHTML = rowsHTML;
    }
  } catch (error) {
    console.error('Error rendering feature list:', error);
    if (errorEl) {
      errorEl.textContent = `오류: ${error.message}`;
      errorEl.classList.remove('hidden');
    }
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="px-4 py-8 text-center text-red-600">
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
  const modal = document.getElementById('feature-modal');
  if (modal) {
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal() {
  const modal = document.getElementById('feature-modal');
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
  currentIconFile = null;
  currentIconPreview = null;

  const form = document.getElementById('feature-form');
  if (form) form.reset();

  const modalTitle = document.getElementById('modal-title');
  if (modalTitle) modalTitle.textContent = '새 항목 추가';

  const iconPreview = document.getElementById('icon-preview');
  if (iconPreview) iconPreview.innerHTML = '';

  const submitBtn = document.getElementById('submit-btn');
  if (submitBtn) {
    submitBtn.textContent = '추가';
    submitBtn.disabled = false;
  }
}

/**
 * 아이콘 파일 선택 핸들러
 */
async function handleIconSelect(event) {
  const file = event.target.files[0];

  if (!file) {
    return;
  }

  // 파일 타입 검증
  const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
  if (!validTypes.includes(file.type)) {
    showToast('이미지 파일만 업로드 가능합니다 (JPEG, PNG, GIF, WebP, SVG)', 'error');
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
    currentIconFile = file;
    currentIconPreview = await createImagePreview(file);

    // 미리보기 표시
    const iconPreview = document.getElementById('icon-preview');
    if (iconPreview) {
      iconPreview.innerHTML = `
        <div class="relative inline-block">
          <img src="${currentIconPreview}" alt="아이콘 미리보기" class="w-24 h-24 object-contain rounded-lg border-2 border-gray-300" />
          <button
            type="button"
            onclick="clearIconPreview()"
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
 * 아이콘 미리보기 제거
 */
function clearIconPreview() {
  currentIconFile = null;
  currentIconPreview = null;

  const iconInput = document.getElementById('icon-input');
  if (iconInput) iconInput.value = '';

  const iconPreview = document.getElementById('icon-preview');
  if (iconPreview) iconPreview.innerHTML = '';
}

/**
 * 새 항목 추가 버튼 클릭
 */
function addNewFeature() {
  resetForm();
  openModal();
}

/**
 * 기능 수정 버튼 클릭
 */
function editFeature(id) {
  const feature = currentFeatures.find(f => f.id === id);

  if (!feature) {
    showToast('기능을 찾을 수 없습니다', 'error');
    return;
  }

  currentEditingId = id;

  // 폼에 데이터 채우기
  document.getElementById('title-input-ko').value = feature.titleKo || feature.title || '';
  document.getElementById('title-input-en').value = feature.titleEn || '';
  document.getElementById('title-input-zh').value = feature.titleZh || '';
  document.getElementById('order-input').value = feature.order;
  document.getElementById('active-checkbox').checked = feature.isActive;

  // 기존 아이콘 미리보기
  const iconPreview = document.getElementById('icon-preview');
  if (iconPreview && feature.iconUrl) {
    iconPreview.innerHTML = `
      <div class="relative inline-block">
        <img src="${feature.iconUrl}" alt="현재 아이콘" class="w-24 h-24 object-contain rounded-lg border-2 border-gray-300" />
        <span class="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 text-white text-xs px-2 py-1 text-center">
          현재 아이콘
        </span>
      </div>
      <p class="text-sm text-gray-600 mt-2">새 이미지를 선택하지 않으면 현재 아이콘이 유지됩니다</p>
    `;
  }

  // 모달 제목 변경
  const modalTitle = document.getElementById('modal-title');
  if (modalTitle) modalTitle.textContent = '항목 수정';

  const submitBtn = document.getElementById('submit-btn');
  if (submitBtn) submitBtn.textContent = '수정';

  openModal();
}

/**
 * 기능 삭제 확인
 */
function deleteFeatureConfirm(id) {
  const feature = currentFeatures.find(f => f.id === id);

  if (!feature) {
    showToast('기능을 찾을 수 없습니다', 'error');
    return;
  }

  const confirmed = confirm(
    `"${feature.title}" 항목을 정말 삭제하시겠습니까?\n\n이 작업은 되돌릴 수 없습니다.`
  );

  if (confirmed) {
    deleteFeatureHandler(id);
  }
}

/**
 * 기능 삭제 핸들러
 */
async function deleteFeatureHandler(id) {
  try {
    const db = window.firebaseDB;
    const storage = window.firebaseStorage;

    if (!db || !storage) {
      throw new Error('Firebase가 초기화되지 않았습니다');
    }

    const feature = currentFeatures.find(f => f.id === id);

    // Firestore에서 삭제
    await deleteWhyFeature(db, id);

    // Storage에서 아이콘 삭제 (Firebase Storage URL인 경우)
    if (feature && feature.iconUrl && feature.iconUrl.includes('firebasestorage.googleapis.com')) {
      try {
        await deleteImage(storage, feature.iconUrl);
      } catch (error) {
        console.warn('아이콘 이미지 삭제 실패 (계속 진행):', error);
      }
    }

    showToast('기능이 삭제되었습니다', 'success');
    await renderFeatureList();
  } catch (error) {
    console.error('Error deleting feature:', error);
    showToast(`삭제 실패: ${error.message}`, 'error');
  }
}

/**
 * 기능 활성화/비활성화 토글
 */
async function toggleFeatureStatus(id, isActive) {
  try {
    const db = window.firebaseDB;
    if (!db) {
      throw new Error('Firebase Firestore가 초기화되지 않았습니다');
    }

    await toggleWhyFeature(db, id, isActive);
    showToast(`기능이 ${isActive ? '활성화' : '비활성화'}되었습니다`, 'info');
    await renderFeatureList();
  } catch (error) {
    console.error('Error toggling feature:', error);
    showToast(`상태 변경 실패: ${error.message}`, 'error');
  }
}

/**
 * 폼 제출 핸들러
 */
async function handleFormSubmit(event) {
  event.preventDefault();

  const submitBtn = document.getElementById('submit-btn');
  const progressBar = document.getElementById('upload-progress-bar');
  const progressText = document.getElementById('upload-progress-text');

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
    const titleKo = document.getElementById('title-input-ko').value.trim();
    const titleEn = document.getElementById('title-input-en').value.trim();
    const titleZh = document.getElementById('title-input-zh').value.trim();
    const order = parseInt(document.getElementById('order-input').value') || 0;
    const isActive = document.getElementById('active-checkbox').checked;

    // 유효성 검사
    if (!titleKo) {
      throw new Error('한글 제목은 필수 입력 항목입니다');
    }

    let iconUrl;

    // 아이콘 업로드 (새 파일이 선택된 경우)
    if (currentIconFile) {
      if (progressBar && progressText) {
        progressBar.parentElement.classList.remove('hidden');
        progressText.textContent = '이미지 업로드 중...';
      }

      iconUrl = await uploadImage(storage, currentIconFile, 'why-features', (progress) => {
        if (progressBar) {
          progressBar.style.width = `${progress}%`;
        }
        if (progressText) {
          progressText.textContent = `업로드 중... ${Math.round(progress)}%`;
        }
      });

      console.log('Icon uploaded:', iconUrl);
    } else if (currentEditingId) {
      // 수정 모드이고 새 파일이 없으면 기존 URL 유지
      const existingFeature = currentFeatures.find(f => f.id === currentEditingId);
      iconUrl = existingFeature?.iconUrl;
    }

    // iconUrl이 없으면 에러
    if (!iconUrl) {
      throw new Error('아이콘 이미지를 선택해주세요');
    }

    const payload = {
      titleKo,
      titleEn,
      titleZh,
      // 하위 호환성을 위해 한글을 기본값으로 유지
      title: titleKo,
      description: '', // description은 현재 폼에 없으므로 빈 문자열로 설정
      iconUrl,
      order,
      isActive
    };

    if (currentEditingId) {
      // 수정
      await updateWhyFeature(db, currentEditingId, payload);
      showToast('기능이 수정되었습니다', 'success');
    } else {
      // 추가
      await createWhyFeature(db, payload);
      showToast('기능이 추가되었습니다', 'success');
    }

    closeModal();
    await renderFeatureList();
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
export async function initAdminWhyFeatures() {
  console.log('Initializing admin why features...');

  // 이벤트 리스너 등록
  const form = document.getElementById('feature-form');
  if (form) {
    form.addEventListener('submit', handleFormSubmit);
  }

  const iconInput = document.getElementById('icon-input');
  if (iconInput) {
    iconInput.addEventListener('change', handleIconSelect);
  }

  const addBtn = document.getElementById('add-feature-btn');
  if (addBtn) {
    addBtn.addEventListener('click', addNewFeature);
  }

  const closeBtn = document.getElementById('close-modal-btn');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeModal);
  }

  const cancelBtn = document.getElementById('cancel-btn');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', closeModal);
  }

  // 모달 배경 클릭 시 닫기
  const modal = document.getElementById('feature-modal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });
  }

  // 초기 렌더링
  await renderFeatureList();
}

// 전역으로 export (HTML에서 직접 사용 가능)
window.initAdminWhyFeatures = initAdminWhyFeatures;
window.addNewFeature = addNewFeature;
window.editFeature = editFeature;
window.deleteFeatureConfirm = deleteFeatureConfirm;
window.toggleFeatureStatus = toggleFeatureStatus;
window.clearIconPreview = clearIconPreview;
