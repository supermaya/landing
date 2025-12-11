// components/admin-testimonials.js
// 관리자 페이지 - Testimonials 관리 컴포넌트

import { DEFAULT_TESTIMONIALS, getTestimonials, saveTestimonials } from '../lib/testimonials.js';

// 전역 변수
let currentTestimonials = [...DEFAULT_TESTIMONIALS];
let currentVisiblePageCount = 3;
let testimonialsDB = null;
let testimonialsStorage = null;

/**
 * 초기화
 */
export async function initAdminTestimonials(db, storage) {
    testimonialsDB = db;
    testimonialsStorage = storage;

    await loadTestimonials();
    render();
    attachEventListeners();
}

/**
 * Firestore에서 Testimonials 로드
 */
async function loadTestimonials() {
    try {
        const data = await getTestimonials(testimonialsDB);
        currentTestimonials = data.cards;
        currentVisiblePageCount = data.visiblePageCount;

        // visiblePageCount select 업데이트
        const select = document.getElementById('visible-page-count');
        if (select) {
            select.value = currentVisiblePageCount;
        }
    } catch (error) {
        console.error('Testimonials 로드 실패:', error);
        currentTestimonials = [...DEFAULT_TESTIMONIALS];
        currentVisiblePageCount = 3;
    }
}

/**
 * 전체 렌더링
 */
function render() {
    renderCardEditors();
    renderPreview();
}

/**
 * 카드 에디터 렌더링
 */
function renderCardEditors() {
    const container = document.getElementById('testimonials-card-editors');
    if (!container) return;

    container.innerHTML = '';

    currentTestimonials.forEach((card, index) => {
        const dropZoneId = `test-drop-zone-${index}`;
        const fileInputId = `test-file-input-${index}`;

        const editorHTML = `
            <div class="card-editor border rounded-lg p-4">
                <h3 class="text-lg font-bold mb-4">카드 ${index + 1}</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <!-- 좌측: 이미지 업로드 -->
                    <div>
                        <label class="block text-sm font-medium mb-2">아이콘 이미지</label>
                        <div id="${dropZoneId}" class="drop-zone mb-4" data-index="${index}">
                            <input type="file" id="${fileInputId}" accept="image/*" style="display: none;" data-index="${index}">
                            <svg class="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48">
                                <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                            </svg>
                            <p class="mt-2 text-sm text-gray-600">드래그 앤 드롭 또는 클릭하여 이미지 업로드</p>
                            <p class="text-xs text-gray-500 mt-1">PNG, JPG, GIF (최대 5MB)</p>
                        </div>

                        <label class="block text-sm font-medium mb-2">또는 이미지 URL 입력</label>
                        <input type="text" data-index="${index}" data-field="iconUrl" value="${card.iconUrl}"
                               class="testimonial-input w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">

                        <div class="mt-2">
                            <label class="block text-sm font-medium mb-2">미리보기</label>
                            <img src="${card.iconUrl}" alt="${card.userName}"
                                 class="w-24 h-24 rounded-full mx-auto border"
                                 onerror="this.src='https://placehold.co/100x100/A9D4FF/333333?text=User'">
                        </div>
                    </div>

                    <!-- 우측: 텍스트 입력 -->
                    <div>
                        <label class="block text-sm font-medium mb-2">제목</label>
                        <input type="text" data-index="${index}" data-field="title" value="${card.title}"
                               class="testimonial-input w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 mb-3"
                               placeholder='"제목을 입력하세요"'>

                        <label class="block text-sm font-medium mb-2">본문</label>
                        <textarea data-index="${index}" data-field="body" rows="4"
                                  class="testimonial-input w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 mb-3"
                                  placeholder="후기 내용을 입력하세요">${card.body}</textarea>

                        <label class="block text-sm font-medium mb-2">사용자 이름</label>
                        <input type="text" data-index="${index}" data-field="userName" value="${card.userName}"
                               class="testimonial-input w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 mb-3"
                               placeholder="이름을 입력하세요">

                        <label class="block text-sm font-medium mb-2">사용자 역할/소속</label>
                        <input type="text" data-index="${index}" data-field="userRole" value="${card.userRole}"
                               class="testimonial-input w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                               placeholder="역할이나 소속을 입력하세요">
                    </div>
                </div>
            </div>
        `;

        container.insertAdjacentHTML('beforeend', editorHTML);
    });

    // 입력 이벤트 리스너 재등록
    document.querySelectorAll('.testimonial-input').forEach(input => {
        input.addEventListener('input', handleInputChange);
    });

    // 드래그앤드롭 이벤트 리스너 재등록
    setupImageUploadListeners();
}

/**
 * 미리보기 렌더링
 */
function renderPreview() {
    const container = document.getElementById('testimonials-preview');
    if (!container) return;

    // 첫 6개 카드만 미리보기
    const previewCards = currentTestimonials.slice(0, 6);

    container.innerHTML = previewCards.map(card => `
        <div class="bg-white p-4 rounded-lg shadow">
            <img src="${card.iconUrl}" alt="${card.userName}"
                 class="w-20 h-20 rounded-full mx-auto mb-3"
                 onerror="this.src='https://placehold.co/100x100/A9D4FF/333333?text=User'">
            <h3 class="font-bold text-center mb-2">${card.title}</h3>
            <p class="text-sm text-gray-700 text-center mb-2">${card.body.substring(0, 100)}...</p>
            <p class="text-xs text-gray-500 text-center">- ${card.userName} (${card.userRole})</p>
        </div>
    `).join('');
}

/**
 * 입력 변경 처리
 */
function handleInputChange(e) {
    const index = parseInt(e.target.dataset.index);
    const field = e.target.dataset.field;
    const value = e.target.value;

    currentTestimonials[index][field] = value;
    renderPreview();
}

/**
 * 이미지 업로드 리스너 설정
 */
function setupImageUploadListeners() {
    document.querySelectorAll('[id^="test-drop-zone-"]').forEach(dropZone => {
        const index = parseInt(dropZone.dataset.index);
        const fileInput = dropZone.querySelector('input[type="file"]');

        // 클릭으로 파일 선택
        dropZone.addEventListener('click', () => {
            fileInput.click();
        });

        // 파일 선택 시
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                handleImageUpload(file, index);
            }
        });

        // 드래그 이벤트
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('drag-over');
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('drag-over');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');

            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                handleImageUpload(file, index);
            } else {
                alert('이미지 파일만 업로드 가능합니다.');
            }
        });
    });
}

/**
 * 이미지 업로드 처리
 */
async function handleImageUpload(file, index) {
    if (file.size > 5 * 1024 * 1024) {
        alert('파일 크기는 5MB 이하여야 합니다.');
        return;
    }

    const dropZone = document.querySelector(`#test-drop-zone-${index}`);
    if (!dropZone) return;

    try {
        dropZone.classList.add('uploading');
        dropZone.innerHTML = '<p class="text-blue-500">업로드 중...</p>';

        // Firebase Storage에 업로드
        const { ref, uploadBytes, getDownloadURL, deleteObject } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js');

        // 이전 이미지 URL 저장
        const oldImageUrl = currentTestimonials[index].iconUrl;

        const timestamp = Date.now();
        const fileName = `testimonials/${currentTestimonials[index].id}/${timestamp}_${file.name}`;
        const storageRef = ref(testimonialsStorage, fileName);

        // 파일 업로드
        const snapshot = await uploadBytes(storageRef, file);
        const downloadURL = await getDownloadURL(snapshot.ref);

        // 이전 이미지 삭제 (Firebase Storage URL인 경우만)
        if (oldImageUrl && oldImageUrl.includes('firebasestorage.googleapis.com')) {
            try {
                const decodedUrl = decodeURIComponent(oldImageUrl);
                const pathMatch = decodedUrl.match(/\/o\/(.+?)\?/);
                if (pathMatch && pathMatch[1]) {
                    const filePath = pathMatch[1];
                    const fileRef = ref(testimonialsStorage, filePath);
                    await deleteObject(fileRef);
                }
            } catch (error) {
                console.warn('이전 이미지 삭제 실패 (무시됨):', error);
            }
        }

        // currentTestimonials 업데이트
        currentTestimonials[index].iconUrl = downloadURL;

        // UI 업데이트
        renderCardEditors();
        renderPreview();

        alert('이미지 업로드 성공!');
    } catch (error) {
        console.error('이미지 업로드 실패:', error);
        alert('이미지 업로드 실패: ' + error.message);
        renderCardEditors();
    }
}

/**
 * 이벤트 리스너 등록
 */
function attachEventListeners() {
    // visiblePageCount 변경 이벤트
    const visiblePageCountSelect = document.getElementById('visible-page-count');
    if (visiblePageCountSelect) {
        visiblePageCountSelect.addEventListener('change', (e) => {
            currentVisiblePageCount = parseInt(e.target.value);
        });
    }

    // 저장 버튼
    const saveButton = document.getElementById('save-testimonials-btn');
    if (saveButton) {
        saveButton.addEventListener('click', handleSave);
    }
}

/**
 * 저장 처리
 */
async function handleSave() {
    if (!testimonialsDB) {
        alert('Firestore가 비활성화되어 있습니다.');
        return;
    }

    try {
        await saveTestimonials(testimonialsDB, currentTestimonials, currentVisiblePageCount);
        alert('저장되었습니다!');

        // 로컬스토리지에도 백업
        localStorage.setItem('stepmaster_testimonials', JSON.stringify({
            cards: currentTestimonials,
            visiblePageCount: currentVisiblePageCount
        }));
    } catch (error) {
        console.error('저장 실패:', error);
        alert('저장 실패: ' + error.message);
    }
}

// 전역으로 export
window.initAdminTestimonials = initAdminTestimonials;
