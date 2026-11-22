import { collection, getDocs, query, where } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

import { resolveBlogImageUrl, SAMPLE_POSTS } from '../data/blog-posts.js';

let posts = [];
let loaded = false;
let activeCategory = '전체';

function dateValue(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  return new Date(value).getTime() || 0;
}

function formatDate(value) {
  const millis = dateValue(value);
  return millis ? new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }).format(millis) : 'StepMaster 에디터';
}

function visual(post, className = 'h-52') {
  if (post.imageUrl) {
    const image = document.createElement('img');
    image.src = resolveBlogImageUrl(post.imageUrl);
    image.alt = post.title || '';
    image.loading = 'lazy';
    image.className = `w-full ${className} object-cover`;
    image.addEventListener('error', () => image.replaceWith(visual({ ...post, imageUrl: '' }, className)));
    return image;
  }
  const box = document.createElement('div');
  box.className = `blog-card-visual w-full ${className} bg-gradient-to-br ${post.theme || 'from-slate-600 to-zinc-950'}`;
  const category = document.createElement('span');
  category.textContent = post.category || 'MOVEMENT';
  const mark = document.createElement('strong');
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = (post.category || 'SM').slice(0, 2);
  box.append(category, mark);
  return box;
}

function postMeta(post) {
  return [post.category, formatDate(post.publishedAt || post.updatedAt), post.readTime ? `${post.readTime}분 읽기` : ''].filter(Boolean).join(' · ');
}

function createCard(post) {
  const card = document.createElement('article');
  card.className = 'blog-post-card bg-white rounded-2xl overflow-hidden border border-gray-200';
  card.appendChild(visual(post));
  const body = document.createElement('div');
  body.className = 'p-6';
  const meta = document.createElement('p'); meta.className = 'text-xs font-bold text-blue-600'; meta.textContent = postMeta(post);
  const title = document.createElement('h3'); title.className = 'text-xl font-bold text-gray-900 mt-3 leading-snug'; title.textContent = post.title || '제목 없음';
  const summary = document.createElement('p'); summary.className = 'text-gray-600 mt-3 line-clamp-3 leading-6'; summary.textContent = post.summary || String(post.content || '').slice(0, 140);
  const button = document.createElement('button'); button.type = 'button'; button.className = 'blog-read-link'; button.textContent = '자세히 읽기 →'; button.addEventListener('click', () => showPost(post.id));
  body.append(meta, title, summary, button); card.appendChild(body); return card;
}

function renderFeatured(filtered) {
  const section = document.getElementById('blog-featured-section');
  const container = document.getElementById('blog-featured');
  if (!section || !container) return;
  const post = filtered.find((item) => item.featured) || filtered[0];
  section.classList.toggle('hidden', !post); container.replaceChildren();
  if (!post) return;
  const article = document.createElement('article'); article.className = 'blog-featured-card grid md:grid-cols-2 bg-white rounded-3xl overflow-hidden border border-gray-200';
  article.appendChild(visual(post, 'h-64 md:h-full min-h-[320px]'));
  const body = document.createElement('div'); body.className = 'p-7 md:p-10 flex flex-col justify-center';
  const meta = document.createElement('p'); meta.className = 'text-xs font-bold text-blue-600'; meta.textContent = postMeta(post);
  const title = document.createElement('h2'); title.className = 'text-2xl md:text-4xl font-black text-gray-900 mt-4 leading-tight'; title.textContent = post.title;
  const summary = document.createElement('p'); summary.className = 'text-gray-600 mt-4 leading-7'; summary.textContent = post.summary || '';
  const button = document.createElement('button'); button.type = 'button'; button.className = 'self-start mt-7 rounded-full bg-zinc-900 text-white px-6 py-3 text-sm font-bold hover:bg-blue-700 transition'; button.textContent = '추천 콘텐츠 읽기'; button.addEventListener('click', () => showPost(post.id));
  body.append(meta, title, summary, button); article.appendChild(body); container.appendChild(article);
}

function render() {
  const list = document.getElementById('blog-list'); if (!list) return;
  const filtered = activeCategory === '전체' ? posts : posts.filter((post) => post.category === activeCategory);
  list.replaceChildren(...filtered.map(createCard));
  list.classList.toggle('hidden', filtered.length === 0);
  document.getElementById('blog-empty')?.classList.toggle('hidden', filtered.length !== 0);
  const count = document.getElementById('blog-result-count'); if (count) count.textContent = `${filtered.length}개의 글`;
  const title = document.getElementById('blog-list-title'); if (title) title.textContent = activeCategory === '전체' ? '최신 콘텐츠' : `${activeCategory} 콘텐츠`;
  renderFeatured(filtered);
  document.querySelectorAll('[data-blog-category]').forEach((button) => {
    const selected = button.dataset.blogCategory === activeCategory;
    button.classList.toggle('bg-zinc-900', selected); button.classList.toggle('text-white', selected);
    button.classList.toggle('bg-white', !selected); button.classList.toggle('text-gray-700', !selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}

function showList() {
  document.getElementById('blog-detail')?.classList.add('hidden');
  document.getElementById('blog-category-filters')?.closest('nav')?.classList.remove('hidden');
  document.getElementById('blog-latest-header')?.classList.remove('hidden');
  render();
}

function showPost(id) {
  const post = posts.find((item) => item.id === id); if (!post) return;
  document.getElementById('blog-category-filters')?.closest('nav')?.classList.add('hidden');
  document.getElementById('blog-featured-section')?.classList.add('hidden');
  document.getElementById('blog-latest-header')?.classList.add('hidden');
  document.getElementById('blog-list')?.classList.add('hidden');
  document.getElementById('blog-empty')?.classList.add('hidden');
  document.getElementById('blog-detail')?.classList.remove('hidden');
  const image = document.getElementById('blog-detail-image');
  if (image) image.classList.add('hidden');
  document.getElementById('blog-detail-meta').textContent = postMeta(post);
  document.getElementById('blog-detail-title').textContent = post.title || '제목 없음';
  const content = document.getElementById('blog-detail-content');
  if (content) {
    content.replaceChildren();
    const facts = [
      post.difficulty ? ['난이도', post.difficulty] : null,
      post.duration ? ['소요 시간', post.duration] : null,
      post.contentId ? ['콘텐츠 ID', post.contentId] : null,
    ].filter(Boolean);
    if (facts.length) {
      const factGrid = document.createElement('div');
      factGrid.className = 'grid grid-cols-1 sm:grid-cols-3 gap-3 mb-9';
      facts.forEach(([label, value]) => {
        const item = document.createElement('div');
        item.className = 'rounded-xl bg-slate-50 border border-slate-200 px-4 py-3';
        const name = document.createElement('p'); name.className = 'text-xs font-bold text-slate-500'; name.textContent = label;
        const text = document.createElement('p'); text.className = 'font-bold text-slate-900 mt-1'; text.textContent = value;
        item.append(name, text); factGrid.appendChild(item);
      });
      content.appendChild(factGrid);
    }

    const appendGuide = (title, items, tone = 'blue') => {
      if (!Array.isArray(items) || !items.length) return;
      const section = document.createElement('section');
      section.className = `rounded-2xl border p-6 mb-7 ${tone === 'amber' ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'}`;
      const heading = document.createElement('h3'); heading.className = 'text-xl font-black text-slate-900'; heading.textContent = title;
      const list = document.createElement('ol'); list.className = 'mt-4 space-y-3';
      items.forEach((value, index) => {
        const row = document.createElement('li'); row.className = 'flex gap-3 leading-7 text-slate-700';
        const badge = document.createElement('span'); badge.className = 'flex-none w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center'; badge.textContent = String(index + 1);
        const text = document.createElement('span'); text.textContent = value;
        row.append(badge, text); list.appendChild(row);
      });
      section.append(heading, list); content.appendChild(section);
    };

    appendGuide('단계별 동작', post.movementSteps);
    appendGuide('핵심 포인트', post.keyPoints);
    appendGuide('주의사항', post.cautions, 'amber');
    const images = [...new Set([...(Array.isArray(post.imageUrls) ? post.imageUrls : []), post.imageUrl].filter(Boolean))];
    const blocks = String(post.content || '').split(/\n\s*\n/).filter(Boolean);
    let imageIndex = 0;
    blocks.forEach((block, index) => {
      if (block.startsWith('## ')) {
        const heading = document.createElement('h3'); heading.textContent = block.slice(3); content.appendChild(heading);
      } else {
        const paragraph = document.createElement('p'); paragraph.textContent = block; content.appendChild(paragraph);
      }
      if (images[imageIndex] && (index === 1 || index === 4 || (index === blocks.length - 1 && imageIndex < images.length))) {
        const figure = document.createElement('figure'); figure.className = 'blog-story-figure';
        const detailImage = document.createElement('img'); detailImage.src = resolveBlogImageUrl(images[imageIndex]); detailImage.alt = `${post.title} 동작 예시 ${imageIndex + 1}`; detailImage.loading = 'lazy';
        const caption = document.createElement('figcaption'); caption.textContent = `${post.category} 핵심 동작 ${imageIndex + 1}`;
        figure.append(detailImage, caption); content.appendChild(figure); imageIndex++;
      }
    });
    while (images[imageIndex]) {
      const figure = document.createElement('figure'); figure.className = 'blog-story-figure';
      const detailImage = document.createElement('img'); detailImage.src = resolveBlogImageUrl(images[imageIndex]); detailImage.alt = `${post.title} 동작 예시 ${imageIndex + 1}`; detailImage.loading = 'lazy';
      figure.appendChild(detailImage); content.appendChild(figure); imageIndex++;
    }
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function load(force = false) {
  if (loaded && !force) { showList(); return; }
  const loading = document.getElementById('blog-loading'); loading?.classList.remove('hidden');
  try {
    const snapshot = await Promise.race([
      getDocs(query(collection(window.firebaseDB, 'blogPosts'), where('published', '==', true))),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), 2500)),
    ]);
    const remotePosts = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    const remoteIds = new Set(remotePosts.map((post) => post.id));
    const sampleStories = SAMPLE_POSTS.filter((post) => !remoteIds.has(post.id));
    posts = [...remotePosts, ...sampleStories];
  } catch (error) {
    console.warn('[Blog] 기본 콘텐츠를 표시합니다:', error.message); posts = SAMPLE_POSTS;
  }
  posts.sort((a, b) => dateValue(b.publishedAt || b.updatedAt) - dateValue(a.publishedAt || a.updatedAt));
  loaded = true; loading?.classList.add('hidden'); render();
}

document.querySelectorAll('[data-blog-category]').forEach((button) => button.addEventListener('click', () => { activeCategory = button.dataset.blogCategory || '전체'; render(); }));
document.getElementById('blog-back-button')?.addEventListener('click', showList);
window.StepMasterBlog = { load, showPost, filter: (category) => { activeCategory = category; render(); } };
if (document.getElementById('blog-page')?.classList.contains('active')) load();
