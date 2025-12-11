// components/why-stepmaster.js
// "StepMaster가 다른 이유" 섹션 - 랜딩페이지 동적 렌더링 컴포넌트

import { getWhyFeatures } from '../lib/whyFeatures.js';

/**
 * 더미 데이터 (Firestore 연결 전 또는 오류 시 사용)
 */
const DEFAULT_FEATURES = [
  {
    id: 'motion-capture',
    title: '모션캡처 기반 피드백',
    description: 'VR 센서로 실시간 동작을 분석하여 정확한 자세 교정 피드백을 제공합니다',
    iconUrl: 'https://cdn-icons-png.flaticon.com/128/3699/3699516.png',
    order: 1,
    isActive: true
  },
  {
    id: 'vr-experience',
    title: 'VR 실시간 체험',
    description: '몰입감 넘치는 VR 환경에서 마치 도장에 있는 것처럼 훈련할 수 있습니다',
    iconUrl: 'https://cdn-icons-png.flaticon.com/128/2991/2991148.png',
    order: 2,
    isActive: true
  },
  {
    id: 'expert-curriculum',
    title: '전문가 커리큘럼',
    description: '고단자 사범이 직접 설계한 체계적인 커리큘럼으로 단계별 학습이 가능합니다',
    iconUrl: 'https://cdn-icons-png.flaticon.com/128/3135/3135715.png',
    order: 3,
    isActive: true
  },
  {
    id: 'posture-scoring',
    title: '자세 점수(스코어링)',
    description: 'AI 기반 자세 분석으로 정확한 점수를 산출하여 향상도를 확인할 수 있습니다',
    iconUrl: 'https://cdn-icons-png.flaticon.com/128/3588/3588592.png',
    order: 4,
    isActive: true
  },
  {
    id: 'coach-mode',
    title: '코치 모드(리플레이/슬로우)',
    description: '자신의 동작을 다시 보며 분석하고, 느린 속도로 재생하여 세밀하게 교정할 수 있습니다',
    iconUrl: 'https://cdn-icons-png.flaticon.com/128/2989/2989988.png',
    order: 5,
    isActive: true
  },
  {
    id: 'difficulty-guide',
    title: '난이도 자동 가이드',
    description: '사용자의 실력에 맞춰 난이도가 자동으로 조정되어 효과적인 학습을 지원합니다',
    iconUrl: 'https://cdn-icons-png.flaticon.com/128/3094/3094837.png',
    order: 6,
    isActive: true
  },
  {
    id: 'learning-report',
    title: '학습 리포트/진도',
    description: '학습 기록과 진도를 한눈에 확인하고, 성장 과정을 추적할 수 있습니다',
    iconUrl: 'https://cdn-icons-png.flaticon.com/128/2920/2920277.png',
    order: 7,
    isActive: true
  },
  {
    id: 'regular-updates',
    title: '정기 업데이트',
    description: '새로운 콘텐츠와 기능이 지속적으로 추가되어 더욱 풍성한 학습 경험을 제공합니다',
    iconUrl: 'https://cdn-icons-png.flaticon.com/128/1087/1087815.png',
    order: 8,
    isActive: true
  }
];

/**
 * WhyFeature 카드 HTML 생성
 * @param {Object} feature - 기능 데이터
 * @returns {string} HTML 문자열
 */
function createFeatureCardHTML(feature) {
  return `
    <li class="comparison-item why-card" style="width: calc(33.33% - 16px); min-width: 320px;">
      <div class="card-inner-vertical">
        <!-- 상단: 1024x512 이미지 -->
        <div class="image-container">
          <img
            src="${feature.iconUrl}"
            alt="${feature.title}"
            class="feature-image"
            onerror="this.src='https://via.placeholder.com/1024x512/4A90E2/FFFFFF?text=${encodeURIComponent(feature.title)}'"
          />
        </div>

        <!-- 하단: 제목만 -->
        <div class="title-container">
          <h3 class="feature-title-only">
            ${feature.title}
          </h3>
        </div>
      </div>
    </li>
  `;
}

/**
 * 로딩 상태 HTML
 */
function createLoadingHTML() {
  return `
    <div class="col-span-2 flex justify-center items-center py-12">
      <div class="flex flex-col items-center gap-3">
        <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        <p class="text-gray-600">기능 정보를 불러오는 중...</p>
      </div>
    </div>
  `;
}

/**
 * 에러 상태 HTML
 */
function createErrorHTML(message) {
  return `
    <div class="col-span-2 flex justify-center items-center py-12">
      <div class="bg-red-50 border border-red-200 rounded-lg p-6 text-center max-w-md">
        <svg class="w-12 h-12 text-red-500 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p class="text-red-800 font-medium mb-2">데이터를 불러올 수 없습니다</p>
        <p class="text-red-600 text-sm">${message}</p>
      </div>
    </div>
  `;
}

/**
 * 빈 상태 HTML
 */
function createEmptyHTML() {
  return `
    <div class="col-span-2 flex justify-center items-center py-12">
      <div class="bg-gray-50 border border-gray-200 rounded-lg p-6 text-center max-w-md">
        <svg class="w-12 h-12 text-gray-400 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
        </svg>
        <p class="text-gray-600">등록된 기능이 없습니다</p>
      </div>
    </div>
  `;
}

/**
 * "StepMaster가 다른 이유" 섹션 렌더링
 * @param {string} containerId - 렌더링할 컨테이너 ID (기본값: 'why-stepmaster-list')
 * @param {boolean} useDummyData - 더미 데이터 사용 여부 (기본값: false)
 */
export async function renderWhyStepMaster(containerId = 'why-stepmaster-list', useDummyData = false) {
  const container = document.getElementById(containerId);

  if (!container) {
    console.error(`Container with id "${containerId}" not found`);
    return;
  }

  // 로딩 상태 표시
  container.innerHTML = createLoadingHTML();

  try {
    let features;

    if (useDummyData) {
      // 더미 데이터 사용
      console.log('Using dummy data for why-stepmaster features');
      features = DEFAULT_FEATURES;
      // 더미 데이터도 로딩 효과를 위해 약간의 딜레이
      await new Promise(resolve => setTimeout(resolve, 300));
    } else {
      // Firestore에서 데이터 가져오기
      const db = window.firebaseDB;

      if (!db) {
        console.warn('Firebase Firestore가 초기화되지 않았습니다. 더미 데이터를 사용합니다.');
        // Firestore가 없으면 바로 더미 데이터 사용 (에러 표시 없이)
        features = DEFAULT_FEATURES;
      } else {
        try {
          features = await getWhyFeatures(db);
        } catch (firestoreError) {
          console.warn('Firestore에서 데이터를 가져오는데 실패했습니다. 더미 데이터를 사용합니다.', firestoreError);
          features = DEFAULT_FEATURES;
        }
      }
    }

    // 데이터가 없는 경우
    if (!features || features.length === 0) {
      container.innerHTML = createEmptyHTML();
      return;
    }

    // 카드 HTML 생성
    const cardsHTML = features.map(feature => createFeatureCardHTML(feature)).join('');
    container.innerHTML = cardsHTML;

    console.log(`Rendered ${features.length} why-stepmaster features`);
  } catch (error) {
    console.error('Error rendering why-stepmaster features:', error);

    // 치명적인 에러 발생 시 더미 데이터로 대체
    if (!useDummyData) {
      console.log('Critical error occurred. Falling back to dummy data...');
      const fallbackFeatures = DEFAULT_FEATURES;
      const cardsHTML = fallbackFeatures.map(feature => createFeatureCardHTML(feature)).join('');
      container.innerHTML = cardsHTML;
    } else {
      // 더미 데이터에서도 에러 발생 시 에러 메시지 표시
      container.innerHTML = createErrorHTML(error.message);
    }
  }
}

/**
 * 페이지 로드 시 자동 렌더링
 */
export function initWhyStepMaster() {
  // DOM이 준비되면 렌더링
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      renderWhyStepMaster();
    });
  } else {
    renderWhyStepMaster();
  }
}

// 전역으로 export (HTML에서 직접 사용 가능)
window.renderWhyStepMaster = renderWhyStepMaster;
window.initWhyStepMaster = initWhyStepMaster;
