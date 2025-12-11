// components/testimonials-slider.js
// Testimonials 슬라이더 컴포넌트

import { getTestimonials } from '../lib/testimonials.js';

/**
 * Testimonials 슬라이더 클래스
 */
export class TestimonialsSlider {
  constructor(containerId) {
    this.containerId = containerId;
    this.container = document.getElementById(containerId);
    this.cards = [];
    this.visiblePageCount = 3;
    this.currentPage = 0;
    this.cardsPerPage = 6; // 3열 × 2행
  }

  /**
   * 초기화 및 렌더링
   */
  async init() {
    if (!this.container) {
      console.error(`Container with id "${this.containerId}" not found`);
      return;
    }

    // Firebase 초기화 대기
    await this.waitForFirebase();

    // 데이터 로드
    await this.loadData();

    // 렌더링
    this.render();
  }

  /**
   * Firebase 초기화 대기
   */
  async waitForFirebase() {
    let attempts = 0;
    const maxAttempts = 50;

    while (!window.firebaseDB && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 100));
      attempts++;
    }
  }

  /**
   * 데이터 로드
   */
  async loadData() {
    try {
      const data = await getTestimonials(window.firebaseDB);
      this.cards = data.cards;
      this.visiblePageCount = data.visiblePageCount;
    } catch (error) {
      console.error('Error loading testimonials:', error);
    }
  }

  /**
   * 전체 페이지 수 계산
   */
  get totalPages() {
    return Math.ceil(this.cards.length / this.cardsPerPage);
  }

  /**
   * 실제 표시할 페이지 수 (visiblePageCount로 제한)
   */
  get visiblePages() {
    return Math.min(this.totalPages, this.visiblePageCount);
  }

  /**
   * 현재 페이지의 카드들
   */
  get currentCards() {
    const start = this.currentPage * this.cardsPerPage;
    const end = start + this.cardsPerPage;
    return this.cards.slice(start, end);
  }

  /**
   * 카드 HTML 생성
   */
  createCardHTML(card) {
    return `
      <div class="testimonial-card">
        <img
          src="${card.iconUrl}"
          alt="${card.userName}"
          class="testimonial-avatar"
          onerror="this.src='https://placehold.co/100x100/A9D4FF/333333?text=User'"
        />
        <h3 class="testimonial-title">${card.title}</h3>
        <p class="testimonial-body">${card.body}</p>
        <p class="testimonial-author">- ${card.userName} (${card.userRole})</p>
      </div>
    `;
  }

  /**
   * 페이지네이션 인디케이터 HTML 생성
   */
  createPaginationHTML() {
    const dots = [];
    for (let i = 0; i < this.visiblePages; i++) {
      const active = i === this.currentPage ? 'active' : '';
      dots.push(`
        <button
          class="pagination-dot ${active}"
          data-page="${i}"
          aria-label="페이지 ${i + 1}로 이동"
        ></button>
      `);
    }

    return `
      <div class="testimonials-pagination">
        <button
          class="pagination-btn prev-btn"
          ${this.currentPage === 0 ? 'disabled' : ''}
          aria-label="이전 페이지"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </button>

        <div class="pagination-dots">
          ${dots.join('')}
        </div>

        <button
          class="pagination-btn next-btn"
          ${this.currentPage >= this.visiblePages - 1 ? 'disabled' : ''}
          aria-label="다음 페이지"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>
    `;
  }

  /**
   * 메인 렌더링
   */
  render() {
    if (!this.container) return;

    // 현재 페이지 카드들 렌더링
    const cardsHTML = this.currentCards.map(card => this.createCardHTML(card)).join('');

    // 페이지네이션 HTML
    const paginationHTML = this.visiblePages > 1 ? this.createPaginationHTML() : '';

    // 전체 HTML 구성
    this.container.innerHTML = `
      <div class="testimonials-grid">
        ${cardsHTML}
      </div>
      ${paginationHTML}
    `;

    // 이벤트 리스너 등록
    this.attachEventListeners();
  }

  /**
   * 이벤트 리스너 등록
   */
  attachEventListeners() {
    // 이전 버튼
    const prevBtn = this.container.querySelector('.prev-btn');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => this.goToPreviousPage());
    }

    // 다음 버튼
    const nextBtn = this.container.querySelector('.next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => this.goToNextPage());
    }

    // 도트 버튼들
    const dots = this.container.querySelectorAll('.pagination-dot');
    dots.forEach(dot => {
      dot.addEventListener('click', (e) => {
        const page = parseInt(e.target.dataset.page);
        this.goToPage(page);
      });
    });
  }

  /**
   * 이전 페이지로 이동
   */
  goToPreviousPage() {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.render();
      this.scrollToTop();
    }
  }

  /**
   * 다음 페이지로 이동
   */
  goToNextPage() {
    if (this.currentPage < this.visiblePages - 1) {
      this.currentPage++;
      this.render();
      this.scrollToTop();
    }
  }

  /**
   * 특정 페이지로 이동
   */
  goToPage(page) {
    if (page >= 0 && page < this.visiblePages) {
      this.currentPage = page;
      this.render();
      this.scrollToTop();
    }
  }

  /**
   * 섹션 상단으로 스크롤
   */
  scrollToTop() {
    this.container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

/**
 * 페이지 로드 시 자동 초기화
 */
export async function initTestimonialsSlider(containerId = 'testimonials-slider-container') {
  const slider = new TestimonialsSlider(containerId);
  await slider.init();
  return slider;
}

// 전역으로 export
window.TestimonialsSlider = TestimonialsSlider;
window.initTestimonialsSlider = initTestimonialsSlider;
