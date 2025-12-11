/**
 * Type definitions for StepMaster sector data
 * Ensures type safety across all sector-related components
 */

export interface SectorContent {
  /** Unique identifier for the sector */
  id: string;
  /** Display title */
  title: string;
  /** Three key feature bullets */
  bullets: [string, string, string];
  /** Call-to-action button text */
  ctaLabel: string;
  /** URL path for sector page */
  ctaHref: string;
  /** Image path (16:9 aspect ratio) */
  imageSrc: string;
  /** Descriptive alt text for accessibility */
  imageAlt: string;
}

/**
 * Enum for sector types
 */
export enum SectorType {
  TAEKWONDO = 'taekwondo',
  TAICHI = 'taichi',
  YOGA = 'yoga',
  DANCE = 'dance',
}

/**
 * Complete sector mapping with all official content
 */
export const SECTOR_MAPPING: Record<SectorType, SectorContent> = {
  [SectorType.TAEKWONDO]: {
    id: 'taekwondo',
    title: '태권도',
    bullets: ['품새/기본기', '속도 분석 및 자세 교정', '실시간 동작 인식'],
    ctaLabel: '태권도 시작하기',
    ctaHref: '/sectors/taekwondo',
    imageSrc: '/images/sectors/taekwondo.jpg',
    imageAlt: '도장에서 태권도 품새를 연습하는 강사와 수련생',
  },
  [SectorType.TAICHI]: {
    id: 'taichi',
    title: '태극권',
    bullets: ['기초 자세/기공 호흡', '8·16·24식 루틴', '균형/집중 훈련'],
    ctaLabel: '태극권 시작하기',
    ctaHref: '/sectors/taichi',
    imageSrc: '/images/sectors/taichi.jpg',
    imageAlt: '고요한 공간에서 태극권을 수행하는 강사',
  },
  [SectorType.YOGA]: {
    id: 'yoga',
    title: '요가',
    bullets: ['바디 리셋 시리즈', '스트레칭 & 밸런스', '회복과 이완 루틴'],
    ctaLabel: '요가 시작하기',
    ctaHref: '/sectors/yoga',
    imageSrc: '/images/sectors/yoga.jpg',
    imageAlt: '밝은 스튜디오에서 요가 포즈를 취하는 강사',
  },
  [SectorType.DANCE]: {
    id: 'dance',
    title: '댄스',
    bullets: ['K-POP/스트릿 기본기', '템포 분석/미러링', '루틴별 큐잉'],
    ctaLabel: '댄스 시작하기',
    ctaHref: '/sectors/dance',
    imageSrc: '/images/sectors/dance.jpg',
    imageAlt: '무대 조명 아래에서 단체로 춤을 추는 강사와 댄서들',
  },
};
