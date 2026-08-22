import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { getDownloadURL, ref, uploadBytes } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js';

let posts = [];

const elements = {
  tbody: document.getElementById('blog-posts-tbody'),
  modal: document.getElementById('blog-post-modal'),
  form: document.getElementById('blog-post-form'),
  id: document.getElementById('blog-post-id'),
  title: document.getElementById('blog-title'),
  category: document.getElementById('blog-category'),
  imageUrl: document.getElementById('blog-image-url'),
  imageFile: document.getElementById('blog-image-file'),
  imagePreview: document.getElementById('blog-image-preview'),
  imagePreviewImg: document.getElementById('blog-image-preview-img'),
  galleryUrls: document.getElementById('blog-gallery-urls'),
  galleryFiles: document.getElementById('blog-gallery-files'),
  galleryPreview: document.getElementById('blog-gallery-preview'),
  summary: document.getElementById('blog-summary'),
  content: document.getElementById('blog-content'),
  difficulty: document.getElementById('blog-difficulty'),
  duration: document.getElementById('blog-duration'),
  contentId: document.getElementById('blog-content-id'),
  movementSteps: document.getElementById('blog-movement-steps'),
  keyPoints: document.getElementById('blog-key-points'),
  cautions: document.getElementById('blog-cautions'),
  readTime: document.getElementById('blog-read-time'),
  published: document.getElementById('blog-published'),
  featured: document.getElementById('blog-featured'),
  modalTitle: document.getElementById('blog-modal-title'),
  message: document.getElementById('blog-admin-message'),
};

function db() {
  return window.firebaseDB;
}

function dateValue(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  return 0;
}

function showMessage(text, error = false) {
  if (!elements.message) return;
  elements.message.textContent = text;
  elements.message.className = `px-4 py-3 rounded-lg mb-4 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`;
  setTimeout(() => elements.message?.classList.add('hidden'), 3500);
}

function closeModal() {
  elements.modal?.classList.add('hidden');
  elements.form?.reset();
  if (elements.id) elements.id.value = '';
}

function updateImagePreview(url) {
  if (!elements.imagePreview || !elements.imagePreviewImg) return;
  elements.imagePreview.classList.toggle('hidden', !url);
  if (url) elements.imagePreviewImg.src = url;
  else elements.imagePreviewImg.removeAttribute('src');
}

function galleryUrlList() {
  return (elements.galleryUrls?.value || '').split(/\r?\n/).map((url) => url.trim()).filter(Boolean);
}

function updateGalleryPreview(urls = galleryUrlList()) {
  if (!elements.galleryPreview) return;
  elements.galleryPreview.replaceChildren(...urls.map((url, index) => {
    const image = document.createElement('img');
    image.src = url;
    image.alt = `상세 이미지 ${index + 1}`;
    image.className = 'w-full aspect-[2/3] object-cover rounded-lg border border-border bg-gray-100';
    return image;
  }));
}

function openModal(post) {
  if (elements.modalTitle) elements.modalTitle.textContent = post ? '블로그 글 수정' : '블로그 글 작성';
  if (elements.id) elements.id.value = post?.id || '';
  if (elements.title) elements.title.value = post?.title || '';
  if (elements.category) elements.category.value = post?.category || '';
  if (elements.imageUrl) elements.imageUrl.value = post?.imageUrl || '';
  if (elements.imageFile) elements.imageFile.value = '';
  if (elements.galleryUrls) elements.galleryUrls.value = (post?.imageUrls || []).join('\n');
  if (elements.galleryFiles) elements.galleryFiles.value = '';
  if (elements.summary) elements.summary.value = post?.summary || '';
  if (elements.content) elements.content.value = post?.content || '';
  if (elements.difficulty) elements.difficulty.value = post?.difficulty || '입문';
  if (elements.duration) elements.duration.value = post?.duration || '';
  if (elements.contentId) elements.contentId.value = post?.contentId || '';
  if (elements.movementSteps) elements.movementSteps.value = (post?.movementSteps || []).join('\n');
  if (elements.keyPoints) elements.keyPoints.value = (post?.keyPoints || []).join('\n');
  if (elements.cautions) elements.cautions.value = (post?.cautions || []).join('\n');
  if (elements.published) elements.published.checked = post?.published === true;
  if (elements.featured) elements.featured.checked = post?.featured === true;
  if (elements.readTime) elements.readTime.value = post?.readTime || 4;
  updateImagePreview(post?.imageUrl || '');
  updateGalleryPreview(post?.imageUrls || []);
  elements.modal?.classList.remove('hidden');
  elements.title?.focus();
}

async function uploadImage(file) {
  if (!window.firebaseStorage) throw new Error('Firebase Storage가 준비되지 않았습니다.');
  if (file.size > 5 * 1024 * 1024) throw new Error('이미지는 5MB 이하만 업로드할 수 있습니다.');
  const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const safeName = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
  const imageRef = ref(window.firebaseStorage, `blog-images/${safeName}`);
  await uploadBytes(imageRef, file, { contentType: file.type });
  return getDownloadURL(imageRef);
}

async function uploadImages(files) {
  return Promise.all([...files].map(uploadImage));
}

function actionButton(label, classes, handler) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.className = classes;
  button.addEventListener('click', handler);
  return button;
}

function render() {
  if (!elements.tbody) return;
  elements.tbody.replaceChildren();

  if (!posts.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.className = 'px-3 py-8 text-center text-muted-foreground';
    cell.textContent = '등록된 블로그 글이 없습니다.';
    row.appendChild(cell);
    elements.tbody.appendChild(row);
    return;
  }

  for (const post of posts) {
    const row = document.createElement('tr');
    row.className = 'border-b border-border';

    const values = [
      post.title || '제목 없음',
      post.category || '-',
      post.published ? '공개' : '임시 저장',
      dateValue(post.updatedAt) ? new Date(dateValue(post.updatedAt)).toLocaleDateString('ko-KR') : '-',
    ];

    values.forEach((value, index) => {
      const cell = document.createElement('td');
      cell.className = `px-3 py-3 ${index === 0 ? 'font-medium' : 'text-muted-foreground'}`;
      cell.textContent = value;
      row.appendChild(cell);
    });

    const actions = document.createElement('td');
    actions.className = 'px-3 py-3 text-right whitespace-nowrap';
    actions.append(
      actionButton('수정', 'text-blue-600 hover:text-blue-800 mr-3', () => openModal(post)),
      actionButton('삭제', 'text-red-600 hover:text-red-800', async () => {
        if (!confirm(`“${post.title}” 글을 삭제하시겠습니까?`)) return;
        try {
          await deleteDoc(doc(db(), 'blogPosts', post.id));
          await loadPosts();
          showMessage('블로그 글이 삭제되었습니다.');
        } catch (error) {
          showMessage(`삭제 실패: ${error.message}`, true);
        }
      }),
    );
    row.appendChild(actions);
    elements.tbody.appendChild(row);
  }
}

async function loadPosts() {
  if (!db() || !elements.tbody) return;
  elements.tbody.innerHTML = '<tr><td colspan="5" class="px-3 py-8 text-center text-muted-foreground">불러오는 중...</td></tr>';
  try {
    const snapshot = await getDocs(collection(db(), 'blogPosts'));
    posts = snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .sort((a, b) => dateValue(b.updatedAt) - dateValue(a.updatedAt));
    render();
  } catch (error) {
    elements.tbody.innerHTML = '<tr><td colspan="5" class="px-3 py-8 text-center text-red-600">게시글을 불러오지 못했습니다.</td></tr>';
    console.error('[Admin Blog] 로드 실패:', error);
  }
}

elements.form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const existing = posts.find((post) => post.id === elements.id?.value);
  const published = elements.published?.checked === true;
  const submitButton = elements.form.querySelector('button[type="submit"]');
  if (submitButton) { submitButton.disabled = true; submitButton.textContent = '저장 중...'; }

  let imageUrl = elements.imageUrl?.value.trim() || '';
  let imageUrls = galleryUrlList();
  try {
    const file = elements.imageFile?.files?.[0];
    if (file) imageUrl = await uploadImage(file);
    if (elements.galleryFiles?.files?.length) imageUrls.push(...await uploadImages(elements.galleryFiles.files));
    imageUrls = [...new Set(imageUrls.filter(Boolean))];
  } catch (error) {
    showMessage(`이미지 업로드 실패: ${error.message}`, true);
    if (submitButton) { submitButton.disabled = false; submitButton.textContent = '저장'; }
    return;
  }
  if (imageUrls.length < 2) {
    showMessage('상세 페이지에는 세로 이미지가 최소 2장 필요합니다.', true);
    if (submitButton) { submitButton.disabled = false; submitButton.textContent = '저장'; }
    return;
  }
  const payload = {
    title: elements.title?.value.trim(),
    category: elements.category?.value.trim(),
    imageUrl,
    imageUrls,
    summary: elements.summary?.value.trim(),
    content: elements.content?.value.trim(),
    difficulty: elements.difficulty?.value || '입문',
    duration: elements.duration?.value.trim() || '',
    contentId: elements.contentId?.value.trim() || '',
    movementSteps: (elements.movementSteps?.value || '').split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
    keyPoints: (elements.keyPoints?.value || '').split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
    cautions: (elements.cautions?.value || '').split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
    published,
    featured: elements.featured?.checked === true,
    readTime: Number(elements.readTime?.value) || 4,
    updatedAt: serverTimestamp(),
  };

  if (!payload.title || !payload.content) return;

  try {
    if (existing) {
      if (published && !existing.publishedAt) payload.publishedAt = serverTimestamp();
      await updateDoc(doc(db(), 'blogPosts', existing.id), payload);
    } else {
      payload.createdAt = serverTimestamp();
      if (published) payload.publishedAt = serverTimestamp();
      await addDoc(collection(db(), 'blogPosts'), payload);
    }
    closeModal();
    await loadPosts();
    showMessage('블로그 글이 저장되었습니다.');
  } catch (error) {
    showMessage(`저장 실패: ${error.message}`, true);
  } finally {
    if (submitButton) { submitButton.disabled = false; submitButton.textContent = '저장'; }
  }
});

elements.imageUrl?.addEventListener('input', () => updateImagePreview(elements.imageUrl.value.trim()));
elements.imageFile?.addEventListener('change', () => {
  const file = elements.imageFile.files?.[0];
  if (file) updateImagePreview(URL.createObjectURL(file));
});
elements.galleryUrls?.addEventListener('input', () => updateGalleryPreview());
elements.galleryFiles?.addEventListener('change', () => {
  const localUrls = [...(elements.galleryFiles.files || [])].map((file) => URL.createObjectURL(file));
  updateGalleryPreview([...galleryUrlList(), ...localUrls]);
});

document.getElementById('add-blog-post-btn')?.addEventListener('click', () => openModal());
document.getElementById('close-blog-modal-btn')?.addEventListener('click', closeModal);
document.getElementById('cancel-blog-btn')?.addEventListener('click', closeModal);
document.querySelector('[data-page="blog-section"]')?.addEventListener('click', loadPosts);

window.firebaseAuth?.onAuthStateChanged((user) => {
  if (user) loadPosts();
});
