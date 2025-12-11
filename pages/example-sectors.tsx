/**
 * Example Sectors Page
 *
 * Demonstrates the unified 16:9 SectorCard layout
 * This page can be used as a reference or integrated into your main landing page
 *
 * Usage:
 * - Visit /example-sectors to see all four sector cards
 * - Copy SectorCardsGrid component into your landing page
 * - Or use individual SectorCard components with custom data
 */

import React from 'react';
import Head from 'next/head';
import SectorCardsGrid from '../components/sections/SectorCardsGrid';

export default function ExampleSectorsPage() {
  return (
    <>
      <Head>
        <title>StepMaster Sectors - Unified 16:9 Card Design</title>
        <meta
          name="description"
          content="태권도, 태극권, 요가, 댄스 - AI 기반 동작 분석 프로그램"
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <main className="min-h-screen bg-white">
        {/* Hero Section (Optional) */}
        <section className="bg-gradient-to-b from-gray-50 to-white py-12 md:py-16">
          <div className="container mx-auto px-4 text-center">
            <h1 className="mb-4 text-4xl font-bold text-gray-900 md:text-5xl lg:text-6xl">
              AI와 함께하는<br />새로운 학습 경험
            </h1>
            <p className="mx-auto max-w-3xl text-lg text-gray-600 md:text-xl">
              StepMaster는 실시간 동작 인식과 AI 분석으로
              <br className="hidden sm:inline" />
              당신의 운동을 한 단계 업그레이드합니다
            </p>
          </div>
        </section>

        {/* Sector Cards Grid */}
        <SectorCardsGrid />

        {/* Additional CTA Section (Optional) */}
        <section className="bg-gray-50 py-16 md:py-24">
          <div className="container mx-auto px-4 text-center">
            <h2 className="mb-6 text-3xl font-bold text-gray-900 md:text-4xl">
              지금 시작하세요
            </h2>
            <p className="mx-auto mb-8 max-w-2xl text-base text-gray-600 md:text-lg">
              무료 체험으로 StepMaster의 AI 코칭을 경험해보세요
            </p>
            <a
              href="/signup"
              className="inline-flex items-center justify-center rounded-full bg-[#FFD12A] px-10 py-4 text-lg font-semibold text-gray-900 shadow-md transition-all duration-200 hover:brightness-95 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#FFD12A] focus:ring-offset-2"
            >
              무료 체험 시작하기
            </a>
          </div>
        </section>
      </main>
    </>
  );
}
