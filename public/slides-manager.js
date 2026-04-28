// Hero Slides Management Script for Admin Page
// This file should be included in admin.html as a module

// Note: This file expects the following to be available in global scope:
// - window.firebaseDB (Firestore instance)
// - Firebase Firestore functions imported in admin.html

console.log('Slides Manager loaded');

// Initialize slides management when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Initializing slides management...');

    // Wait for Firebase to be initialized
    const waitForFirebase = setInterval(() => {
        if (window.firebaseDB) {
            clearInterval(waitForFirebase);
            initSlidesManagement();
        }
    }, 100);
});

async function initSlidesManagement() {
    const db = window.firebaseDB;
    if (!db) {
        console.error('Firebase DB not available');
        return;
    }

    // Import Firestore functions
    const { collection, getDocs, doc, getDoc, setDoc, deleteDoc, query, orderBy } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');

    // Import Storage functions
    const { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js');
    const storage = window.firebaseStorage || getStorage();

    // Load slides function
    async function loadSlides() {
        const slidesList = document.getElementById('slides-list');
        if (!slidesList) return;

        try {
            const slidesRef = collection(db, 'heroSlides');
            const q = query(slidesRef, orderBy('order', 'asc'));
            const querySnapshot = await getDocs(q);

            if (querySnapshot.empty) {
                slidesList.innerHTML = '<p class="text-gray-500">등록된 슬라이드가 없습니다.</p>';
                return;
            }

            slidesList.innerHTML = '';
            querySnapshot.forEach((docSnap) => {
                const slide = docSnap.data();
                const slideElement = createSlideElement(docSnap.id, slide);
                slidesList.appendChild(slideElement);
            });
        } catch (error) {
            console.error('슬라이드 로드 실패:', error);
            slidesList.innerHTML = '<p class="text-red-500">슬라이드를 불러오는데 실패했습니다.</p>';
        }
    }

    // Create slide element function
    function createSlideElement(id, slide) {
        const div = document.createElement('div');
        div.className = 'border rounded-lg p-4 bg-gray-50';
        div.innerHTML = `
            <div class="flex gap-4 flex-col md:flex-row">
                <div class="flex-shrink-0">
                    <img src="${slide.imageUrl || 'https://via.placeholder.com/300x200'}"
                         alt="슬라이드 미리보기"
                         class="w-full md:w-48 h-32 object-cover rounded-lg">
                </div>
                <div class="flex-1">
                    <div class="flex justify-between items-start mb-2 flex-wrap gap-2">
                        <div>
                            <h3 class="font-bold text-lg">${slide.title || '제목 없음'}</h3>
                            <p class="text-sm text-gray-600 mt-1">${slide.subtitle || '부제목 없음'}</p>
                        </div>
                        <div class="flex gap-2">
                            <span class="bg-blue-500 text-white px-2 py-1 rounded text-sm">순서: ${slide.order}</span>
                            ${slide.active ? '<span class="bg-green-500 text-white px-2 py-1 rounded text-sm">활성</span>' : '<span class="bg-gray-400 text-white px-2 py-1 rounded text-sm">비활성</span>'}
                        </div>
                    </div>
                    <p class="text-sm text-gray-700 mb-3">${slide.description || '설명 없음'}</p>
                    <div class="flex gap-2 flex-wrap">
                        <button data-slide-id="${id}" data-action="edit" class="bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600">수정</button>
                        <button data-slide-id="${id}" data-action="delete" class="bg-red-500 text-white px-3 py-1 rounded hover:bg-red-600">삭제</button>
                        <button data-slide-id="${id}" data-action="toggle" data-active="${!slide.active}" class="bg-gray-500 text-white px-3 py-1 rounded hover:bg-gray-600">
                            ${slide.active ? '비활성화' : '활성화'}
                        </button>
                    </div>
                </div>
            </div>
        `;

        // Add event listeners
        div.querySelector('[data-action="edit"]').addEventListener('click', () => editSlide(id));
        div.querySelector('[data-action="delete"]').addEventListener('click', () => deleteSlide(id));
        div.querySelector('[data-action="toggle"]').addEventListener('click', (e) => {
            const active = e.target.dataset.active === 'true';
            toggleSlideActive(id, active);
        });

        return div;
    }

    // Upload image to Firebase Storage
    async function uploadImage(file, slideId) {
        try {
            const timestamp = Date.now();
            const filename = `${timestamp}_${file.name}`;
            const storageRef = ref(storage, `heroSlides/${slideId}/${filename}`);

            await uploadBytes(storageRef, file);
            const downloadURL = await getDownloadURL(storageRef);
            return downloadURL;
        } catch (error) {
            console.error('이미지 업로드 실패:', error);
            throw error;
        }
    }

    // Show add slide modal
    function showAddSlideModal() {
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4';
        modal.innerHTML = `
            <div class="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                <h3 class="text-xl font-bold mb-4">새 슬라이드 추가</h3>
                <form id="slide-form" class="space-y-4">
                    <div>
                        <label class="block text-sm font-medium mb-1">순서</label>
                        <input type="number" name="order" value="1" min="1" required
                               class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1 text-blue-700">제목 - 한글</label>
                        <input type="text" name="titleKo" required
                               class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                               placeholder="몸을 훈련하고, 동작을 마스터하라.">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1 text-green-700">제목 - 영문</label>
                        <input type="text" name="titleEn"
                               class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                               placeholder="Train Your Body. Master the Movement.">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1 text-red-700">제목 - 중문</label>
                        <input type="text" name="titleZh"
                               class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                               placeholder="训练你的身体。掌握动作。">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1 text-blue-700">부제목 - 한글</label>
                        <textarea name="subtitleKo" rows="2"
                                  class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                                  placeholder="모션캡처 데이터로 검증된 커리큘럼..."></textarea>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1 text-green-700">부제목 - 영문</label>
                        <textarea name="subtitleEn" rows="2"
                                  class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                                  placeholder="Motion capture validated curriculum..."></textarea>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1 text-red-700">부제목 - 중문</label>
                        <textarea name="subtitleZh" rows="2"
                                  class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                                  placeholder="经动作捕捉数据验证的课程..."></textarea>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1 text-blue-700">설명 - 한글</label>
                        <input type="text" name="descriptionKo"
                               class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                               placeholder="500MP 모캡 스튜디오 · 실시간 VR · 전문가 커리큘럼">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1 text-green-700">설명 - 영문</label>
                        <input type="text" name="descriptionEn"
                               class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500"
                               placeholder="500MP Motion Capture Studio · Real-time VR · Expert Curriculum">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1 text-red-700">설명 - 중문</label>
                        <input type="text" name="descriptionZh"
                               class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500"
                               placeholder="500MP 动作捕捉工作室 · 实时VR · 专家课程">
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1">이미지</label>
                        <div class="space-y-2">
                            <input type="file" name="imageFile" accept="image/*" id="image-file-input"
                                   class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">
                            <div class="text-sm text-gray-500">또는</div>
                            <input type="url" name="imageUrl" id="image-url-input"
                                   class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                                   placeholder="이미지 URL 입력 (https://...)">
                        </div>
                        <div id="image-preview" class="mt-2 hidden">
                            <img src="" alt="미리보기" class="max-w-full h-48 object-cover rounded-lg border">
                        </div>
                    </div>
                    <div>
                        <label class="flex items-center">
                            <input type="checkbox" name="active" checked class="mr-2">
                            <span class="text-sm font-medium">활성화</span>
                        </label>
                    </div>
                    <div id="upload-progress" class="hidden">
                        <div class="w-full bg-gray-200 rounded-full h-2.5">
                            <div id="upload-progress-bar" class="bg-blue-600 h-2.5 rounded-full" style="width: 0%"></div>
                        </div>
                        <p class="text-sm text-gray-600 mt-1">업로드 중...</p>
                    </div>
                    <div class="flex gap-2 justify-end">
                        <button type="button" class="cancel-btn px-4 py-2 border rounded-lg hover:bg-gray-100">취소</button>
                        <button type="submit" class="submit-btn px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600">저장</button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        // Image preview functionality
        const fileInput = modal.querySelector('#image-file-input');
        const urlInput = modal.querySelector('#image-url-input');
        const preview = modal.querySelector('#image-preview');
        const previewImg = preview.querySelector('img');

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    previewImg.src = e.target.result;
                    preview.classList.remove('hidden');
                };
                reader.readAsDataURL(file);
                urlInput.value = ''; // Clear URL input
            }
        });

        urlInput.addEventListener('input', (e) => {
            if (e.target.value) {
                previewImg.src = e.target.value;
                preview.classList.remove('hidden');
                fileInput.value = ''; // Clear file input
            } else {
                preview.classList.add('hidden');
            }
        });

        modal.querySelector('.cancel-btn').addEventListener('click', () => modal.remove());

        modal.querySelector('#slide-form').addEventListener('submit', async (e) => {
            e.preventDefault();

            const formData = new FormData(e.target);
            const imageFile = formData.get('imageFile');
            const imageUrl = formData.get('imageUrl');

            // Validate that either file or URL is provided
            if (!imageFile.size && !imageUrl) {
                alert('이미지 파일을 선택하거나 URL을 입력해주세요.');
                return;
            }

            const submitBtn = modal.querySelector('.submit-btn');
            const uploadProgress = modal.querySelector('#upload-progress');
            submitBtn.disabled = true;
            submitBtn.textContent = '저장 중...';

            try {
                let finalImageUrl = imageUrl;

                // Upload image file if provided
                if (imageFile && imageFile.size > 0) {
                    uploadProgress.classList.remove('hidden');
                    const slidesRef = collection(db, 'heroSlides');
                    const newDocRef = doc(slidesRef);
                    finalImageUrl = await uploadImage(imageFile, newDocRef.id);
                }

                const slideData = {
                    order: parseInt(formData.get('order')),
                    titleKo: formData.get('titleKo'),
                    titleEn: formData.get('titleEn'),
                    titleZh: formData.get('titleZh'),
                    subtitleKo: formData.get('subtitleKo'),
                    subtitleEn: formData.get('subtitleEn'),
                    subtitleZh: formData.get('subtitleZh'),
                    descriptionKo: formData.get('descriptionKo'),
                    descriptionEn: formData.get('descriptionEn'),
                    descriptionZh: formData.get('descriptionZh'),
                    // 하위 호환성을 위해 한글을 기본값으로 유지
                    title: formData.get('titleKo'),
                    subtitle: formData.get('subtitleKo'),
                    description: formData.get('descriptionKo'),
                    imageUrl: finalImageUrl,
                    active: formData.get('active') === 'on',
                    createdAt: new Date().toISOString()
                };

                const slidesRef = collection(db, 'heroSlides');
                const newDocRef = doc(slidesRef);
                await setDoc(newDocRef, slideData);

                alert('슬라이드가 추가되었습니다.');
                modal.remove();
                loadSlides();
            } catch (error) {
                console.error('슬라이드 추가 실패:', error);
                alert('슬라이드 추가에 실패했습니다: ' + error.message);
                submitBtn.disabled = false;
                submitBtn.textContent = '저장';
                uploadProgress.classList.add('hidden');
            }
        });
    }

    // Edit slide
    async function editSlide(slideId) {
        try {
            const slideDoc = await getDoc(doc(db, 'heroSlides', slideId));
            if (!slideDoc.exists()) {
                alert('슬라이드를 찾을 수 없습니다.');
                return;
            }

            const slide = slideDoc.data();
            const modal = document.createElement('div');
            modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4';
            modal.innerHTML = `
                <div class="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                    <h3 class="text-xl font-bold mb-4">슬라이드 수정</h3>
                    <form id="edit-slide-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-medium mb-1">순서</label>
                            <input type="number" name="order" value="${slide.order}" min="1" required
                                   class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1 text-blue-700">제목 - 한글</label>
                            <input type="text" name="titleKo" value="${(slide.titleKo || slide.title || '').replace(/"/g, '&quot;')}" required
                                   class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1 text-green-700">제목 - 영문</label>
                            <input type="text" name="titleEn" value="${(slide.titleEn || '').replace(/"/g, '&quot;')}"
                                   class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1 text-red-700">제목 - 중문</label>
                            <input type="text" name="titleZh" value="${(slide.titleZh || '').replace(/"/g, '&quot;')}"
                                   class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1 text-blue-700">부제목 - 한글</label>
                            <textarea name="subtitleKo" rows="2"
                                      class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">${(slide.subtitleKo || slide.subtitle || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</textarea>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1 text-green-700">부제목 - 영문</label>
                            <textarea name="subtitleEn" rows="2"
                                      class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500">${(slide.subtitleEn || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</textarea>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1 text-red-700">부제목 - 중문</label>
                            <textarea name="subtitleZh" rows="2"
                                      class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500">${(slide.subtitleZh || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</textarea>
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1 text-blue-700">설명 - 한글</label>
                            <input type="text" name="descriptionKo" value="${(slide.descriptionKo || slide.description || '').replace(/"/g, '&quot;')}"
                                   class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1 text-green-700">설명 - 영문</label>
                            <input type="text" name="descriptionEn" value="${(slide.descriptionEn || '').replace(/"/g, '&quot;')}"
                                   class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1 text-red-700">설명 - 중문</label>
                            <input type="text" name="descriptionZh" value="${(slide.descriptionZh || '').replace(/"/g, '&quot;')}"
                                   class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1">현재 이미지</label>
                            <img src="${slide.imageUrl || ''}" alt="현재 이미지" class="w-full h-32 object-cover rounded-lg border mb-2">
                        </div>
                        <div>
                            <label class="block text-sm font-medium mb-1">새 이미지</label>
                            <div class="space-y-2">
                                <input type="file" name="imageFile" accept="image/*" id="edit-image-file-input"
                                       class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">
                                <div class="text-sm text-gray-500">또는</div>
                                <input type="url" name="imageUrl" id="edit-image-url-input" value="${slide.imageUrl || ''}"
                                       class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                                       placeholder="이미지 URL 입력 (https://...)">
                            </div>
                            <div id="edit-image-preview" class="mt-2 hidden">
                                <img src="" alt="미리보기" class="max-w-full h-48 object-cover rounded-lg border">
                            </div>
                        </div>
                        <div>
                            <label class="flex items-center">
                                <input type="checkbox" name="active" ${slide.active ? 'checked' : ''} class="mr-2">
                                <span class="text-sm font-medium">활성화</span>
                            </label>
                        </div>
                        <div id="edit-upload-progress" class="hidden">
                            <div class="w-full bg-gray-200 rounded-full h-2.5">
                                <div id="edit-upload-progress-bar" class="bg-blue-600 h-2.5 rounded-full" style="width: 0%"></div>
                            </div>
                            <p class="text-sm text-gray-600 mt-1">업로드 중...</p>
                        </div>
                        <div class="flex gap-2 justify-end">
                            <button type="button" class="cancel-btn px-4 py-2 border rounded-lg hover:bg-gray-100">취소</button>
                            <button type="submit" class="submit-btn px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600">저장</button>
                        </div>
                    </form>
                </div>
            `;
            document.body.appendChild(modal);

            // Image preview functionality for edit
            const fileInput = modal.querySelector('#edit-image-file-input');
            const urlInput = modal.querySelector('#edit-image-url-input');
            const preview = modal.querySelector('#edit-image-preview');
            const previewImg = preview.querySelector('img');

            fileInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        previewImg.src = e.target.result;
                        preview.classList.remove('hidden');
                    };
                    reader.readAsDataURL(file);
                }
            });

            urlInput.addEventListener('input', (e) => {
                if (e.target.value && e.target.value !== slide.imageUrl) {
                    previewImg.src = e.target.value;
                    preview.classList.remove('hidden');
                    fileInput.value = ''; // Clear file input
                } else {
                    preview.classList.add('hidden');
                }
            });

            modal.querySelector('.cancel-btn').addEventListener('click', () => modal.remove());

            modal.querySelector('#edit-slide-form').addEventListener('submit', async (e) => {
                e.preventDefault();

                const formData = new FormData(e.target);
                const imageFile = formData.get('imageFile');
                const imageUrl = formData.get('imageUrl');

                const submitBtn = modal.querySelector('.submit-btn');
                const uploadProgress = modal.querySelector('#edit-upload-progress');
                submitBtn.disabled = true;
                submitBtn.textContent = '저장 중...';

                try {
                    let finalImageUrl = imageUrl || slide.imageUrl;

                    // Upload new image file if provided
                    if (imageFile && imageFile.size > 0) {
                        uploadProgress.classList.remove('hidden');
                        finalImageUrl = await uploadImage(imageFile, slideId);
                    }

                    const slideData = {
                        order: parseInt(formData.get('order')),
                        titleKo: formData.get('titleKo'),
                        titleEn: formData.get('titleEn'),
                        titleZh: formData.get('titleZh'),
                        subtitleKo: formData.get('subtitleKo'),
                        subtitleEn: formData.get('subtitleEn'),
                        subtitleZh: formData.get('subtitleZh'),
                        descriptionKo: formData.get('descriptionKo'),
                        descriptionEn: formData.get('descriptionEn'),
                        descriptionZh: formData.get('descriptionZh'),
                        // 하위 호환성을 위해 한글을 기본값으로 유지
                        title: formData.get('titleKo'),
                        subtitle: formData.get('subtitleKo'),
                        description: formData.get('descriptionKo'),
                        imageUrl: finalImageUrl,
                        active: formData.get('active') === 'on',
                        updatedAt: new Date().toISOString()
                    };

                    await setDoc(doc(db, 'heroSlides', slideId), slideData, { merge: true });
                    alert('슬라이드가 수정되었습니다.');
                    modal.remove();
                    loadSlides();
                } catch (error) {
                    console.error('슬라이드 수정 실패:', error);
                    alert('슬라이드 수정에 실패했습니다: ' + error.message);
                    submitBtn.disabled = false;
                    submitBtn.textContent = '저장';
                    uploadProgress.classList.add('hidden');
                }
            });
        } catch (error) {
            console.error('슬라이드 불러오기 실패:', error);
            alert('슬라이드를 불러오는데 실패했습니다: ' + error.message);
        }
    }

    // Delete slide
    async function deleteSlide(slideId) {
        if (!confirm('정말로 이 슬라이드를 삭제하시겠습니까?')) {
            return;
        }

        try {
            await deleteDoc(doc(db, 'heroSlides', slideId));
            alert('슬라이드가 삭제되었습니다.');
            loadSlides();
        } catch (error) {
            console.error('슬라이드 삭제 실패:', error);
            alert('슬라이드 삭제에 실패했습니다: ' + error.message);
        }
    }

    // Toggle slide active status
    async function toggleSlideActive(slideId, active) {
        try {
            await setDoc(doc(db, 'heroSlides', slideId), { active, updatedAt: new Date().toISOString() }, { merge: true });
            loadSlides();
        } catch (error) {
            console.error('슬라이드 상태 변경 실패:', error);
            alert('슬라이드 상태 변경에 실패했습니다: ' + error.message);
        }
    }

    // Add event listener for add slide button
    const addSlideBtn = document.getElementById('add-slide-btn');
    if (addSlideBtn) {
        addSlideBtn.addEventListener('click', showAddSlideModal);
    }

    // Load slides when the slides section becomes active
    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            const slidesSection = document.getElementById('slides-section');
            if (slidesSection && slidesSection.classList.contains('active')) {
                loadSlides();
                observer.disconnect();
            }
        });
    });

    const slidesSection = document.getElementById('slides-section');
    if (slidesSection) {
        observer.observe(slidesSection, { attributes: true, attributeFilter: ['class'] });

        // Also load immediately if already active
        if (slidesSection.classList.contains('active')) {
            loadSlides();
        }
    }
}
