import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { getAuth, GoogleAuthProvider } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import { getAnalytics, logEvent } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js';
import { getFirestore, doc, getDoc } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

// Firebase 설정
const firebaseConfig = {
    apiKey: "AIzaSyA9JtVmWgW_rVnWA-mRrphJCIRCldNno94",
    authDomain: "vr-stepmaster.firebaseapp.com",
    projectId: "vr-stepmaster",
    storageBucket: "vr-stepmaster.firebasestorage.app",
    messagingSenderId: "74238643380",
    appId: "1:74238643380:web:b247a246661723957f5be1",
    measurementId: "G-SQ7H8EJ90F"
};

// Firebase 초기화
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
const analytics = getAnalytics(app);

// 전역 변수로 export
window.firebaseAuth = auth;
window.googleProvider = googleProvider;
window.firebaseAnalytics = analytics;

// Firestore 초기화 (카드 데이터 로드용)
const db = getFirestore(app);
window.firebaseDB = db;

// WhyFeatures 데이터 로드 함수 import
try {
    const { getWhyFeatures } = await import('../../lib/whyFeatures.js');
    window._getWhyFeatures = getWhyFeatures;
    console.log('✅ getWhyFeatures import 완료:', typeof getWhyFeatures);
} catch (e) {
    console.warn('getWhyFeatures import 실패 (lib/whyFeatures.js 없음):', e);
    window._getWhyFeatures = null;
}
