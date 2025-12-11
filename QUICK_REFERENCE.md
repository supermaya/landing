# ⚡ Quick Reference - StepMaster Sector Cards

## 📁 File Locations

```
components/ui/SectorCard.tsx              → Core card component
components/sections/SectorCardsGrid.tsx   → Grid with all 4 sectors
types/sector.ts                           → Type definitions & content
pages/example-sectors.tsx                 → Full page example
```

---

## 🎨 Design Tokens

| Element | Value | Usage |
|---------|-------|-------|
| **Brand Yellow** | `#FFD12A` | CTA buttons |
| **Aspect Ratio** | `16:9` | All sector images |
| **Border Radius** | `rounded-2xl` (1rem) | Image containers |
| **Shadow Default** | `shadow-md` | Card resting state |
| **Shadow Hover** | `shadow-xl` | Card hover state |
| **Image Scale** | `scale-[1.02]` | Hover effect |
| **Animation Duration** | `0.6s` | Fade-up entrance |
| **Stagger Delay** | `0.1s` | Between cards |

---

## 📱 Responsive Grid

```tsx
// Tailwind classes for responsive grid
grid grid-cols-1              // Mobile: 1 column
md:grid-cols-2                // Tablet: 2 columns (≥768px)
lg:grid-cols-4                // Desktop: 4 columns (≥1024px)
```

---

## 🔤 Typography Scale

| Element | Mobile | Desktop |
|---------|--------|---------|
| **Title** | `text-2xl` (24px) | `text-3xl` (30px) |
| **Bullets** | `text-base` (16px) | `text-lg` (18px) |
| **CTA** | `text-base` (16px) | `text-lg` (18px) |

---

## 📋 Sector Content (Copy-Paste Ready)

### Taekwondo
```tsx
{
  title: "태권도",
  bullets: ["품새/기본기", "속도 분석 및 자세 교정", "실시간 동작 인식"],
  ctaLabel: "태권도 시작하기",
  imageAlt: "도장에서 태권도 품새를 연습하는 강사와 수련생"
}
```

### Tai Chi
```tsx
{
  title: "태극권",
  bullets: ["기초 자세/기공 호흡", "8·16·24식 루틴", "균형/집중 훈련"],
  ctaLabel: "태극권 시작하기",
  imageAlt: "고요한 공간에서 태극권을 수행하는 강사"
}
```

### Yoga
```tsx
{
  title: "요가",
  bullets: ["바디 리셋 시리즈", "스트레칭 & 밸런스", "회복과 이완 루틴"],
  ctaLabel: "요가 시작하기",
  imageAlt: "밝은 스튜디오에서 요가 포즈를 취하는 강사"
}
```

### Dance
```tsx
{
  title: "댄스",
  bullets: ["K-POP/스트릿 기본기", "템포 분석/미러링", "루틴별 큐잉"],
  ctaLabel: "댄스 시작하기",
  imageAlt: "무대 조명 아래에서 단체로 춤을 추는 강사와 댄서들"
}
```

---

## 🚀 Common Usage Patterns

### Pattern 1: Full Grid (Most Common)
```tsx
import SectorCardsGrid from '@/components/sections/SectorCardsGrid';

<SectorCardsGrid />
```

### Pattern 2: Single Card
```tsx
import SectorCard from '@/components/ui/SectorCard';

<SectorCard
  imageSrc="/images/sectors/yoga.jpg"
  imageAlt="밝은 스튜디오에서 요가 포즈를 취하는 강사"
  title="요가"
  bullets={["바디 리셋 시리즈", "스트레칭 & 밸런스", "회복과 이완 루틴"]}
  ctaLabel="요가 시작하기"
  ctaHref="/sectors/yoga"
/>
```

### Pattern 3: Type-Safe with Enum
```tsx
import { SECTOR_MAPPING, SectorType } from '@/types/sector';
import SectorCard from '@/components/ui/SectorCard';

const sector = SECTOR_MAPPING[SectorType.YOGA];
<SectorCard {...sector} />
```

### Pattern 4: Custom Grid Layout
```tsx
<div className="grid grid-cols-1 gap-8 md:grid-cols-3">
  {[taekwondo, yoga, dance].map((sector, i) => (
    <SectorCard key={sector.id} {...sector} animationDelay={i * 0.1} />
  ))}
</div>
```

---

## 🎬 Animation Props

```tsx
animationDelay={0}      // No delay
animationDelay={0.1}    // 100ms delay
animationDelay={0.2}    // 200ms delay
// Use index * 0.1 for staggered effect
```

---

## ♿ Accessibility Checklist

✅ **Image Alt Text**: Descriptive and context-rich
✅ **Semantic HTML**: `<h3>` for titles, `<ul role="list">` for bullets
✅ **Focus Indicators**: `focus:ring-2 focus:ring-[#FFD12A]`
✅ **ARIA Labels**: `aria-label={title} - ${ctaLabel}`
✅ **Keyboard Navigation**: All interactive elements focusable
✅ **Color Contrast**: Passes WCAG AA (4.5:1)

---

## 🖼️ Image Specs

```
Aspect Ratio: 16:9
Dimensions:   1920x1080 (recommended) or 1280x720
Format:       JPG (80-85% quality) or WebP
Size:         < 500KB per image
Location:     public/images/sectors/*.jpg
```

---

## 🔧 Dependencies

```json
{
  "dependencies": {
    "framer-motion": "^11.0.0",
    "next": "^14.0.0",
    "react": "^18.0.0"
  }
}
```

Install:
```bash
npm install framer-motion
```

---

## 📊 Performance Targets

| Metric | Target |
|--------|--------|
| Lighthouse Performance | ≥ 90 |
| Lighthouse Accessibility | ≥ 95 |
| First Contentful Paint | < 1.8s |
| Largest Contentful Paint | < 2.5s |
| Cumulative Layout Shift | < 0.1 |

---

## 🐛 Quick Fixes

**Images not loading?**
```bash
# Check path
public/images/sectors/[sector-name].jpg

# Verify Next.js config
// next.config.js
images: { domains: [...] }
```

**Animation not working?**
```bash
npm install framer-motion
# Restart dev server
```

**Tailwind classes not applying?**
```bash
# Clear cache
rm -rf .next
npm run dev
```

**Button color wrong?**
```tsx
// Use arbitrary value syntax
bg-[#FFD12A]
// Not: bg-yellow-400 (different color)
```

---

## 📞 Support Commands

```bash
# Run example page
npm run dev
# Visit http://localhost:3000/example-sectors

# Check Tailwind config
npx tailwindcss --help

# Lighthouse audit
npx lighthouse http://localhost:3000 --view

# Bundle size analysis
npm run build
npm run analyze
```

---

## 🎯 Testing URLs

After installation:
- Individual Card: `/test-sector-card`
- Full Grid: `/test-grid`
- Complete Example: `/example-sectors`

---

## 📚 Full Documentation

For comprehensive guides, see:
- `SECTOR_CARDS_README.md` - Complete documentation
- `INSTALLATION.md` - Step-by-step setup
- `components/ui/SectorCard.tsx` - Inline code comments

---

**Version**: 1.0.0
**Last Updated**: 2025-11-15
**Quick Ref ID**: QR-SECTOR-CARDS-001
