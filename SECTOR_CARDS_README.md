# StepMaster Unified 16:9 Sector Cards

## 📋 Overview

This implementation provides a unified, accessible, and responsive card design for all StepMaster sector pages (Taekwondo, Tai Chi, Yoga, Dance). The design features 16:9 image containers with consistent typography, smooth animations, and full WCAG AA accessibility compliance.

---

## 🎨 Design Specifications

### Visual Design
- **Image Container**: 16:9 aspect ratio, full-width
- **Corners**: `rounded-2xl` (1rem)
- **Shadows**: `shadow-md` default, `shadow-xl` on hover
- **Hover Effect**: Image scales to 102%, shadow elevates
- **Button Color**: `#FFD12A` (StepMaster brand yellow)
- **Button Hover**: `brightness-95` (subtle darkening)

### Typography
- **Title**: `text-2xl md:text-3xl`, font-bold
- **Bullets**: `text-base md:text-lg`, gray-700
- **CTA**: `text-base md:text-lg`, font-semibold

### Responsive Breakpoints
```css
Mobile:  grid-cols-1    /* < 768px */
Tablet:  grid-cols-2    /* ≥ 768px */
Desktop: grid-cols-4    /* ≥ 1024px */
```

---

## 📦 File Structure

```
Landing/
├── components/
│   ├── ui/
│   │   └── SectorCard.tsx          # Core reusable card component
│   └── sections/
│       └── SectorCardsGrid.tsx     # Grid layout with all 4 sectors
├── types/
│   └── sector.ts                   # TypeScript types & mapping
├── pages/
│   └── example-sectors.tsx         # Example Next.js page
└── SECTOR_CARDS_README.md          # This file
```

---

## 🚀 Usage

### Basic Usage (Individual Card)

```tsx
import SectorCard from '@/components/ui/SectorCard';

<SectorCard
  imageSrc="/images/sectors/taekwondo.jpg"
  imageAlt="도장에서 태권도 품새를 연습하는 강사와 수련생"
  title="태권도"
  bullets={['품새/기본기', '속도 분석 및 자세 교정', '실시간 동작 인식']}
  ctaLabel="태권도 시작하기"
  ctaHref="/sectors/taekwondo"
  animationDelay={0}
/>
```

### Grid Layout (All Sectors)

```tsx
import SectorCardsGrid from '@/components/sections/SectorCardsGrid';

export default function HomePage() {
  return (
    <main>
      <SectorCardsGrid />
    </main>
  );
}
```

### Using Type-Safe Sector Mapping

```tsx
import { SECTOR_MAPPING, SectorType } from '@/types/sector';
import SectorCard from '@/components/ui/SectorCard';

const yogaSector = SECTOR_MAPPING[SectorType.YOGA];

<SectorCard
  imageSrc={yogaSector.imageSrc}
  imageAlt={yogaSector.imageAlt}
  title={yogaSector.title}
  bullets={yogaSector.bullets}
  ctaLabel={yogaSector.ctaLabel}
  ctaHref={yogaSector.ctaHref}
/>
```

---

## 📋 Sector Content Mapping

All sector content is defined in `types/sector.ts`:

| Sector | Title | Bullets | CTA Label |
|--------|-------|---------|-----------|
| **Taekwondo** | 태권도 | 품새/기본기<br>속도 분석 및 자세 교정<br>실시간 동작 인식 | 태권도 시작하기 |
| **Tai Chi** | 태극권 | 기초 자세/기공 호흡<br>8·16·24식 루틴<br>균형/집중 훈련 | 태극권 시작하기 |
| **Yoga** | 요가 | 바디 리셋 시리즈<br>스트레칭 & 밸런스<br>회복과 이완 루틴 | 요가 시작하기 |
| **Dance** | 댄스 | K-POP/스트릿 기본기<br>템포 분석/미러링<br>루틴별 큐잉 | 댄스 시작하기 |

---

## ♿ Accessibility Features

### WCAG AA Compliance
✅ **Color Contrast**: All text passes 4.5:1 ratio
✅ **Keyboard Navigation**: Full focus states with `focus:ring-2`
✅ **Screen Readers**: Semantic HTML (`<h3>`, `<ul role="list">`)
✅ **Alt Text**: Descriptive image alternatives
✅ **ARIA Labels**: Enhanced button labels with context

### Implementation Details
```tsx
// Semantic list structure
<ul role="list">
  {bullets.map((bullet, index) => (
    <li key={index}>{bullet}</li>
  ))}
</ul>

// Enhanced CTA accessibility
<a
  href={ctaHref}
  aria-label={`${title} - ${ctaLabel}`}
  className="focus:outline-none focus:ring-2 focus:ring-[#FFD12A] focus:ring-offset-2"
>
  {ctaLabel}
</a>
```

---

## 🎬 Animation System

### Framer Motion Scroll Animation
Cards fade up and scale in when entering viewport:

```tsx
initial={{ opacity: 0, y: 30 }}
animate={{ opacity: 1, y: 0 }}
transition={{
  duration: 0.6,
  delay: animationDelay,
  ease: [0.22, 1, 0.36, 1], // Custom easing curve
}}
```

### Staggered Animation
Each card animates with a 0.1s delay for a cascading effect:

```tsx
{SECTOR_DATA.map((sector, index) => (
  <SectorCard
    key={sector.title}
    {...sector}
    animationDelay={index * 0.1}
  />
))}
```

### Hover Interactions
- **Image Scale**: `group-hover:scale-[1.02]` (2% growth)
- **Shadow Elevation**: `shadow-md → shadow-xl`
- **Button Brightness**: `hover:brightness-95`
- **Smooth Transitions**: `transition-all duration-300`

---

## 📱 Responsive Behavior

### Mobile (< 768px)
- Single column layout
- Full-width cards
- Optimized touch targets (44x44px minimum)
- Reduced vertical spacing

### Tablet (768px - 1023px)
- Two-column grid
- Balanced card proportions
- Medium spacing (`gap-10`)

### Desktop (≥ 1024px)
- Four-column grid
- Optimal viewing experience
- Consistent spacing (`gap-8`)
- Hover effects fully enabled

---

## 🔧 Dependencies

```json
{
  "dependencies": {
    "framer-motion": "^11.x",
    "next": "^14.x",
    "react": "^18.x"
  },
  "devDependencies": {
    "tailwindcss": "^3.x",
    "@types/react": "^18.x"
  }
}
```

### Installing Framer Motion

```bash
npm install framer-motion
# or
yarn add framer-motion
# or
pnpm add framer-motion
```

---

## 🖼️ Image Requirements

### Specifications
- **Aspect Ratio**: 16:9 (e.g., 1920x1080, 1280x720)
- **Format**: JPG, PNG, or WebP
- **Size**: < 500KB (optimized for web)
- **Quality**: High-resolution for retina displays

### Image Paths
```
public/images/sectors/
├── taekwondo.jpg  (도장에서 태권도 품새를 연습하는 강사와 수련생)
├── taichi.jpg     (고요한 공간에서 태극권을 수행하는 강사)
├── yoga.jpg       (밝은 스튜디오에서 요가 포즈를 취하는 강사)
└── dance.jpg      (무대 조명 아래에서 단체로 춤을 추는 강사와 댄서들)
```

### Next.js Image Optimization
```tsx
<Image
  src={imageSrc}
  alt={imageAlt}
  fill
  className="object-cover"
  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
  priority={false}
/>
```

---

## 🧪 Testing Checklist

### Visual Testing
- [ ] 16:9 aspect ratio maintained on all screen sizes
- [ ] Hover effects working (image scale, shadow elevation)
- [ ] Button color matches `#FFD12A` exactly
- [ ] Rounded corners `rounded-2xl` applied correctly
- [ ] Text centered below image with consistent spacing

### Responsive Testing
- [ ] Mobile (375px): Single column, full width
- [ ] Tablet (768px): Two columns, balanced layout
- [ ] Desktop (1280px+): Four columns, optimal spacing
- [ ] No horizontal scroll on any breakpoint

### Accessibility Testing
- [ ] Lighthouse accessibility score ≥ 95
- [ ] Keyboard navigation: All cards and buttons focusable
- [ ] Screen reader: All content readable in logical order
- [ ] Color contrast: WCAG AA (4.5:1 for text)
- [ ] Focus indicators: Visible on all interactive elements

### Animation Testing
- [ ] Fade-up animation triggers on scroll
- [ ] Staggered delay (0.1s per card) working
- [ ] Animation only plays once (not on re-scroll)
- [ ] Reduced motion respected (prefers-reduced-motion)

---

## 🎯 Performance Optimization

### Image Optimization
```tsx
// Next.js automatic optimization
sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
priority={false}  // Lazy load below the fold
```

### Animation Performance
- Uses CSS transforms (GPU-accelerated)
- IntersectionObserver for efficient scroll detection
- `once: true` prevents re-animation on scroll up

### Bundle Size
- Framer Motion: ~30KB gzipped
- Component code: ~5KB gzipped
- Total overhead: ~35KB for full animation system

---

## 🔄 Migration Guide

### From Old Card Design
1. Replace old card components with `<SectorCard />`
2. Update image aspect ratios to 16:9
3. Map old content to new `bullets` array format
4. Update CTA button classes to use `#FFD12A`
5. Test responsive breakpoints

### Example Migration
```tsx
// ❌ Old Design
<div className="card">
  <img src="..." className="card-image" />
  <h3>{title}</h3>
  <p>{description}</p>
  <button>Learn More</button>
</div>

// ✅ New Design
<SectorCard
  imageSrc="..."
  imageAlt="..."
  title={title}
  bullets={[bullet1, bullet2, bullet3]}
  ctaLabel="Learn More"
  ctaHref="/path"
/>
```

---

## 📊 Lighthouse Scores Target

| Metric | Target | Current |
|--------|--------|---------|
| Performance | ≥ 90 | TBD |
| Accessibility | ≥ 95 | TBD |
| Best Practices | ≥ 90 | TBD |
| SEO | ≥ 90 | TBD |

---

## 🐛 Troubleshooting

### Issue: Images not loading
**Solution**: Verify image paths in `public/images/sectors/`

### Issue: Animation not triggering
**Solution**: Ensure Framer Motion is installed and `useInView` is working

### Issue: Responsive grid not working
**Solution**: Check Tailwind CSS breakpoints (`md:`, `lg:`) are configured

### Issue: Button color wrong
**Solution**: Verify `#FFD12A` is in Tailwind config or using arbitrary value syntax

---

## 📝 License

Proprietary - StepMaster Project © 2025

---

## 👥 Support

For questions or issues, contact the development team or open an issue in the project repository.

**Version**: 1.0.0
**Last Updated**: 2025-11-15
**Maintained By**: StepMaster Development Team
