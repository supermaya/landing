        // Wrap the entire script in an IIFE to create a new scope
        (function() {
            // Function to show a specific page and hide others
            // Make showPage globally accessible
            window.showPage = function(pageId) { // Changed to window.showPage
                const pages = document.querySelectorAll('.page');
                pages.forEach(page => {
                    page.classList.remove('active');
                    page.style.display = 'none'; // Ensure it's hidden
                });

                const activePage = document.getElementById(pageId);
                if (activePage) {
                    activePage.classList.add('active');
                    activePage.style.display = 'flex'; // Ensure it's shown as flex to maintain layout
                    window.scrollTo(0, 0); // Scroll to top of the new page

                    // Re-trigger animations for comparison items if on landing page
                    if (pageId === 'landing-page') {
                        const comparisonItems = document.querySelectorAll('#landing-page .comparison-item');
                        comparisonItems.forEach(item => {
                            item.classList.remove('visible'); // Reset animation
                            // A small delay might be needed for re-triggering,
                            // but for simplicity, we'll just add it back immediately.
                            setTimeout(() => item.classList.add('visible'), 50);
                        });
                    }
                }
            }

            // Custom alert function (replaces window.alert)
            function customAlert(message) {
                const overlay = document.createElement('div');
                overlay.className = 'custom-alert-overlay';
                overlay.innerHTML = `
                    <div class="custom-alert-box">
                        <p>${message}</p>
                        <button onclick="this.closest('.custom-alert-overlay').remove()">확인</button>
                    </div>
                `;
                document.body.appendChild(overlay);
            }

            document.addEventListener('DOMContentLoaded', () => {
                // Initialize Chart.js charts
                const marketChartCtx = document.getElementById('marketChart');
                if (marketChartCtx) {
                    new Chart(marketChartCtx.getContext('2d'), {
                        type: 'doughnut',
                        data: {
                            labels: ['VR 피트니스/교육 시장', '기타 VR 콘텐츠 시장'],
                            datasets: [{
                                data: [25, 42], 
                                backgroundColor: ['#E85A4F', '#D8C3A5'],
                                borderColor: '#F8F5F2',
                                borderWidth: 4,
                                hoverOffset: 8,
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: { position: 'bottom' },
                                tooltip: {
                                    callbacks: {
                                        title: (tooltipItems) => {
                                            const item = tooltipItems[0];
                                            let label = item.chart.data.labels[item.dataIndex];
                                            if (Array.isArray(label)) { return label.join(' '); }
                                            return label;
                                        },
                                        label: (context) => `${context.label}: $${context.parsed}B (2025년 기준)`
                                    }
                                }
                            }
                        }
                    });
                }

                const revenueChartCtx = document.getElementById('revenueChart');
                if (revenueChartCtx) {
                    new Chart(revenueChartCtx.getContext('2d'), {
                        type: 'bar',
                        data: {
                            labels: ['2025', '2026', '2027', '2028', '2029'],
                            datasets: [{
                                label: '전체 플랫폼 예상 매출 ($)',
                                data: [3240000, 3900000, 4745000, 5740000, 6904000],
                                backgroundColor: '#E85A4F',
                                borderColor: '#E85A4F',
                                borderWidth: 1,
                                borderRadius: 5,
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: { display: false },
                                tooltip: {
                                    callbacks: {
                                        title: (tooltipItems) => {
                                            const item = tooltipItems[0];
                                            let label = item.chart.data.labels[item.dataIndex];
                                            if (Array.isArray(label)) { return label.join(' '); }
                                            return label;
                                        },
                                        label: (context) => `매출: $${new Intl.NumberFormat('en-US').format(context.parsed.y)}`
                                    }
                                }
                            }
                        },
                        scales: {
                            y: {
                                ticks: {
                                    callback: (value) => `$${value / 1000000}M`
                                }
                            }
                        }
                    });
                }

                // Discount code copy functionality for 3-Movement Bundle
                const discountCodeElement = document.getElementById('discountCode');
                if (discountCodeElement) {
                    discountCodeElement.addEventListener('click', () => {
                        const code = discountCodeElement.textContent.trim();
                        const textarea = document.createElement('textarea');
                        textarea.value = code;
                        document.body.appendChild(textarea);
                        textarea.select();
                        document.execCommand('copy');
                        document.body.removeChild(textarea);
                        customAlert('할인 코드가 복사되었습니다: ' + code);
                    });
                }

                // Discount code copy functionality for All-in-One Annual Pass
                const discountCodeAllInOneElement = document.getElementById('discountCodeAllInOne');
                if (discountCodeAllInOneElement) {
                    discountCodeAllInOneElement.addEventListener('click', () => {
                        const code = discountCodeAllInOneElement.textContent.trim();
                        const textarea = document.createElement('textarea');
                        textarea.value = code;
                        document.body.appendChild(textarea);
                        textarea.select();
                        document.execCommand('copy');
                        document.body.removeChild(textarea);
                        customAlert('할인 코드가 복사되었습니다: ' + code);
                    });
                }

                // Free Trial Form Submission Handler
                const freeTrialForm = document.getElementById('freeTrialForm');
                const emailInput = document.getElementById('emailInput');
                const emailConfirmation = document.getElementById('emailConfirmation');
                const confirmedEmail = document.getElementById('confirmedEmail');

                if (freeTrialForm) {
                    freeTrialForm.addEventListener('submit', async (event) => {
                        event.preventDefault(); // Prevent default form submission (page reload)
                        const emailAddress = emailInput.value;
                        if (emailAddress) {
                            try {
                                // Firestore에 이메일 저장
                                if (window.firebaseDB) {
                                    const { collection, addDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
                                    await addDoc(collection(window.firebaseDB, 'email_signups'), {
                                        email: emailAddress,
                                        timestamp: new Date().toISOString(),
                                        source: 'legacy_free_trial_form',
                                        userAgent: navigator.userAgent,
                                        language: navigator.language
                                    });
                                    console.log('이메일이 Firestore에 저장되었습니다:', emailAddress);
                                }
                            } catch (error) {
                                console.error('이메일 저장 실패:', error);
                            }

                            confirmedEmail.textContent = emailAddress;
                            emailConfirmation.classList.remove('hidden'); // Show confirmation message
                            emailInput.value = ''; // Clear the input field
                        }
                    });
                }

                // Vimeo Autoplay on Scroll
                const vimeoSection = document.getElementById('reel-video-2');
                const vimeoPlayerIframe = document.getElementById('vimeo-player');
                
                let vimeoPlayerInstance; // To store the Vimeo player object
                let isVimeoPlaying = false; // To track Vimeo player's state

                if (vimeoPlayerIframe) {
                    vimeoPlayerInstance = new Vimeo.Player(vimeoPlayerIframe);

                    // Wait for the Vimeo player to be ready before interacting with it
                    vimeoPlayerInstance.ready().then(() => {
                        vimeoPlayerInstance.getPaused().then(function(paused) {
                            isVimeoPlaying = !paused; // Initialize state based on current player status
                        }).catch(function(error) {
                            console.error("Error getting Vimeo player paused state after ready:", error);
                        });

                        const vimeoObserverOptions = {
                            root: null, // viewport
                            rootMargin: '0px',
                            threshold: 0.5 // Trigger when 50% of the section is visible
                        };

                        const vimeoObserver = new IntersectionObserver((entries) => {
                            entries.forEach(entry => {
                                if (vimeoPlayerInstance) { // Ensure player instance exists
                                    if (entry.isIntersecting) {
                                        if (!isVimeoPlaying) { // Only play if not already playing
                                            vimeoPlayerInstance.play().then(() => {
                                                isVimeoPlaying = true;
                                            }).catch(error => {
                                                console.error("Vimeo video play failed:", error);
                                            });
                                        }
                                    } else {
                                        if (isVimeoPlaying) { // Only pause if not already paused
                                            vimeoPlayerInstance.pause().then(() => {
                                                isVimeoPlaying = false;
                                            }).catch(error => {
                                                console.error("Vimeo video pause failed:", error);
                                            });
                                        }
                                    }
                                }
                            });
                        }, vimeoObserverOptions);

                        if (vimeoSection) { // Only observe if the section exists
                            vimeoObserver.observe(vimeoSection);
                        }
                    }).catch(error => {
                        console.error("Vimeo player failed to become ready:", error);
                    });
                }

                // 외부 링크에서 블로그 화면으로 바로 진입할 수 있도록 해시 딥링크를 지원합니다.
                const showHashPage = () => {
                    if (window.location.hash === '#blog') {
                        window.showPage('blog-page');
                        window.StepMasterBlog?.load();
                    } else {
                        window.showPage('landing-page');
                    }
                };
                showHashPage();
                window.addEventListener('hashchange', showHashPage);
            });
        })(); // End of IIFE
