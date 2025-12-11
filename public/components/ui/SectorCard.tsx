/**
 * SectorCard Component
 *
 * Unified 16:9 card design for StepMaster sector pages
 * Features:
 * - Full-width 16:9 image container with hover effects
 * - Centered content layout with title, bullets, and CTA
 * - Framer Motion scroll animations
 * - Fully responsive (mobile 1-col, tablet 2-col, desktop 4-col)
 * - WCAG AA accessibility compliant
 */

'use client';

import React, { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import Image from 'next/image';

export interface SectorCardProps {
  /** Path to the 16:9 image */
  imageSrc: string;
  /** Descriptive alt text for accessibility */
  imageAlt: string;
  /** Sector title (e.g., "태권도") */
  title: string;
  /** Array of 3 bullet points */
  bullets: [string, string, string];
  /** CTA button label */
  ctaLabel: string;
  /** CTA button destination URL */
  ctaHref: string;
  /** Optional animation delay for staggered effects */
  animationDelay?: number;
}

export const SectorCard: React.FC<SectorCardProps> = ({
  imageSrc,
  imageAlt,
  title,
  bullets,
  ctaLabel,
  ctaHref,
  animationDelay = 0,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(cardRef, {
    once: true,
    margin: '-50px',
  });

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 30 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
      transition={{
        duration: 0.6,
        delay: animationDelay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group flex flex-col"
    >
      {/* 16:9 Image Container */}
      <div className="relative w-full overflow-hidden rounded-2xl bg-gray-100 shadow-md transition-all duration-300 group-hover:shadow-xl">
        {/* Aspect ratio 16:9 wrapper */}
        <div className="relative aspect-[16/9] w-full">
          <Image
            src={imageSrc}
            alt={imageAlt}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            priority={false}
          />
        </div>
      </div>

      {/* Content Section - Centered below image */}
      <div className="mt-6 flex flex-col items-center text-center">
        {/* Title */}
        <h3 className="mb-4 text-2xl font-bold text-gray-900 md:text-3xl">
          {title}
        </h3>

        {/* Bullet Points */}
        <ul className="mb-6 space-y-2" role="list">
          {bullets.map((bullet, index) => (
            <li
              key={index}
              className="text-base text-gray-700 md:text-lg"
            >
              <span className="inline-block mr-2 text-[#FFD12A]" aria-hidden="true">
                •
              </span>
              {bullet}
            </li>
          ))}
        </ul>

        {/* CTA Button */}
        <a
          href={ctaHref}
          className="inline-flex items-center justify-center rounded-full bg-[#FFD12A] px-8 py-3 text-base font-semibold text-gray-900 shadow-sm transition-all duration-200 hover:brightness-95 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#FFD12A] focus:ring-offset-2 md:px-10 md:py-4 md:text-lg"
          aria-label={`${title} - ${ctaLabel}`}
        >
          {ctaLabel}
        </a>
      </div>
    </motion.div>
  );
};

export default SectorCard;
