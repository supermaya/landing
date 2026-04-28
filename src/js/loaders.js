
        // 카드 데이터 동적 로드
        async function loadContentCards() {
            // 기본 카드 데이터 (JSON 파일에서 로드)
            let defaultCards;
            try {
                defaultCards = await fetch('./src/data/contentCards.json').then(r => r.json());
            } catch (e) {
                console.warn('contentCards.json 로드 실패, 하드코딩 기본값 사용:', e);
                defaultCards = { core: [], additional: [] };
            }

            let cards = defaultCards;

            // Firestore에서 카드 데이터 로드 시도 (캐시 우회)
            if (window.firebaseDB) {
                try {
                    const docRef = doc(window.firebaseDB, 'settings', 'contentCards');
                    // 서버에서 직접 가져오기 (캐시 무시)
                    const docSnap = await getDoc(docRef, { source: 'server' });

                    if (docSnap.exists()) {
                        const firestoreCards = docSnap.data().cards || [];
                        console.log('Firestore에서 카드 데이터 로드 성공:', firestoreCards.length + '개');

                        // Firestore 데이터를 core/additional로 분리
                        if (firestoreCards.length > 0) {
                            cards.core = firestoreCards.slice(0, 3).map((card, index) => ({
                                ...card,
                                onclick: defaultCards.core[index]?.onclick || '#'
                            }));
                            cards.additional = firestoreCards.slice(3).map((card, index) => ({
                                ...card,
                                onclick: defaultCards.additional[index]?.onclick || '#'
                            }));

                            // Firestore 데이터가 있으면 강제로 업데이트
                            renderCards('core-content-cards', cards.core, true);
                            renderCards('additional-content-cards', cards.additional, true);
                            return; // 렌더링 완료 후 함수 종료
                        }
                    }
                } catch (error) {
                    console.warn('Firestore에서 카드 로드 실패, 기본 데이터 사용:', error);
                    console.warn('에러 상세:', error.code, error.message);
                }
            }

            // 기본 카드 렌더링 (Firestore 데이터가 없을 때만)
            renderCards('core-content-cards', cards.core);
            renderCards('additional-content-cards', cards.additional);
        }

        /**
         * Enhanced renderCards function with:
         * - 16:9 aspect ratio cards
         * - Improved accessibility (WCAG AA compliant)
         * - Better semantic HTML structure
         * - Descriptive alt text for images
         */
        function renderCards(containerId, cardsData, forceUpdate = false) {
            const container = document.getElementById(containerId);
            if (!container) return;

            // forceUpdate가 true이거나 컨테이너가 비어있으면 렌더링
            if (forceUpdate) {
                // 기존 내용을 모두 지우고 새로 렌더링
                container.innerHTML = '';
                console.log('Firestore 데이터로 카드를 업데이트합니다:', containerId);
            } else if (container.children.length > 0) {
                // 컨테이너가 비어있지 않으면 (이미 HTML에 카드가 있으면) 렌더링하지 않음
                console.log('카드가 이미 렌더링되어 있으므로 스킵합니다:', containerId);
                return;
            }

            // Generate descriptive alt text based on card category
            const getAltText = (cardTitle, cardId) => {
                const altTextMap = {
                    'taekwondo': '태권도 수련생들이 도복을 입고 품새를 수련하는 모습',
                    'yoga': '요가 수련자가 매트 위에서 균형잡힌 자세를 취하는 모습',
                    'taichi': '태극권 수련자가 전통 복장을 입고 유려한 동작을 하는 모습',
                    'dance': '댄스 강사들이 스튜디오에서 안무를 연습하는 활기찬 모습',
                    'fitness': '헬스장에서 전문 트레이너가 운동 자세를 시범 보이는 모습',
                    'other': '다양한 신체 활동과 동작을 연습하는 수련자들의 모습'
                };
                return altTextMap[cardId] || `${cardTitle} 프로그램 대표 이미지`;
            };

            cardsData.forEach(card => {
                const bgColor = card.backgroundColor || 'var(--color-primary-blue)';
                const altText = getAltText(card.title, card.id);

                // Enhanced card HTML with better structure and accessibility
                const cardHTML = `
                    <article class="block w-full card-style" role="article" aria-label="${card.title} 프로그램 카드">
                        <!-- 16:9 Image Container -->
                        <div class="card-image-container" style="background: ${bgColor};">
                            <img src="${card.imageUrl}"
                                 alt="${altText}"
                                 class="card-image"
                                 loading="lazy"
                                 decoding="async">
                        </div>

                        <!-- Card Content -->
                        <div class="card-content">
                            <h3 class="card-title">${card.title}</h3>
                            <div class="card-description">
                                ${card.description.map(desc => `<p class="mb-1">${desc}</p>`).join('')}
                            </div>
                            <div class="card-cta">
                                <a href="#"
                                   onclick="showPage('${card.onclick}'); return false;"
                                   class="btn-primary inline-block"
                                   role="button"
                                   aria-label="${card.title} 프로그램 시작하기">${card.buttonText}</a>
                            </div>
                        </div>
                    </article>
                `;
                container.insertAdjacentHTML('beforeend', cardHTML);
            });

            // Initialize Intersection Observer for scroll animations
            initCardAnimations();
        }

        /**
         * Intersection Observer for fade-in animations
         * Cards appear with smooth animation when scrolled into view
         */
        function initCardAnimations() {
            // Check if Intersection Observer is supported
            if ('IntersectionObserver' in window) {
                const observerOptions = {
                    root: null,
                    rootMargin: '0px',
                    threshold: 0.1 // Trigger when 10% of card is visible
                };

                const observer = new IntersectionObserver((entries) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            // Add visible class to trigger animation
                            entry.target.classList.add('card-visible');
                            // Stop observing after animation triggers
                            observer.unobserve(entry.target);
                        }
                    });
                }, observerOptions);

                // Observe all cards
                document.querySelectorAll('.card-style').forEach(card => {
                    observer.observe(card);
                });
            } else {
                // Fallback: Show all cards immediately if IntersectionObserver not supported
                document.querySelectorAll('.card-style').forEach(card => {
                    card.classList.add('card-visible');
                });
            }
        }

        // 영상 데이터 로드 및 렌더링
        async function loadVideoContent() {
            const defaultVideo = {
                url: 'https://player.vimeo.com/video/1100267791?autoplay=0',
                title: 'StepMaster 하이라이트',
                description: '실시간 자세 점수, 코치 모드, 단계별 루틴. 1분만 투자하세요.'
            };

            let videoData = { ...defaultVideo };

            // Firestore에서 영상 데이터 로드
            if (window.firebaseDB) {
                try {
                    const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
                    const docRef = doc(window.firebaseDB, 'settings', 'videoSettings');
                    const docSnap = await getDoc(docRef, { source: 'server' });

                    if (docSnap.exists()) {
                        videoData = { ...defaultVideo, ...docSnap.data() };
                        console.log('Firestore에서 영상 데이터 로드 성공:', videoData);
                    }
                } catch (error) {
                    console.warn('Firestore에서 영상 로드 실패, 기본 데이터 사용:', error);
                }
            }

            // 영상 섹션 업데이트
            const videoSection = document.getElementById('reel-video-2');
            if (videoSection) {
                const titleElement = videoSection.querySelector('h2');
                const descElement = videoSection.querySelector('p');
                const iframeElement = videoSection.querySelector('iframe');

                if (titleElement) titleElement.textContent = videoData.title;
                if (descElement) descElement.textContent = videoData.description;
                if (iframeElement) {
                    iframeElement.src = videoData.url;
                    iframeElement.title = videoData.title;
                }
            }
        }

        // 히어로 슬라이드 로드 및 렌더링
        async function loadHeroSlides() {
            const defaultSlide = {
                title: '몸을 훈련하고, 동작을 마스터하라.',
                subtitle: '모션캡처 데이터로 검증된 커리큘럼과 AI 피드백. 태권도·요가·태극권·댄스까지 한 곳에서.',
                description: '500MP 모캡 스튜디오 · 실시간 VR · 전문가 커리큘럼',
                imageUrl: '',
                buttons: [
                    { text: '할인코드받기', link: '#cta-section', class: 'btn-primary' },
                    { text: '1분 데모 보기', link: '#reel-video-2', class: 'btn-secondary' },
                    { text: '콘텐츠 구경하기 →', link: '#content-modules', class: 'btn-text-link' }
                ]
            };

            let slides = [defaultSlide];

            // Firestore에서 히어로 슬라이드 로드
            if (window.firebaseDB) {
                try {
                    const { collection, getDocs, query, orderBy: firestoreOrderBy, where } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
                    const slidesRef = collection(window.firebaseDB, 'heroSlides');
                    const q = query(slidesRef, where('active', '==', true), firestoreOrderBy('order', 'asc'));
                    const querySnapshot = await getDocs(q);

                    if (!querySnapshot.empty) {
                        slides = [];
                        querySnapshot.forEach((doc) => {
                            const slide = doc.data();
                            slides.push({
                                title: slide.title || defaultSlide.title,
                                subtitle: slide.subtitle || defaultSlide.subtitle,
                                description: slide.description || defaultSlide.description,
                                imageUrl: slide.imageUrl || '',
                                buttons: defaultSlide.buttons
                            });
                        });
                        console.log('Firestore에서 히어로 슬라이드 로드 성공:', slides.length + '개');
                    }
                } catch (error) {
                    console.warn('Firestore에서 히어로 슬라이드 로드 실패, 기본 데이터 사용:', error);
                }
            }

            // 히어로 섹션 렌더링
            renderHeroSlides(slides);
        }

        // 히어로 슬라이드 렌더링 함수
        function renderHeroSlides(slides) {
            const heroSection = document.querySelector('.hero-bg');
            if (!heroSection) return;

            // 현재 슬라이드 인덱스
            let currentSlideIndex = 0;

            // 히어로 섹션 전체 HTML 재생성
            function updateHeroSection(slideIndex) {
                const slide = slides[slideIndex];

                // 배경 이미지가 있으면 배경으로 사용, 없으면 기본 그라디언트
                const backgroundStyle = slide.imageUrl
                    ? `background: linear-gradient(rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.5)), url('${slide.imageUrl}') center/cover no-repeat;`
                    : `background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);`;

                heroSection.innerHTML = `
                    <div class="container mx-auto px-6 relative z-10" style="padding-top: 4rem; padding-bottom: 6rem; min-height: 40vh;">
                        <!-- 상단 콘텐츠 -->
                        <div class="max-w-4xl">
                            <h1 class="text-4xl md:text-6xl font-extrabold leading-tight text-white">
                                ${slide.title}
                            </h1>
                            <p class="mt-4 text-lg md:text-xl text-white/90 max-w-2xl">
                                ${slide.subtitle}
                            </p>
                            <div class="mt-6 text-sm text-white/80">
                                ${slide.description}
                            </div>
                        </div>

                        <!-- 좌측 하단 버튼 (무료 체험, 1분 데모) -->
                        <div class="absolute bottom-8 left-6 flex flex-wrap gap-3 z-20">
                            <a href="${slide.buttons[0].link}" class="${slide.buttons[0].class}" aria-label="${slide.buttons[0].text}">${slide.buttons[0].text}</a>
                            <a href="${slide.buttons[1].link}" class="${slide.buttons[1].class}" aria-label="${slide.buttons[1].text}">${slide.buttons[1].text}</a>
                        </div>

                        <!-- 중앙 하단 슬라이드 컨트롤러 -->
                        ${slides.length > 1 ? `
                            <div class="absolute bottom-8 left-1/2 transform -translate-x-1/2 flex gap-3 items-center z-20">
                                <button class="prev-slide bg-white/20 hover:bg-white/30 text-white px-4 py-2 rounded-lg transition-colors" aria-label="이전 슬라이드">
                                    ←
                                </button>
                                <div class="flex gap-2">
                                    ${slides.map((_, idx) => `
                                        <button class="slide-dot w-3 h-3 rounded-full transition-colors ${idx === slideIndex ? 'bg-white' : 'bg-white/40'}"
                                                data-slide="${idx}"
                                                aria-label="슬라이드 ${idx + 1}"></button>
                                    `).join('')}
                                </div>
                                <button class="next-slide bg-white/20 hover:bg-white/30 text-white px-4 py-2 rounded-lg transition-colors" aria-label="다음 슬라이드">
                                    →
                                </button>
                            </div>
                        ` : ''}
                    </div>
                `;

                // 배경 스타일 적용
                heroSection.style.cssText = `${backgroundStyle} position: relative; min-height: 40vh; display: flex; align-items: center;`;

                // 슬라이더 네비게이션 이벤트 리스너 추가 (여러 슬라이드가 있을 경우)
                if (slides.length > 1) {
                    const prevBtn = heroSection.querySelector('.prev-slide');
                    const nextBtn = heroSection.querySelector('.next-slide');
                    const dots = heroSection.querySelectorAll('.slide-dot');

                    if (prevBtn) {
                        prevBtn.addEventListener('click', () => {
                            currentSlideIndex = (currentSlideIndex - 1 + slides.length) % slides.length;
                            updateHeroSection(currentSlideIndex);
                        });
                    }

                    if (nextBtn) {
                        nextBtn.addEventListener('click', () => {
                            currentSlideIndex = (currentSlideIndex + 1) % slides.length;
                            updateHeroSection(currentSlideIndex);
                        });
                    }

                    dots.forEach((dot, idx) => {
                        dot.addEventListener('click', () => {
                            currentSlideIndex = idx;
                            updateHeroSection(currentSlideIndex);
                        });
                    });
                }
            }

            // 초기 렌더링
            updateHeroSection(currentSlideIndex);

            // 자동 슬라이드 (선택사항, 여러 슬라이드가 있을 경우)
            if (slides.length > 1) {
                setInterval(() => {
                    currentSlideIndex = (currentSlideIndex + 1) % slides.length;
                    updateHeroSection(currentSlideIndex);
                }, 5000); // 5초마다 자동 전환
            }
        }

        // 스타일 선택 카드 로드 및 렌더링
        async function loadStyleCards() {
            // 기본 스타일 카드 데이터 (JSON 파일에서 로드)
            let defaultStyleCards;
            try {
                defaultStyleCards = await fetch('./src/data/styleCards.json').then(r => r.json());
            } catch (e) {
                console.warn('styleCards.json 로드 실패, 빈 기본값 사용:', e);
                defaultStyleCards = {};
            }

            let styleCards = JSON.parse(JSON.stringify(defaultStyleCards));

            // Firestore에서 스타일 카드 데이터 로드
            if (window.firebaseDB) {
                try {
                    const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
                    const docRef = doc(window.firebaseDB, 'settings', 'styleCards');
                    const docSnap = await getDoc(docRef, { source: 'server' });

                    if (docSnap.exists()) {
                        styleCards = docSnap.data().cards || defaultStyleCards;
                        console.log('Firestore에서 스타일 카드 데이터 로드 성공');
                    }
                } catch (error) {
                    console.warn('Firestore에서 스타일 카드 로드 실패, 기본 데이터 사용:', error);
                }
            }

            // 모든 스타일 카드 이미지 업데이트
            updateStyleCardImages(styleCards);
        }

        function updateStyleCardImages(styleCards) {
            // 태권도 스타일
            const taekwondoSection = document.getElementById('taekwondo-style-selection-page');
            if (taekwondoSection && styleCards.taekwondo) {
                const imgs = taekwondoSection.querySelectorAll('.module-teaser img');
                styleCards.taekwondo.forEach((card, i) => {
                    if (imgs[i]) imgs[i].src = card.imageUrl;
                });
            }

            // WT 품새
            const wtSection = document.getElementById('wt-poomsae-type-selection-page');
            if (wtSection && styleCards.wtPoomsae) {
                const imgs = wtSection.querySelectorAll('.module-teaser img');
                styleCards.wtPoomsae.forEach((card, i) => {
                    if (imgs[i]) imgs[i].src = card.imageUrl;
                });
            }

            // ITF 패턴
            const itfSection = document.getElementById('itf-pattern-selection-page');
            if (itfSection && styleCards.itfPattern) {
                const imgs = itfSection.querySelectorAll('.module-teaser img');
                styleCards.itfPattern.forEach((card, i) => {
                    if (imgs[i]) imgs[i].src = card.imageUrl;
                });
            }

            // 요가
            const yogaSection = document.getElementById('yoga-style-selection-page');
            if (yogaSection && styleCards.yoga) {
                const imgs = yogaSection.querySelectorAll('.module-teaser img');
                styleCards.yoga.forEach((card, i) => {
                    if (imgs[i]) imgs[i].src = card.imageUrl;
                });
            }

            // 댄스
            const danceSection = document.getElementById('dance-style-selection-page');
            if (danceSection && styleCards.dance) {
                const imgs = danceSection.querySelectorAll('.module-teaser img');
                styleCards.dance.forEach((card, i) => {
                    if (imgs[i]) imgs[i].src = card.imageUrl;
                });
            }

            // 헬스
            const healthSection = document.getElementById('health-content-page');
            if (healthSection && styleCards.health) {
                const imgs = healthSection.querySelectorAll('.module-teaser img');
                styleCards.health.forEach((card, i) => {
                    if (imgs[i]) imgs[i].src = card.imageUrl;
                });
            }
        }

        // 페이지별 콘텐츠 카드 데이터 로드
        async function loadPageCards() {
            console.log('페이지별 콘텐츠 카드 로드 시작...');

            // Firestore에서 페이지별 콘텐츠 카드 데이터 로드
            if (!window.firebaseDB) {
                console.warn('Firestore가 초기화되지 않음');
                return;
            }

            try {
                const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
                const docRef = doc(window.firebaseDB, 'settings', 'pageCards');
                const docSnap = await getDoc(docRef, { source: 'server' });

                if (!docSnap.exists()) {
                    console.log('페이지 카드 데이터가 없음, 기본 하드코딩 사용');
                    return;
                }

                const pageCards = docSnap.data().cards;
                console.log('Firestore에서 페이지 카드 데이터 로드 성공:', pageCards);

                // 각 페이지별로 카드 업데이트
                updatePageCardContent('burn-build-yoga-content-page', pageCards['burn-build-yoga']);
                updatePageCardContent('hatha-yoga-content-page', pageCards['hatha-yoga']);
                updatePageCardContent('calm-restore-yoga-content-page', pageCards['calm-restore-yoga']);
                updatePageCardContent('taichi-content-page', pageCards['taichi']);
                updatePageCardContent('street-dance-content-page', pageCards['street-dance']);
                updatePageCardContent('social-dance-content-page', pageCards['social-dance']);
                updatePageCardContent('traditional-dance-content-page', pageCards['traditional-dance']);
                updatePageCardContent('health-content-page', pageCards['health']);
                updatePageCardContent('other-movements-content-page', pageCards['other-movements']);
                updatePageCardContent('black-belt-poomsae-content-page', pageCards['black-belt-poomsae']);
                updatePageCardContent('itf-color-belt-content-page', pageCards['itf-color-belt']);
                updatePageCardContent('itf-black-belt-content-page', pageCards['itf-black-belt']);

                console.log('✅ 페이지별 콘텐츠 카드 업데이트 완료');
            } catch (error) {
                console.error('페이지 카드 로드 실패:', error);
            }
        }

        // 특정 페이지의 카드 내용 업데이트
        function updatePageCardContent(pageId, cards) {
            if (!cards || cards.length === 0) {
                console.log(`${pageId}: 카드 데이터 없음`);
                return;
            }

            const pageSection = document.getElementById(pageId);
            if (!pageSection) {
                console.log(`${pageId}: 섹션을 찾을 수 없음`);
                return;
            }

            // 페이지 내의 모든 카드 article 요소 찾기
            const articles = pageSection.querySelectorAll('article.card-style');
            console.log(`${pageId}: ${articles.length}개 카드 발견, ${cards.length}개 데이터로 업데이트`);

            articles.forEach((article, index) => {
                if (index >= cards.length) return;

                const card = cards[index];

                // 이미지 업데이트
                const imageContainer = article.querySelector('.card-image-container');
                if (imageContainer && card.imageUrl) {
                    const videoPlaceholder = imageContainer.querySelector('.video-placeholder');
                    if (videoPlaceholder) {
                        videoPlaceholder.style.backgroundImage = `url('${card.imageUrl}')`;
                    }
                }

                // 제목 업데이트
                const title = article.querySelector('.card-title');
                if (title && card.title) {
                    title.textContent = card.title;
                }

                // 설명 업데이트
                const description = article.querySelector('.card-description p');
                if (description && card.description) {
                    description.textContent = card.description;
                }
            });
        }

        // WhyFeatures(StepMaster 동작레슨 특징) 데이터 로드 및 렌더링
        async function loadWhyFeatures() {
            console.log('=== loadWhyFeatures 함수 시작 ===');

            const comparisonList = document.querySelector('#comparison ul');
            console.log('Comparison list element:', comparisonList);

            if (!comparisonList) {
                console.warn('Comparison list element not found');
                return;
            }

            try {
                console.log('Firestore DB:', window.firebaseDB);
                console.log('getWhyFeatures 함수:', typeof window._getWhyFeatures);

                // Firestore에서 활성화된 기능 목록 가져오기
                console.log('Firestore에서 데이터 조회 시작...');
                const features = await window._getWhyFeatures(window.firebaseDB);
                console.log('조회된 features:', features);

                if (features && features.length > 0) {
                    console.log(`${features.length}개의 활성화된 기능 발견, 카드 렌더링 시작`);

                    // 기존 정적 카드 제거
                    comparisonList.innerHTML = '';

                    // 동적으로 카드 생성
                    features.forEach((feature, index) => {
                        console.log(`카드 ${index + 1} 생성:`, feature);

                        const li = document.createElement('li');
                        li.className = 'comparison-item why-card visible';
                        li.style.cssText = 'width: calc(33.33% - 16px); min-width: 320px;';
                        li.style.transitionDelay = `${(index + 1) * 0.1}s`;

                        li.innerHTML = `
                            <div class="card-inner-vertical">
                                <div class="image-container">
                                    <img src="${feature.iconUrl}"
                                         alt="${feature.title}"
                                         class="feature-image"
                                         onerror="this.src='https://via.placeholder.com/1024x512/4A90E2/FFFFFF?text=${encodeURIComponent(feature.title)}'">
                                </div>
                                <div class="title-container">
                                    <h3 class="feature-title-only">${feature.title}</h3>
                                </div>
                            </div>
                        `;

                        comparisonList.appendChild(li);
                    });

                    console.log(`✅ Loaded ${features.length} why features from Firestore`);
                } else {
                    console.log('⚠️ No active why features found, keeping default cards');
                }
            } catch (error) {
                console.error('❌ Error loading why features:', error);
                console.error('Error stack:', error.stack);
                console.log('Keeping default cards due to error');
            }

            console.log('=== loadWhyFeatures 함수 종료 ===');
        }

        // ===== Phase 5: siteContent.json 기반 렌더링 =====

        // siteContent.json 로드 및 렌더
        async function loadSiteContent() {
            let content;
            try {
                content = await fetch('./src/data/siteContent.json').then(r => r.json());
            } catch (e) {
                console.warn('siteContent.json 로드 실패, 정적 HTML 유지:', e);
                return;
            }

            renderSalesBundle(content.salesBundle);
            renderTestimonials(content.testimonials);
            // whyFeatures 정적 fallback: loadWhyFeatures()가 Firestore로 덮어쓰지 못한 경우에만 적용
            renderWhyFeaturesStatic(content.whyFeatures);
        }

        // 판매 번들 섹션 렌더링
        function renderSalesBundle(data) {
            if (!data) return;
            const section = document.getElementById('sales-bundle');
            if (!section) return;

            const titleEl = section.querySelector('h2');
            if (titleEl) titleEl.textContent = data.sectionTitle;

            const grid = section.querySelector('.grid');
            if (!grid || !data.items) return;

            grid.innerHTML = data.items.map(item => `
                <article class="rounded-xl shadow-lg p-6 bg-white text-center">
                    <h3 class="text-2xl font-bold">${item.title}</h3>
                    <p class="mt-2 text-black/80">${item.description}</p>
                    <p class="mt-1 text-sm text-black/60">${item.note}</p>
                    <div class="mt-4">
                        <a href="#" onclick="showPage('${item.onclick}'); return false;" class="btn-primary inline-block">${item.buttonText}</a>
                    </div>
                </article>
            `).join('');
        }

        // 후기 섹션 렌더링
        function renderTestimonials(data) {
            if (!data || !data.items) return;
            // 후기 grid: .grid.grid-cols-1.md:grid-cols-3 — comparison section 다음 section
            const comparisonSection = document.getElementById('comparison');
            if (!comparisonSection) return;
            const testimonialSection = comparisonSection.nextElementSibling;
            if (!testimonialSection) return;

            const titleEl = testimonialSection.querySelector('h2');
            if (titleEl) titleEl.textContent = data.sectionTitle;

            const grid = testimonialSection.querySelector('.grid');
            if (!grid) return;

            grid.innerHTML = data.items.map(item => `
                <div class="card-style p-6 text-center">
                    <img src="${item.avatarUrl}" alt="${item.avatarAlt}" class="rounded-full mx-auto mb-4" width="100" height="100">
                    <h3 class="text-xl font-bold text-[var(--color-dark-grey)]">${item.headline}</h3>
                    <p class="text-gray-700 mt-2">${item.body}</p>
                    <p class="text-gray-500 text-sm mt-4">${item.attribution}</p>
                </div>
            `).join('');
        }

        // whyFeatures 정적 fallback 렌더링 (Firestore가 없을 때만 동작)
        function renderWhyFeaturesStatic(data) {
            if (!data || !data.items) return;
            const comparisonList = document.querySelector('#comparison ul');
            if (!comparisonList) return;
            // 이미 Firestore 데이터로 렌더됐으면 스킵
            if (comparisonList.children.length > 0) return;

            comparisonList.innerHTML = data.items.map((item, index) => `
                <li class="comparison-item why-card visible" style="width: calc(33.33% - 16px); min-width: 320px; transition-delay: ${(index + 1) * 0.1}s;">
                    <div class="card-inner-vertical">
                        <div class="image-container">
                            <img src="${item.iconUrl}" alt="${item.title}" class="feature-image"
                                 onerror="this.src='https://via.placeholder.com/1024x512/4A90E2/FFFFFF?text=${encodeURIComponent(item.fallbackText)}'">
                        </div>
                        <div class="title-container">
                            <h3 class="feature-title-only">${item.title}</h3>
                        </div>
                    </div>
                </li>
            `).join('');
        }

        // 페이지 로드 시 카드 데이터 및 영상 데이터 로드
        window.addEventListener('DOMContentLoaded', () => {
            console.log('🚀 DOMContentLoaded 이벤트 발생');
            console.log('loadWhyFeatures 함수 정의 확인:', typeof loadWhyFeatures);

            loadHeroSlides();
            loadContentCards();
            loadVideoContent();
            loadStyleCards();
            loadPageCards();
            loadSiteContent();

            console.log('🎯 loadWhyFeatures 호출 시작');
            try {
                loadWhyFeatures();
            } catch (error) {
                console.error('❌ loadWhyFeatures 호출 중 에러:', error);
            }
        });

