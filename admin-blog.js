import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { getDownloadURL, ref, uploadBytes } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js';
import { BLOG_GENRES, resolveBlogImageUrl, SAMPLE_POSTS } from './src/data/blog-posts.js';

let posts = [];
const defaultPostIds = new Set(SAMPLE_POSTS.map((post) => post.id));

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
  genreFilter: document.getElementById('blog-genre-filter'),
  statusFilter: document.getElementById('blog-status-filter'),
  search: document.getElementById('blog-search-input'),
  resultCount: document.getElementById('blog-result-count'),
  defaultNotice: document.getElementById('blog-default-notice'),
};

function db() {
  return window.firebaseDB;
}

function dateValue(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  return new Date(value).getTime() || 0;
}

function isDefaultPost(post) {
  return Boolean(post?.id && defaultPostIds.has(post.id));
}

function listValue(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === 'string') return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  return [];
}

function ensureCategoryOption(value) {
  if (!elements.category || !value) return;
  elements.category.querySelector('[data-legacy-category]')?.remove();
  const exists = [...elements.category.options].some((option) => option.value === value);
  if (!exists) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = `${value} (기존 장르)`;
    option.dataset.legacyCategory = 'true';
    elements.category.appendChild(option);
  }
  elements.category.value = value;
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
  if (elements.published) elements.published.disabled = false;
  elements.defaultNotice?.classList.add('hidden');
}

function updateImagePreview(url) {
  if (!elements.imagePreview || !elements.imagePreviewImg) return;
  elements.imagePreview.classList.toggle('hidden', !url);
  if (url) elements.imagePreviewImg.src = resolveBlogImageUrl(url);
  else elements.imagePreviewImg.removeAttribute('src');
}

function galleryUrlList() {
  return (elements.galleryUrls?.value || '').split(/\r?\n/).map((url) => url.trim()).filter(Boolean);
}

function updateGalleryPreview(urls = galleryUrlList()) {
  if (!elements.galleryPreview) return;
  elements.galleryPreview.replaceChildren(...urls.map((url, index) => {
    const image = document.createElement('img');
    image.src = resolveBlogImageUrl(url);
    image.alt = `상세 이미지 ${index + 1}`;
    image.className = 'w-full aspect-[2/3] object-cover rounded-lg border border-border bg-gray-100';
    return image;
  }));
}

function openModal(post) {
  const defaultPost = isDefaultPost(post);
  if (elements.modalTitle) elements.modalTitle.textContent = post ? `${post.category || '장르'} 블로그 글 수정` : '블로그 글 작성';
  if (elements.id) elements.id.value = post?.id || '';
  if (elements.title) elements.title.value = post?.title || '';
  const selectedGenre = BLOG_GENRES.includes(elements.genreFilter?.value) ? elements.genreFilter.value : BLOG_GENRES[0];
  ensureCategoryOption(post?.category || selectedGenre);
  if (elements.imageUrl) elements.imageUrl.value = post?.imageUrl || '';
  if (elements.imageFile) elements.imageFile.value = '';
  if (elements.galleryUrls) elements.galleryUrls.value = listValue(post?.imageUrls).join('\n');
  if (elements.galleryFiles) elements.galleryFiles.value = '';
  if (elements.summary) elements.summary.value = post?.summary || '';
  if (elements.content) elements.content.value = post?.content || '';
  if (elements.difficulty) elements.difficulty.value = post?.difficulty || '입문';
  if (elements.duration) elements.duration.value = post?.duration || '';
  if (elements.contentId) elements.contentId.value = post?.contentId || '';
  if (elements.movementSteps) elements.movementSteps.value = listValue(post?.movementSteps).join('\n');
  if (elements.keyPoints) elements.keyPoints.value = listValue(post?.keyPoints).join('\n');
  if (elements.cautions) elements.cautions.value = listValue(post?.cautions).join('\n');
  if (elements.published) {
    elements.published.checked = defaultPost || post?.published === true;
    elements.published.disabled = defaultPost;
  }
  if (elements.featured) elements.featured.checked = post?.featured === true;
  if (elements.readTime) elements.readTime.value = post?.readTime || 4;
  elements.defaultNotice?.classList.toggle('hidden', !defaultPost);
  updateImagePreview(post?.imageUrl || '');
  updateGalleryPreview(listValue(post?.imageUrls));
  elements.modal?.classList.remove('hidden');
  elements.title?.focus();
}

async function uploadImage(file) {
  if (!window.firebaseStorage) throw new Error('Firebase Storage가 준비되지 않았습니다.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('JPG, PNG, WebP 이미지만 업로드할 수 있습니다.');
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

function visiblePosts() {
  const genre = elements.genreFilter?.value || '전체';
  const status = elements.statusFilter?.value || '전체';
  const keyword = elements.search?.value.trim().toLocaleLowerCase('ko-KR') || '';
  return posts.filter((post) => {
    if (genre !== '전체' && post.category !== genre) return false;
    if (status === '공개' && post.published !== true) return false;
    if (status === '임시 저장' && post.published === true) return false;
    if (!keyword) return true;
    return [post.title, post.summary, post.content, post.category]
      .filter(Boolean)
      .some((value) => String(value).toLocaleLowerCase('ko-KR').includes(keyword));
  });
}

async function removePost(post) {
  const restoresDefault = isDefaultPost(post);
  const prompt = restoresDefault
    ? `“${post.title}” 수정본을 지우고 기본 글로 복원하시겠습니까?`
    : `“${post.title}” 글을 삭제하시겠습니까?`;
  if (!confirm(prompt)) return;
  try {
    await deleteDoc(doc(db(), 'blogPosts', post.id));
    await loadPosts();
    showMessage(restoresDefault ? '기본 글로 복원되었습니다.' : '블로그 글이 삭제되었습니다.');
  } catch (error) {
    showMessage(`삭제 실패: ${error.message}`, true);
  }
}

function render() {
  if (!elements.tbody) return;
  elements.tbody.replaceChildren();
  const filtered = visiblePosts();
  if (elements.resultCount) elements.resultCount.textContent = `총 ${posts.length}개 중 ${filtered.length}개`;

  if (!filtered.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.className = 'px-3 py-8 text-center text-muted-foreground';
    cell.textContent = posts.length ? '선택한 조건에 맞는 블로그 글이 없습니다.' : '등록된 블로그 글이 없습니다.';
    row.appendChild(cell);
    elements.tbody.appendChild(row);
    return;
  }

  for (const post of filtered) {
    const row = document.createElement('tr');
    row.className = 'border-b border-border';

    const titleCell = document.createElement('td');
    titleCell.className = 'px-3 py-3 font-medium';
    const title = document.createElement('span');
    title.textContent = post.title || '제목 없음';
    titleCell.appendChild(title);
    if (isDefaultPost(post)) {
      const badge = document.createElement('span');
      badge.className = 'ml-2 inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700';
      badge.textContent = post._source === 'fallback' ? '기본 글' : '수정본';
      titleCell.appendChild(badge);
    }
    row.appendChild(titleCell);

    const values = [
      post.category || '-',
      post.published === true ? '공개' : '임시 저장',
      dateValue(post.updatedAt || post.publishedAt) ? new Date(dateValue(post.updatedAt || post.publishedAt)).toLocaleDateString('ko-KR') : '-',
    ];

    values.forEach((value) => {
      const cell = document.createElement('td');
      cell.className = 'px-3 py-3 text-muted-foreground';
      cell.textContent = value;
      row.appendChild(cell);
    });

    const actions = document.createElement('td');
    actions.className = 'px-3 py-3 text-right whitespace-nowrap';
    actions.appendChild(actionButton('수정', 'text-blue-600 hover:text-blue-800 mr-3', () => openModal(post)));
    if (post._source === 'fallback') {
      const label = document.createElement('span');
      label.className = 'text-xs text-muted-foreground';
      label.textContent = '항상 공개';
      actions.appendChild(label);
    } else {
      actions.appendChild(actionButton(isDefaultPost(post) ? '기본값 복원' : '삭제', 'text-red-600 hover:text-red-800', () => removePost(post)));
    }
    row.appendChild(actions);
    elements.tbody.appendChild(row);
  }
}

async function loadPosts() {
  if (!db() || !elements.tbody) return;
  elements.tbody.innerHTML = '<tr><td colspan="5" class="px-3 py-8 text-center text-muted-foreground">불러오는 중...</td></tr>';
  try {
    const snapshot = await getDocs(collection(db(), 'blogPosts'));
    const remotePosts = snapshot.docs.map((item) => ({ id: item.id, ...item.data(), _source: 'firestore' }));
    const remoteIds = new Set(remotePosts.map((post) => post.id));
    const defaultPosts = SAMPLE_POSTS
      .filter((post) => !remoteIds.has(post.id))
      .map((post) => ({ ...post, published: true, _source: 'fallback' }));
    posts = [...remotePosts, ...defaultPosts]
      .sort((a, b) => dateValue(b.updatedAt || b.publishedAt) - dateValue(a.updatedAt || a.publishedAt));
    render();
  } catch (error) {
    elements.tbody.innerHTML = '<tr><td colspan="5" class="px-3 py-8 text-center text-red-600">게시글을 불러오지 못했습니다.</td></tr>';
    console.error('[Admin Blog] 로드 실패:', error);
  }
}

elements.form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const existing = posts.find((post) => post.id === elements.id?.value);
  const title = elements.title?.value.trim() || '';
  const category = elements.category?.value.trim() || '';
  const content = elements.content?.value.trim() || '';
  const published = isDefaultPost(existing) || elements.published?.checked === true;
  const submitButton = elements.form.querySelector('button[type="submit"]');
  if (!title || !category || !content) {
    showMessage('제목, 장르, 동작 소개 및 설명을 입력해 주세요.', true);
    return;
  }
  if (!BLOG_GENRES.includes(category) && (!existing || existing.category !== category)) {
    showMessage('목록에서 지원하는 장르를 선택해 주세요.', true);
    return;
  }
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
  if (!existing && imageUrls.length < 2) {
    showMessage('상세 페이지에는 세로 이미지가 최소 2장 필요합니다.', true);
    if (submitButton) { submitButton.disabled = false; submitButton.textContent = '저장'; }
    return;
  }
  const payload = {
    title,
    category,
    imageUrl,
    imageUrls,
    summary: elements.summary?.value.trim(),
    content,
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

  try {
    if (existing) {
      if (existing._source === 'fallback') {
        payload.createdAt = serverTimestamp();
        payload.publishedAt = serverTimestamp();
        if (existing.theme) payload.theme = existing.theme;
        await setDoc(doc(db(), 'blogPosts', existing.id), payload, { merge: true });
      } else {
        if (published && !existing.publishedAt) payload.publishedAt = serverTimestamp();
        await updateDoc(doc(db(), 'blogPosts', existing.id), payload);
      }
    } else {
      payload.createdAt = serverTimestamp();
      if (published) payload.publishedAt = serverTimestamp();
      await addDoc(collection(db(), 'blogPosts'), payload);
    }
    closeModal();
    await loadPosts();
    showMessage(`${category} 블로그 글이 저장되었습니다.`);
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

[elements.genreFilter, elements.statusFilter].forEach((control) => control?.addEventListener('change', render));
elements.search?.addEventListener('input', render);

document.getElementById('add-blog-post-btn')?.addEventListener('click', () => openModal());
document.getElementById('close-blog-modal-btn')?.addEventListener('click', closeModal);
document.getElementById('cancel-blog-btn')?.addEventListener('click', closeModal);
document.querySelector('[data-page="blog-section"]')?.addEventListener('click', loadPosts);

window.firebaseAuth?.onAuthStateChanged((user) => {
  if (user) loadPosts();
});
