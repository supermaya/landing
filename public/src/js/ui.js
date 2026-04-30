        // 모바일 메뉴 토글
        window.toggleMobileMenu = function() {
            const mobileMenu = document.getElementById('mobile-menu');
            mobileMenu.classList.toggle('hidden');
        };

        // 모바일 서브메뉴 토글
        window.toggleMobileSubmenu = function(submenuId) {
            const submenu = document.getElementById(submenuId);
            submenu.classList.toggle('hidden');
        };

        // 페이지 스크롤 시 네비게이션 그림자 효과
        window.addEventListener('scroll', function() {
            const nav = document.getElementById('main-nav');
            if (window.scrollY > 10) {
                nav.classList.add('shadow-lg');
            } else {
                nav.classList.remove('shadow-lg');
            }
        });

        // 현재 페이지에 따라 네비게이션 활성화 표시 (선택사항)
        window.highlightCurrentNav = function(pageId) {
            // 모든 nav-link의 활성화 상태 제거
            document.querySelectorAll('.nav-link').forEach(link => {
                link.classList.remove('text-primary-blue', 'font-semibold');
                link.classList.add('text-gray-700');
            });

            // 현재 페이지에 해당하는 링크 활성화
            const pageMap = {
                'landing-page': '홈',
                'taekwondo-style-selection-page': '태권도',
                'wt-poomsae-type-selection-page': '태권도',
                'itf-pattern-selection-page': '태권도',
                'yoga-style-selection-page': '요가',
                'burn-build-yoga-content-page': '요가',
                'hatha-yoga-content-page': '요가',
                'calm-restore-yoga-content-page': '요가',
                'taichi-content-page': '태극권',
                'dance-style-selection-page': '댄스',
                'health-content-page': '헬스'
            };

            const category = pageMap[pageId];
            if (category) {
                const links = document.querySelectorAll('.nav-link');
                links.forEach(link => {
                    if (link.textContent.trim().includes(category)) {
                        link.classList.add('text-primary-blue', 'font-semibold');
                        link.classList.remove('text-gray-700');
                    }
                });
            }
        };
        document.addEventListener('DOMContentLoaded', function() {
            // 애니메이션 클래스 추가
            const style = document.createElement('style');
            style.textContent = `
                .scroll-animate {
                    opacity: 0;
                    transform: translateY(30px);
                    transition: opacity 0.6s ease-out, transform 0.6s ease-out;
                }

                .scroll-animate.animate-in {
                    opacity: 1;
                    transform: translateY(0);
                }

                .scroll-animate-left {
                    opacity: 0;
                    transform: translateX(-30px);
                    transition: opacity 0.6s ease-out, transform 0.6s ease-out;
                }

                .scroll-animate-left.animate-in {
                    opacity: 1;
                    transform: translateX(0);
                }

                .scroll-animate-right {
                    opacity: 0;
                    transform: translateX(30px);
                    transition: opacity 0.6s ease-out, transform 0.6s ease-out;
                }

                .scroll-animate-right.animate-in {
                    opacity: 1;
                    transform: translateX(0);
                }

                .scroll-fade-in {
                    opacity: 0;
                    transition: opacity 0.8s ease-out;
                }

                .scroll-fade-in.animate-in {
                    opacity: 1;
                }

                /* 지연 애니메이션 */
                .delay-100 { transition-delay: 0.1s; }
                .delay-200 { transition-delay: 0.2s; }
                .delay-300 { transition-delay: 0.3s; }
                .delay-400 { transition-delay: 0.4s; }
                .delay-500 { transition-delay: 0.5s; }
            `;
            document.head.appendChild(style);

            // Intersection Observer 설정
            const observerOptions = {
                threshold: 0.1,
                rootMargin: '0px 0px -50px 0px'
            };

            const observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('animate-in');
                    }
                });
            }, observerOptions);

            // 애니메이션 적용할 요소들 선택 및 관찰
            function applyScrollAnimations() {
                // 카드 스타일 요소들
                const cards = document.querySelectorAll('.card-style');
                cards.forEach((card, index) => {
                    card.classList.add('scroll-animate');
                    if (index % 3 === 0) card.classList.add('delay-100');
                    else if (index % 3 === 1) card.classList.add('delay-200');
                    else card.classList.add('delay-300');
                    observer.observe(card);
                });

                // 섹션 제목들
                const headings = document.querySelectorAll('section h2, section h3');
                headings.forEach(heading => {
                    heading.classList.add('scroll-fade-in');
                    observer.observe(heading);
                });

                // 컨테이너들
                const containers = document.querySelectorAll('.container');
                containers.forEach((container, index) => {
                    if (!container.querySelector('.card-style')) {
                        container.classList.add('scroll-animate');
                        observer.observe(container);
                    }
                });

                // 버튼들
                const buttons = document.querySelectorAll('.btn-primary, .btn-secondary');
                buttons.forEach(button => {
                    button.classList.add('scroll-animate');
                    observer.observe(button);
                });

                // 그리드 아이템들
                const gridItems = document.querySelectorAll('.grid > div, .grid > a');
                gridItems.forEach((item, index) => {
                    if (!item.classList.contains('scroll-animate')) {
                        item.classList.add('scroll-animate');
                        if (index % 2 === 0) {
                            item.classList.add('delay-100');
                        } else {
                            item.classList.add('delay-200');
                        }
                        observer.observe(item);
                    }
                });

                // 이미지들
                const images = document.querySelectorAll('img');
                images.forEach(img => {
                    img.classList.add('scroll-fade-in');
                    observer.observe(img);
                });
            }

            // 초기 실행
            applyScrollAnimations();

            // 페이지 전환 시 재실행 (showPage 함수가 호출될 때)
            const originalShowPage = window.showPage;
            if (originalShowPage) {
                window.showPage = function(...args) {
                    originalShowPage.apply(this, args);
                    setTimeout(() => {
                        applyScrollAnimations();
                    }, 100);
                };
            }

            // MutationObserver로 새로 추가되는 요소 감지
            const mutationObserver = new MutationObserver((mutations) => {
                mutations.forEach((mutation) => {
                    mutation.addedNodes.forEach((node) => {
                        if (node.nodeType === 1) { // Element 노드인 경우
                            if (node.classList.contains('card-style')) {
                                node.classList.add('scroll-animate');
                                observer.observe(node);
                            }
                        }
                    });
                });
            });

            mutationObserver.observe(document.body, {
                childList: true,
                subtree: true
            });
        });

        // 비교표 인뷰 애니메이션
        const io = new IntersectionObserver(es => es.forEach(e=>{
            if(e.isIntersecting) e.target.classList.add('visible');
        }), {threshold:.2});
        document.querySelectorAll('.comparison-item').forEach(el=>io.observe(el));

        // MutationObserver로 새로 추가되는 comparison-item 요소 감지
        const comparisonMutationObserver = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === 1) { // Element 노드인 경우
                        if (node.classList.contains('comparison-item')) {
                            io.observe(node);
                        }
                        // 자식 요소 중에 comparison-item이 있는지 확인
                        if (node.querySelectorAll) {
                            node.querySelectorAll('.comparison-item').forEach(item => {
                                io.observe(item);
                            });
                        }
                    }
                });
            });
        });

        comparisonMutationObserver.observe(document.body, {
            childList: true,
            subtree: true
        });

        // 배경음 제어(버튼 노출/토글) - 요소 id가 있을 때만 동작
        const btn = document.getElementById('music-control-button');
        const audio = document.getElementById('background-music');
        if(btn && audio){
            btn.classList.remove('hidden');
            let playing = false;
            btn.addEventListener('click', async ()=>{
                if(!playing){ await audio.play(); btn.textContent='⏸'; playing=true; }
                else { audio.pause(); btn.textContent='▶'; playing=false; }
            });
        }

        // 리드 캡처 폼 처리(실제 API 연동은 TODO)
        const form = document.getElementById('freeTrialForm');
        if(form){
            const input = document.getElementById('emailInput');
            const ok = document.getElementById('emailConfirmation');
            const confirmedEmail = document.getElementById('confirmedEmail');
            form.addEventListener('submit', async (e)=>{
                e.preventDefault();
                if(!input.value) return;

                const email = input.value;

                try {
                    // Firestore에 이메일 저장
                    if (window.firebaseDB) {
                        const { collection, addDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
                        await addDoc(collection(window.firebaseDB, 'email_signups'), {
                            email: email,
                            timestamp: new Date().toISOString(),
                            source: 'free_trial_form',
                            userAgent: navigator.userAgent,
                            language: navigator.language
                        });
                        console.log('이메일이 Firestore에 저장되었습니다:', email);
                    }

                    confirmedEmail.textContent = email;
                    ok.classList.remove('hidden');
                    input.value = '';
                } catch (error) {
                    console.error('이메일 저장 실패:', error);
                    // 에러가 발생해도 사용자에게는 성공 메시지 표시
                    confirmedEmail.textContent = email;
                    ok.classList.remove('hidden');
                    input.value = '';
                }
            });
        }
