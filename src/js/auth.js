        import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
        import { getFirestore, doc, setDoc, getDoc, updateDoc, collection } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
        import { logEvent } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js';

        // 전역 변수에서 auth, db, googleProvider, analytics 가져오기
        const auth = window.firebaseAuth;
        const db = window.firebaseDB;
        const googleProvider = window.googleProvider;
        const analytics = window.firebaseAnalytics;

        // 사용자 역할 한글 변환
        const roleNames = {
            'user': '일반 회원',
            'creator': '크리에이터',
            'admin': '관리자'
        };

        // 고유 쿠폰 코드 생성 함수
        function generateCouponCode() {
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
            const segments = [];

            // 4개의 세그먼트, 각 4자리 (예: ABCD-1234-EFGH-5678)
            for (let i = 0; i < 4; i++) {
                let segment = '';
                for (let j = 0; j < 4; j++) {
                    segment += chars.charAt(Math.floor(Math.random() * chars.length));
                }
                segments.push(segment);
            }

            return segments.join('-');
        }

        // 사용자에게 쿠폰 생성 및 저장
        async function createUserCoupon(userId) {
            try {
                const couponCode = generateCouponCode();
                const couponRef = doc(db, 'users', userId, 'coupons', couponCode);

                await setDoc(couponRef, {
                    code: couponCode,
                    createdAt: new Date().toISOString(),
                    used: false,
                    expiresAt: null // 만료 날짜가 필요하면 설정
                });

                // Firebase Analytics에 쿠폰 생성 이벤트 로깅
                if (analytics) {
                    logEvent(analytics, 'coupon_generate', {
                        user_id: userId,
                        coupon_code: couponCode,
                        timestamp: new Date().toISOString()
                    });
                    console.log('Analytics 이벤트 로깅: coupon_generate');
                }

                console.log('쿠폰 생성 완료:', couponCode);
                return couponCode;
            } catch (error) {
                console.error('쿠폰 생성 실패:', error);
                throw error;
            }
        }

        // 사용자의 쿠폰 가져오기
        async function getUserCoupon(userId) {
            try {
                const couponsRef = collection(db, 'users', userId, 'coupons');
                const { getDocs } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
                const snapshot = await getDocs(couponsRef);

                if (snapshot.empty) {
                    return null;
                }

                // 첫 번째 쿠폰 반환 (사용자당 하나만 있음)
                const couponDoc = snapshot.docs[0];
                return {
                    id: couponDoc.id,
                    ...couponDoc.data()
                };
            } catch (error) {
                console.error('쿠폰 가져오기 실패:', error);
                return null;
            }
        }

        // 쿠폰 사용 처리
        async function redeemCoupon(userId, couponCode) {
            try {
                const couponRef = doc(db, 'users', userId, 'coupons', couponCode);

                // 쿠폰 상태 업데이트
                await updateDoc(couponRef, {
                    used: true,
                    usedAt: new Date().toISOString()
                });

                // Firebase Analytics에 쿠폰 사용 이벤트 로깅
                if (analytics) {
                    logEvent(analytics, 'coupon_redeem', {
                        user_id: userId,
                        coupon_code: couponCode,
                        timestamp: new Date().toISOString()
                    });
                    console.log('Analytics 이벤트 로깅: coupon_redeem');
                }

                console.log('쿠폰 사용 완료:', couponCode);
                return true;
            } catch (error) {
                console.error('쿠폰 사용 실패:', error);
                throw error;
            }
        }

        // 쿠폰 모달 열기
        window.showMyCoupon = async function() {
            const user = auth.currentUser;
            if (!user) {
                alert('로그인이 필요합니다.');
                return;
            }

            const coupon = await getUserCoupon(user.uid);

            if (!coupon) {
                alert('쿠폰이 없습니다. 고객센터에 문의해주세요.');
                return;
            }

            // 쿠폰 정보 표시
            document.getElementById('coupon-code-display').textContent = coupon.code;

            // 날짜 포맷
            const createdDate = new Date(coupon.createdAt);
            document.getElementById('coupon-created-date').textContent =
                createdDate.toLocaleDateString('ko-KR');

            // 상태 표시
            const statusEl = document.getElementById('coupon-status');
            const redeemBtn = document.getElementById('redeem-coupon-btn');
            const usedDateRow = document.getElementById('coupon-used-date-row');

            if (coupon.used) {
                statusEl.textContent = '사용됨';
                statusEl.className = 'font-medium text-gray-500';

                // 사용 버튼 비활성화
                redeemBtn.disabled = true;
                redeemBtn.classList.remove('bg-status-success', 'hover:bg-green-600');
                redeemBtn.classList.add('bg-gray-400', 'cursor-not-allowed');
                redeemBtn.innerHTML = '<span>이미 사용된 쿠폰</span>';

                // 사용일 표시
                if (coupon.usedAt) {
                    const usedDate = new Date(coupon.usedAt);
                    document.getElementById('coupon-used-date').textContent =
                        usedDate.toLocaleDateString('ko-KR');
                    usedDateRow.classList.remove('hidden');
                }
            } else {
                statusEl.textContent = '사용 가능';
                statusEl.className = 'font-medium text-status-success';

                // 사용 버튼 활성화
                redeemBtn.disabled = false;
                redeemBtn.classList.remove('bg-gray-400', 'cursor-not-allowed');
                redeemBtn.classList.add('bg-status-success', 'hover:bg-green-600');
                usedDateRow.classList.add('hidden');
            }

            // 현재 쿠폰 정보 저장 (사용 처리를 위해)
            window.currentCoupon = coupon;

            // QR 코드 생성
            const canvas = document.getElementById('coupon-qr-code');
            if (window.QRCode) {
                window.QRCode.toCanvas(canvas, coupon.code, {
                    width: 200,
                    margin: 2,
                    color: {
                        dark: '#2c3e50',
                        light: '#ffffff'
                    }
                }, function(error) {
                    if (error) console.error('QR 코드 생성 실패:', error);
                });
            }

            // 모달 표시
            document.getElementById('coupon-modal').classList.remove('hidden');
        };

        // 쿠폰 모달 닫기
        window.closeCouponModal = function() {
            document.getElementById('coupon-modal').classList.add('hidden');
        };

        // 유저 정보 페이지 표시
        window.showUserInfoPage = async function() {
            const user = auth.currentUser;
            if (!user) {
                alert('로그인이 필요합니다.');
                return;
            }

            try {
                // Firestore에서 사용자 정보 가져오기
                const userDoc = await getDoc(doc(db, 'users', user.uid));
                const userData = userDoc.data();

                // 기본 정보 표시
                const userName = userData?.name || user.displayName || user.email.split('@')[0];
                document.getElementById('user-info-avatar').textContent = userName.charAt(0).toUpperCase();
                document.getElementById('user-info-name').textContent = userName;
                document.getElementById('user-info-email').textContent = user.email;

                // 역할 표시
                const userRole = userData?.role || 'user';
                document.getElementById('user-info-role').textContent = roleNames[userRole];

                // 가입일 표시
                if (userData?.createdAt) {
                    const createdDate = new Date(userData.createdAt);
                    document.getElementById('user-info-created').textContent =
                        createdDate.toLocaleDateString('ko-KR');
                } else {
                    document.getElementById('user-info-created').textContent = '-';
                }

                // 로그인 방식 표시
                const providerData = user.providerData[0];
                let providerText = '이메일';
                if (providerData?.providerId === 'google.com') {
                    providerText = 'Google';
                } else if (providerData?.providerId === 'password') {
                    providerText = '이메일';
                }
                document.getElementById('user-info-provider').textContent = providerText;

                // 페이지 전환
                showPage('user-info-page');
                await window.initUserInfoMeta?.();

            } catch (error) {
                console.error('사용자 정보 로드 실패:', error);
                alert('사용자 정보를 불러오는데 실패했습니다.');
            }
        };

        // 쿠폰 코드 복사
        window.copyCouponCode = function() {
            const couponCode = document.getElementById('coupon-code-display').textContent;

            navigator.clipboard.writeText(couponCode).then(() => {
                // 복사 성공 피드백
                const btn = event.target.closest('button');
                const originalText = btn.innerHTML;

                btn.innerHTML = `
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                    </svg>
                    복사 완료!
                `;

                setTimeout(() => {
                    btn.innerHTML = originalText;
                }, 2000);
            }).catch(err => {
                console.error('복사 실패:', err);
                alert('복사에 실패했습니다.');
            });
        };

        // 쿠폰 사용 처리
        window.handleRedeemCoupon = async function() {
            const user = auth.currentUser;
            if (!user) {
                alert('로그인이 필요합니다.');
                return;
            }

            const coupon = window.currentCoupon;
            if (!coupon) {
                alert('쿠폰 정보를 찾을 수 없습니다.');
                return;
            }

            if (coupon.used) {
                alert('이미 사용된 쿠폰입니다.');
                return;
            }

            // 확인 메시지
            if (!confirm('쿠폰을 사용하시겠습니까?\n사용한 쿠폰은 되돌릴 수 없습니다.')) {
                return;
            }

            try {
                // 버튼 비활성화 및 로딩 상태
                const redeemBtn = document.getElementById('redeem-coupon-btn');
                redeemBtn.disabled = true;
                redeemBtn.innerHTML = '<span>처리 중...</span>';

                // 쿠폰 사용 처리
                await redeemCoupon(user.uid, coupon.code);

                // 성공 메시지
                alert('쿠폰이 성공적으로 사용되었습니다!');

                // UI 업데이트
                const statusEl = document.getElementById('coupon-status');
                statusEl.textContent = '사용됨';
                statusEl.className = 'font-medium text-gray-500';

                redeemBtn.classList.remove('bg-status-success', 'hover:bg-green-600');
                redeemBtn.classList.add('bg-gray-400', 'cursor-not-allowed');
                redeemBtn.innerHTML = '<span>이미 사용된 쿠폰</span>';

                // 사용일 표시
                const usedDateRow = document.getElementById('coupon-used-date-row');
                const usedDate = new Date();
                document.getElementById('coupon-used-date').textContent =
                    usedDate.toLocaleDateString('ko-KR');
                usedDateRow.classList.remove('hidden');

                // 현재 쿠폰 정보 업데이트
                window.currentCoupon.used = true;
                window.currentCoupon.usedAt = new Date().toISOString();

            } catch (error) {
                console.error('쿠폰 사용 처리 실패:', error);
                alert('쿠폰 사용에 실패했습니다. 다시 시도해주세요.');

                // 버튼 복원
                const redeemBtn = document.getElementById('redeem-coupon-btn');
                redeemBtn.disabled = false;
                redeemBtn.innerHTML = `
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                    쿠폰 사용하기
                `;
            }
        };

        // 모달 열기/닫기
        window.openAuthModal = function(mode = 'login') {
            document.getElementById('auth-modal').classList.remove('hidden');
            window.switchAuthTab(mode);
        };

        window.closeAuthModal = function() {
            document.getElementById('auth-modal').classList.add('hidden');
            document.getElementById('auth-error').classList.add('hidden');
        };

        // 탭 전환
        window.switchAuthTab = function(tab) {
            const loginTab = document.getElementById('login-tab');
            const signupTab = document.getElementById('signup-tab');
            const loginForm = document.getElementById('login-form');
            const signupForm = document.getElementById('signup-form');
            const modalTitle = document.getElementById('auth-modal-title');

            if (tab === 'login') {
                loginTab.classList.add('border-primary-blue', 'text-primary-blue', 'font-semibold');
                loginTab.classList.remove('border-transparent', 'text-gray-500');
                signupTab.classList.remove('border-primary-blue', 'text-primary-blue', 'font-semibold');
                signupTab.classList.add('border-transparent', 'text-gray-500');
                loginForm.classList.remove('hidden');
                signupForm.classList.add('hidden');
                modalTitle.textContent = '로그인';
            } else {
                signupTab.classList.add('border-primary-blue', 'text-primary-blue', 'font-semibold');
                signupTab.classList.remove('border-transparent', 'text-gray-500');
                loginTab.classList.remove('border-primary-blue', 'text-primary-blue', 'font-semibold');
                loginTab.classList.add('border-transparent', 'text-gray-500');
                signupForm.classList.remove('hidden');
                loginForm.classList.add('hidden');
                modalTitle.textContent = '회원가입';
            }
            document.getElementById('auth-error').classList.add('hidden');
        };

        // 에러 메시지 표시
        function showAuthError(message) {
            const errorDiv = document.getElementById('auth-error');
            errorDiv.textContent = message;
            errorDiv.classList.remove('hidden');
        }

        // 이메일/비밀번호 회원가입
        document.getElementById('signup-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('signup-email').value;
            const password = document.getElementById('signup-password').value;
            const name = document.getElementById('signup-name').value;
            const role = document.getElementById('signup-role').value;

            try {
                const userCredential = await createUserWithEmailAndPassword(window.firebaseAuth, email, password);
                const user = userCredential.user;

                // Firestore가 활성화된 경우에만 사용자 정보 저장
                if (window.firebaseDB) {
                    try {
                        const { doc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
                        await setDoc(doc(window.firebaseDB, 'users', user.uid), {
                            email: email,
                            name: name,
                            role: role,
                            createdAt: new Date().toISOString(),
                            photoURL: user.photoURL || null
                        });

                        // 신규 회원가입 시 쿠폰 생성
                        try {
                            const couponCode = await createUserCoupon(user.uid);
                            console.log('신규 회원 쿠폰 생성:', couponCode);
                        } catch (couponError) {
                            console.error('쿠폰 생성 중 오류:', couponError);
                        }
                    } catch (firestoreError) {
                        console.warn('Firestore 저장 실패 (선택사항):', firestoreError);
                    }
                }

                console.log('회원가입 성공:', user);

                // 성공 메시지 표시
                const successOverlay = document.createElement('div');
                successOverlay.className = 'custom-alert-overlay';
                successOverlay.innerHTML = `
                    <div class="custom-alert-box">
                        <p>회원가입이 완료되었습니다!</p>
                        <button onclick="this.closest('.custom-alert-overlay').remove()">확인</button>
                    </div>
                `;
                document.body.appendChild(successOverlay);

                window.closeAuthModal();
            } catch (error) {
                console.error('회원가입 실패:', error);
                let errorMessage = '회원가입에 실패했습니다.';
                if (error.code === 'auth/email-already-in-use') {
                    errorMessage = '이미 사용 중인 이메일입니다.';
                } else if (error.code === 'auth/weak-password') {
                    errorMessage = '비밀번호는 최소 6자 이상이어야 합니다.';
                } else if (error.code === 'auth/invalid-email') {
                    errorMessage = '유효하지 않은 이메일 주소입니다.';
                }
                showAuthError(errorMessage);
            }
        });

        // 이메일/비밀번호 로그인
        document.getElementById('login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;

            try {
                const userCredential = await signInWithEmailAndPassword(auth, email, password);
                const user = userCredential.user;
                console.log('로그인 성공:', user);

                // 관리자 계정 확인 후 admin.html로 리다이렉트
                if (email === 'admin@metamotion.io') {
                    window.location.href = '/admin.html';
                    return;
                }

                // Firestore에서 사용자 정보 확인 및 쿠폰 체크
                if (window.firebaseDB) {
                    try {
                        const userDoc = await getDoc(doc(db, 'users', user.uid));

                        // 사용자 정보가 없으면 생성 (기존 계정이 Firestore에 없는 경우)
                        if (!userDoc.exists()) {
                            await setDoc(doc(db, 'users', user.uid), {
                                email: user.email,
                                name: user.displayName || email.split('@')[0],
                                role: 'user',
                                createdAt: new Date().toISOString(),
                                photoURL: user.photoURL || null
                            });

                            // 쿠폰 생성
                            try {
                                const couponCode = await createUserCoupon(user.uid);
                                console.log('첫 로그인 쿠폰 생성:', couponCode);
                            } catch (couponError) {
                                console.error('쿠폰 생성 중 오류:', couponError);
                            }
                        }
                    } catch (firestoreError) {
                        console.warn('Firestore 확인 실패 (선택사항):', firestoreError);
                    }
                }

                window.closeAuthModal();
            } catch (error) {
                console.error('로그인 실패:', error);
                let errorMessage = '로그인에 실패했습니다.';
                if (error.code === 'auth/user-not-found') {
                    errorMessage = '등록되지 않은 이메일입니다.';
                } else if (error.code === 'auth/wrong-password') {
                    errorMessage = '비밀번호가 올바르지 않습니다.';
                } else if (error.code === 'auth/invalid-email') {
                    errorMessage = '유효하지 않은 이메일 주소입니다.';
                } else if (error.code === 'auth/invalid-credential') {
                    errorMessage = '이메일 또는 비밀번호가 올바르지 않습니다.';
                }
                showAuthError(errorMessage);
            }
        });

        // Google 로그인
        window.handleGoogleLogin = async function() {
            try {
                const result = await signInWithPopup(auth, googleProvider);
                const user = result.user;

                // 관리자 계정 확인 후 admin.html로 리다이렉트
                if (user.email === 'admin@metamotion.io') {
                    window.location.href = '/admin.html';
                    return;
                }

                // Firestore에서 사용자 정보 확인
                const userDoc = await getDoc(doc(db, 'users', user.uid));

                if (!userDoc.exists()) {
                    // 신규 사용자인 경우 기본 정보 저장
                    await setDoc(doc(db, 'users', user.uid), {
                        email: user.email,
                        name: user.displayName || '사용자',
                        role: 'user', // 기본 역할은 일반 회원
                        createdAt: new Date().toISOString(),
                        photoURL: user.photoURL
                    });

                    // 신규 사용자에게 쿠폰 생성
                    try {
                        const couponCode = await createUserCoupon(user.uid);
                        console.log('신규 사용자 쿠폰 생성:', couponCode);
                    } catch (couponError) {
                        console.error('쿠폰 생성 중 오류:', couponError);
                    }
                }

                console.log('Google 로그인 성공:', user);
                window.closeAuthModal();

                // Meta 계정이 연결된 Google 사용자는 구매 내역을 백그라운드에서 갱신한다.
                // 실패해도 Google 로그인 흐름에는 영향을 주지 않는다.
                window.MetaAuth?.sync().catch((syncError) => {
                    console.warn('Google 로그인 후 구매 내역 동기화 실패:', syncError);
                });
            } catch (error) {
                console.error('Google 로그인 실패:', error);
                let errorMessage = 'Google 로그인에 실패했습니다.';
                if (error.code === 'auth/popup-closed-by-user') {
                    errorMessage = '로그인 창이 닫혔습니다.';
                } else if (error.code === 'auth/cancelled-popup-request') {
                    errorMessage = '로그인 요청이 취소되었습니다.';
                }
                showAuthError(errorMessage);
            }
        };

        // 로그아웃
        window.handleLogout = async function() {
            try {
                await signOut(auth);
                console.log('로그아웃 성공');
                // 로그아웃 후 랜딩 페이지로 이동
                if (typeof showPage === 'function') {
                    showPage('landing-page');
                } else {
                    window.location.reload();
                }
            } catch (error) {
                console.error('로그아웃 실패:', error);
            }
        };

        // 사용자 UI 업데이트
        async function updateUserUI(user) {
            const loginButton = document.getElementById('login-button');
            const mobileLoginButton = document.getElementById('mobile-login-button');
            const userMenu = document.getElementById('user-menu');

            if (user) {
                // 로그인 상태: 로그인 버튼 숨기고 avatar 버튼 표시
                loginButton.classList.add('hidden');
                if (mobileLoginButton) mobileLoginButton.classList.add('hidden');
                // user-menu는 기본적으로 hidden 유지 (클릭 시만 열림)
                userMenu.classList.add('hidden');

                // Firestore에서 사용자 정보 가져오기
                let userName = user.displayName || user.email;
                let userRole = 'user';
                try {
                    const userDoc = await getDoc(doc(db, 'users', user.uid));
                    if (userDoc.exists()) {
                        const userData = userDoc.data();
                        userName = userData?.name || userName;
                        userRole = userData?.role || 'user';
                    }
                } catch (e) { /* Firestore 실패 시 기본값 사용 */ }

                // user-menu 정보 채우기
                document.getElementById('user-name').textContent = userName;
                document.getElementById('user-role').textContent = roleNames[userRole];
                document.getElementById('user-avatar').textContent = userName.charAt(0).toUpperCase();

                // 네비게이션 avatar 버튼 추가 (없으면 생성)
                const navRight = document.querySelector('#main-nav .hidden.md\\:flex.items-center.space-x-3');
                if (navRight && !document.getElementById('nav-avatar-btn')) {
                    const avatarBtn = document.createElement('button');
                    avatarBtn.id = 'nav-avatar-btn';
                    avatarBtn.className = 'w-9 h-9 rounded-full bg-gray-800 text-white font-bold text-sm flex items-center justify-center hover:ring-2 hover:ring-brand transition-all';
                    avatarBtn.setAttribute('aria-label', '회원 메뉴 열기');
                    avatarBtn.textContent = userName.charAt(0).toUpperCase();
                    avatarBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        userMenu.classList.toggle('hidden');
                    });
                    navRight.appendChild(avatarBtn);
                }

                console.log('로그인된 사용자:', { name: userName, role: userRole, email: user.email });
            } else {
                // 로그아웃 상태
                loginButton.classList.remove('hidden');
                if (mobileLoginButton) mobileLoginButton.classList.remove('hidden');
                userMenu.classList.add('hidden');

                // avatar 버튼 제거
                const avatarBtn = document.getElementById('nav-avatar-btn');
                if (avatarBtn) avatarBtn.remove();

                // 구형 nav-user-dropdown 제거
                const navUserDropdown = document.getElementById('nav-user-dropdown');
                if (navUserDropdown) navUserDropdown.remove();

                // 로그인이 필요한 페이지에 있으면 홈으로 이동
                const protectedPages = ['user-info-page'];
                const activePage = document.querySelector('.page[style*="flex"]');
                if (activePage && protectedPages.includes(activePage.id)) {
                    if (typeof showPage === 'function') showPage('landing-page');
                }
            }
        }

        // 외부 클릭 시 user-menu 닫기
        document.addEventListener('click', (e) => {
            const userMenu = document.getElementById('user-menu');
            const avatarBtn = document.getElementById('nav-avatar-btn');
            if (!userMenu || userMenu.classList.contains('hidden')) return;
            if (!userMenu.contains(e.target) && e.target !== avatarBtn) {
                userMenu.classList.add('hidden');
            }
        });

        // 인증 상태 변경 감지
        onAuthStateChanged(auth, (user) => {
            updateUserUI(user);
        });

        // 관리자 권한 부여 함수 (개발자 도구 콘솔에서 사용)
        window.setUserRole = async function(userId, role) {
            if (!['user', 'creator', 'admin'].includes(role)) {
                console.error('유효하지 않은 역할입니다. user, creator, admin 중 하나를 선택하세요.');
                return;
            }
            try {
                await updateDoc(doc(db, 'users', userId), { role: role });
                console.log(`사용자 ${userId}의 역할이 ${roleNames[role]}(으)로 변경되었습니다.`);
            } catch (error) {
                console.error('역할 변경 실패:', error);
            }
        };

        // 현재 사용자 정보 확인 함수
        window.getCurrentUser = async function() {
            const user = auth.currentUser;
            if (user) {
                const userDoc = await getDoc(doc(db, 'users', user.uid));
                const userData = userDoc.data();
                console.log('현재 사용자 정보:', {
                    uid: user.uid,
                    email: user.email,
                    ...userData
                });
                return { uid: user.uid, email: user.email, ...userData };
            } else {
                console.log('로그인된 사용자가 없습니다.');
                return null;
            }
        };
