/**
 * SectorCardsGrid Component
 *
 * Example usage of SectorCard component with all four StepMaster sectors
 * Displays cards in a responsive grid:
 * - Mobile: 1 column
 * - Tablet (md): 2 columns
 * - Desktop (lg): 4 columns
 *
 * Uses the official sector content mapping table
 */

'use client';

import React from 'react';
import SectorCard, { SectorCardProps } from '../ui/SectorCard';

// ──────────────────────────────
// 📋 SECTOR CONTENT MAPPING
// ──────────────────────────────
const SECTOR_DATA: Omit<SectorCardProps, 'animationDelay'>[] = [
  {
    imageSrc: '/images/sectors/taekwondo.jpg',
    imageAlt: '도장에서 태권도 품새를 연습하는 강사와 수련생',
    title: '태권도',
    bullets: ['품새/기본기', '속도 분석 및 자세 교정', '실시간 동작 인식'],
    ctaLabel: '태권도 시작하기',
    ctaHref: '/sectors/taekwondo',
  },
  {
    imageSrc: '/images/sectors/taichi.jpg',
    imageAlt: '고요한 공간에서 태극권을 수행하는 강사',
    title: '태극권',
    bullets: ['기초 자세/기공 호흡', '8·16·24식 루틴', '균형/집중 훈련'],
    ctaLabel: '태극권 시작하기',
    ctaHref: '/sectors/taichi',
  },
  {
    imageSrc: '/images/sectors/yoga.jpg',
    imageAlt: '밝은 스튜디오에서 요가 포즈를 취하는 강사',
    title: '요가',
    bullets: ['바디 리셋 시리즈', '스트레칭 & 밸런스', '회복과 이완 루틴'],
    ctaLabel: '요가 시작하기',
    ctaHref: '/sectors/yoga',
  },
  {
    imageSrc: '/images/sectors/dance.jpg',
    imageAlt: '무대 조명 아래에서 단체로 춤을 추는 강사와 댄서들',
    title: '댄스',
    bullets: ['K-POP/스트릿 기본기', '템포 분석/미러링', '루틴별 큐잉'],
    ctaLabel: '댄스 시작하기',
    ctaHref: '/sectors/dance',
  },
];

export const SectorCardsGrid: React.FC = () => {
  return (
    <section className="w-full bg-white py-16 md:py-24 lg:py-32">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Optional Section Header */}
        <div className="mb-12 text-center md:mb-16">
          <h2 className="mb-4 text-3xl font-bold text-gray-900 md:text-4xl lg:text-5xl">
            StepMaster 프로그램
          </h2>
          <p className="mx-auto max-w-2xl text-base text-gray-600 md:text-lg lg:text-xl">
            AI 기반 동작 분석으로 당신의 목표를 달성하세요
          </p>
        </div>

        {/* Responsive Grid: 1-col mobile, 2-col tablet, 4-col desktop */}
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-10 lg:grid-cols-4 lg:gap-8">
          {SECTOR_DATA.map((sector, index) => (
            <SectorCard
              key={sector.title}
              {...sector}
              animationDelay={index * 0.1}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default SectorCardsGrid;
