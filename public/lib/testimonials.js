// lib/testimonials.js
// Testimonials 데이터 관리 (Firestore 연동)

/**
 * 기본 Testimonials 데이터 (30개)
 */
export const DEFAULT_TESTIMONIALS = [
  {
    id: 'testimonial-1',
    iconUrl: 'https://placehold.co/100x100/A9D4FF/333333?text=사범님',
    title: '"이것이 미래의 훈련입니다."',
    body: '수십 년간 태권도를 수련했지만, StepMaster는 제가 놓쳤던 미세한 자세까지 잡아줍니다. 마치 옆에서 개인 코치가 지도하는 것 같아요.',
    userName: '김태권 사범',
    userRole: '태권도 7단'
  },
  {
    id: 'testimonial-2',
    iconUrl: 'https://placehold.co/100x100/FFC107/333333?text=요가강사',
    title: '"집에서도 완벽한 요가를!"',
    body: '요가 동작은 정확성이 생명인데, StepMaster의 AI 피드백 덕분에 혼자서도 완벽한 아사나를 만들 수 있게 되었어요. 수강생들에게도 추천하고 있습니다.',
    userName: '박요가 강사',
    userRole: '국제 요가 자격증 보유'
  },
  {
    id: 'testimonial-3',
    iconUrl: 'https://placehold.co/100x100/4A90E2/FFFFFF?text=VR유저',
    title: '"운동이 이렇게 재미있을 줄이야!"',
    body: 'VR 기기로 게임만 하다가 StepMaster를 접했는데, 정말 신세계입니다. 운동이 지루하지 않고, 매일매일 실력이 느는 게 느껴져요. 강력 추천합니다!',
    userName: '이가상',
    userRole: 'VR 트래커 사용자'
  },
  {
    id: 'testimonial-4',
    iconUrl: 'https://placehold.co/100x100/FFDDC1/333333?text=댄서',
    title: '"안무 연습의 혁명!"',
    body: '새로운 안무를 익히는 데 항상 어려움이 있었는데, StepMaster의 VR 튜토리얼과 템포 분석 덕분에 훨씬 빠르게 마스터할 수 있었어요. 정말 놀랍습니다!',
    userName: '최댄서',
    userRole: '스트릿 댄스 크루 리더'
  },
  {
    id: 'testimonial-5',
    iconUrl: 'https://placehold.co/100x100/D1FFD1/333333?text=헬스트레이너',
    title: '"정확한 자세, 부상 걱정 끝!"',
    body: '헬스 동작은 자세가 정말 중요한데, StepMaster의 근육 부위별 트래킹 기능으로 회원들이 정확한 자세를 잡는 데 큰 도움을 받고 있습니다. 부상 위험도 줄었어요.',
    userName: '김헬스',
    userRole: '피트니스 트레이너'
  },
  {
    id: 'testimonial-6',
    iconUrl: 'https://placehold.co/100x100/C1D1FF/333333?text=일반사용자',
    title: '"다양한 동작, 실생활에 바로 적용!"',
    body: '춤, 운동뿐만 아니라 워킹이나 제스처 같은 일상 동작까지 배울 수 있어서 정말 유용해요. 지루할 틈 없이 새로운 도전을 할 수 있게 해줍니다!',
    userName: '박일상',
    userRole: '일반 사용자'
  },
  {
    id: 'testimonial-7',
    iconUrl: 'https://placehold.co/100x100/FFE5E5/333333?text=학생',
    title: '"체육 수업이 즐거워졌어요!"',
    body: '학교 체육 시간에 배운 동작들을 집에서 복습할 수 있어서 너무 좋아요. 친구들보다 빨리 배울 수 있게 되었습니다!',
    userName: '김학생',
    userRole: '중학교 2학년'
  },
  {
    id: 'testimonial-8',
    iconUrl: 'https://placehold.co/100x100/E5F5FF/333333?text=주부',
    title: '"집에서 쉽게 운동할 수 있어요"',
    body: '아이들 돌보느라 운동할 시간이 없었는데, StepMaster 덕분에 집에서 틈틈이 운동할 수 있게 되었어요. 건강도 좋아졌습니다.',
    userName: '이주부',
    userRole: '전업주부'
  },
  {
    id: 'testimonial-9',
    iconUrl: 'https://placehold.co/100x100/FFF5E5/333333?text=직장인',
    title: '"퇴근 후 최고의 스트레스 해소!"',
    body: '야근으로 지친 몸을 StepMaster로 풀어요. 재미있고 효과적이라 매일 하게 됩니다. 직장 동료들에게도 추천했어요.',
    userName: '박직장',
    userRole: 'IT 개발자'
  },
  {
    id: 'testimonial-10',
    iconUrl: 'https://placehold.co/100x100/F5E5FF/333333?text=시니어',
    title: '"나이가 들어도 운동할 수 있어요"',
    body: '관절이 약해서 격한 운동은 못 하는데, StepMaster는 내 수준에 맞춰 천천히 가르쳐줘서 좋아요. 건강 유지에 큰 도움이 됩니다.',
    userName: '최시니어',
    userRole: '60대'
  },
  {
    id: 'testimonial-11',
    iconUrl: 'https://placehold.co/100x100/E5FFE5/333333?text=운동선수',
    title: '"프로도 인정하는 훈련 시스템"',
    body: '전문 선수로서 세밀한 동작 분석이 필요한데, StepMaster는 코치님보다 더 정확하게 피드백을 줍니다. 경기력 향상에 큰 도움이 되고 있어요.',
    userName: '정선수',
    userRole: '프로 배구 선수'
  },
  {
    id: 'testimonial-12',
    iconUrl: 'https://placehold.co/100x100/FFE5F5/333333?text=무용가',
    title: '"발레 동작의 완성도가 높아졌어요"',
    body: '발레는 1mm의 차이가 중요한데, StepMaster의 정밀한 트래킹 덕분에 완벽한 포지션을 잡을 수 있게 되었습니다.',
    userName: '한무용',
    userRole: '발레리나'
  },
  {
    id: 'testimonial-13',
    iconUrl: 'https://placehold.co/100x100/E5FFFF/333333?text=격투기',
    title: '"격투기 기술 향상의 비결!"',
    body: 'MMA 훈련에 StepMaster를 활용하고 있어요. 펀치와 킥의 정확도가 눈에 띄게 좋아졌습니다. 경기 준비에 필수입니다.',
    userName: '강격투',
    userRole: 'MMA 파이터'
  },
  {
    id: 'testimonial-14',
    iconUrl: 'https://placehold.co/100x100/FFFFE5/333333?text=재활환자',
    title: '"재활 치료에 큰 도움이 됐어요"',
    body: '부상 후 재활 운동을 하고 있는데, StepMaster가 정확한 자세를 유지하도록 도와줘서 회복이 빨라졌어요. 물리치료사도 놀랍다고 하시네요.',
    userName: '송재활',
    userRole: '재활 환자'
  },
  {
    id: 'testimonial-15',
    iconUrl: 'https://placehold.co/100x100/E5E5FF/333333?text=게이머',
    title: '"운동도 게임처럼 재미있어요!"',
    body: '게임만 하다가 운동 부족이 심했는데, StepMaster는 게임하듯 재미있게 운동할 수 있어서 좋아요. 이제 매일 즐겁게 운동합니다.',
    userName: '윤게이머',
    userRole: '프로게이머'
  },
  {
    id: 'testimonial-16',
    iconUrl: 'https://placehold.co/100x100/FFC1C1/333333?text=교사',
    title: '"학생들 체육 교육에 활용하고 있어요"',
    body: '체육 교사로서 학생들에게 정확한 동작을 가르치는 게 어려웠는데, StepMaster 덕분에 훨씬 효과적으로 지도할 수 있게 되었습니다.',
    userName: '임교사',
    userRole: '체육 교사'
  },
  {
    id: 'testimonial-17',
    iconUrl: 'https://placehold.co/100x100/C1FFC1/333333?text=PT강사',
    title: '"PT 레슨의 질이 높아졌어요"',
    body: 'Personal Training 레슨에 StepMaster를 도입했더니, 회원들의 만족도가 크게 올랐습니다. 정확한 자세 교정이 가능해졌어요.',
    userName: '조트레이너',
    userRole: '퍼스널 트레이너'
  },
  {
    id: 'testimonial-18',
    iconUrl: 'https://placehold.co/100x100/C1C1FF/333333?text=필라테스',
    title: '"필라테스 동작의 정확도가 달라졌어요"',
    body: '필라테스는 정확한 자세가 생명인데, StepMaster가 실시간으로 교정해주니 효과가 배가 되었어요. 강사님도 칭찬하십니다.',
    userName: '장필라',
    userRole: '필라테스 수강생'
  },
  {
    id: 'testimonial-19',
    iconUrl: 'https://placehold.co/100x100/FFC1FF/333333?text=크로스핏',
    title: '"크로스핏 WOD가 더 안전해졌어요"',
    body: '고강도 운동이라 부상 위험이 있었는데, StepMaster가 정확한 폼을 유지하도록 도와줘서 안전하게 운동할 수 있게 되었습니다.',
    userName: '서크로스',
    userRole: '크로스핏 선수'
  },
  {
    id: 'testimonial-20',
    iconUrl: 'https://placehold.co/100x100/C1FFFF/333333?text=수영',
    title: '"육상 훈련도 중요하다는 걸 알았어요"',
    body: '수영 선수인데, 육상에서의 스트레칭과 근력 운동도 중요하더라구요. StepMaster로 효과적으로 보완 훈련을 하고 있습니다.',
    userName: '류수영',
    userRole: '수영 선수'
  },
  {
    id: 'testimonial-21',
    iconUrl: 'https://placehold.co/100x100/FFFFC1/333333?text=골프',
    title: '"골프 스윙이 교정되었어요"',
    body: '골프 레슨을 받아도 잘 고쳐지지 않던 스윙 자세가 StepMaster 덕분에 드디어 개선되었습니다. 스코어가 10타나 줄었어요!',
    userName: '김골프',
    userRole: '골프 동호인'
  },
  {
    id: 'testimonial-22',
    iconUrl: 'https://placehold.co/100x100/E5C1FF/333333?text=배드민턴',
    title: '"스매싱 자세가 완벽해졌어요"',
    body: '배드민턴 동호회에서 활동하는데, StepMaster로 스매싱 폼을 교정하니 파워가 훨씬 좋아졌습니다. 동호회 대회에서 우승했어요!',
    userName: '이배드',
    userRole: '배드민턴 동호인'
  },
  {
    id: 'testimonial-23',
    iconUrl: 'https://placehold.co/100x100/FFC1E5/333333?text=축구',
    title: '"슈팅 정확도가 높아졌어요"',
    body: '축구 유소년팀 코치로 있는데, 아이들에게 StepMaster로 정확한 슈팅 자세를 가르치니 골 성공률이 크게 올랐습니다.',
    userName: '박축구',
    userRole: '유소년 축구 코치'
  },
  {
    id: 'testimonial-24',
    iconUrl: 'https://placehold.co/100x100/C1FFE5/333333?text=농구',
    title: '"점프 슛의 정확도가 달라졌어요"',
    body: '농구 동아리에서 활동하는데, StepMaster로 슛 폼을 교정하니 성공률이 30%나 올랐습니다. 친구들도 모두 놀랐어요.',
    userName: '최농구',
    userRole: '대학생'
  },
  {
    id: 'testimonial-25',
    iconUrl: 'https://placehold.co/100x100/E5FFC1/333333?text=야구',
    title: '"타격 폼이 안정되었어요"',
    body: '야구 타격 폼이 항상 불안정했는데, StepMaster의 세밀한 분석 덕분에 안정적인 스윙을 만들 수 있었습니다. 타율이 올랐어요!',
    userName: '정야구',
    userRole: '아마추어 야구팀'
  },
  {
    id: 'testimonial-26',
    iconUrl: 'https://placehold.co/100x100/C1E5FF/333333?text=테니스',
    title: '"서브 파워가 강해졌어요"',
    body: '테니스 서브 동작을 StepMaster로 교정했더니, 구속이 20km/h나 빨라졌습니다. 동호회 친구들이 비결을 물어봐요.',
    userName: '한테니스',
    userRole: '테니스 동호인'
  },
  {
    id: 'testimonial-27',
    iconUrl: 'https://placehold.co/100x100/FFE5C1/333333?text=클라이밍',
    title: '"클라이밍 동작이 부드러워졌어요"',
    body: '암벽 등반 시 몸의 밸런스와 동작이 중요한데, StepMaster로 연습하니 훨씬 자연스럽고 효율적으로 등반할 수 있게 되었습니다.',
    userName: '신클라',
    userRole: '클라이밍 동호인'
  },
  {
    id: 'testimonial-28',
    iconUrl: 'https://placehold.co/100x100/E5D1FF/333333?text=복싱',
    title: '"펀치 스피드가 빨라졌어요"',
    body: '복싱 훈련에 StepMaster를 활용하고 있어요. 펀치의 정확도와 스피드가 모두 향상되어 경기에서 좋은 성적을 거두고 있습니다.',
    userName: '강복싱',
    userRole: '아마추어 복서'
  },
  {
    id: 'testimonial-29',
    iconUrl: 'https://placehold.co/100x100/D1E5FF/333333?text=유도',
    title: '"유도 기술의 정확도가 높아졌어요"',
    body: '유도는 정확한 자세와 타이밍이 중요한데, StepMaster로 기본기를 다지니 경기력이 크게 향상되었습니다. 단 승급도 했어요!',
    userName: '오유도',
    userRole: '유도 유단자'
  },
  {
    id: 'testimonial-30',
    iconUrl: 'https://placehold.co/100x100/FFD1E5/333333?text=검도',
    title: '"검도 자세가 완벽해졌어요"',
    body: '검도는 기본 자세가 정말 중요한데, StepMaster의 정밀한 피드백 덕분에 오랜 고민이었던 자세 문제를 해결할 수 있었습니다.',
    userName: '권검도',
    userRole: '검도 3단'
  }
];

/**
 * Firestore에서 Testimonials 데이터 로드
 * @param {Object} db - Firestore database instance
 * @returns {Promise<Object>} { cards: Array, visiblePageCount: number }
 */
export async function getTestimonials(db) {
  if (!db) {
    console.warn('Firestore DB not initialized. Using default data.');
    return {
      cards: DEFAULT_TESTIMONIALS,
      visiblePageCount: 3
    };
  }

  try {
    const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    const docRef = doc(db, 'settings', 'testimonials');
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        cards: data.cards || DEFAULT_TESTIMONIALS,
        visiblePageCount: data.visiblePageCount || 3
      };
    } else {
      return {
        cards: DEFAULT_TESTIMONIALS,
        visiblePageCount: 3
      };
    }
  } catch (error) {
    console.error('Error loading testimonials from Firestore:', error);
    return {
      cards: DEFAULT_TESTIMONIALS,
      visiblePageCount: 3
    };
  }
}

/**
 * Firestore에 Testimonials 데이터 저장 (관리자 페이지용)
 * @param {Object} db - Firestore database instance
 * @param {Array} cards - Testimonials cards array
 * @param {number} visiblePageCount - Number of visible pages
 * @returns {Promise<boolean>} Success status
 */
export async function saveTestimonials(db, cards, visiblePageCount) {
  if (!db) {
    throw new Error('Firestore DB not initialized');
  }

  try {
    const { doc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
    const docRef = doc(db, 'settings', 'testimonials');

    await setDoc(docRef, {
      cards: cards,
      visiblePageCount: visiblePageCount,
      updatedAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error('Error saving testimonials to Firestore:', error);
    throw error;
  }
}
