# 🚀 Installation Guide - StepMaster Sector Cards

## Prerequisites

- Node.js ≥ 18.0.0
- Next.js ≥ 14.0.0
- Tailwind CSS ≥ 3.0.0
- React ≥ 18.0.0

---

## Step 1: Install Dependencies

```bash
# Install Framer Motion for animations
npm install framer-motion

# or with yarn
yarn add framer-motion

# or with pnpm
pnpm add framer-motion
```

---

## Step 2: Configure Tailwind CSS

Update your `tailwind.config.js` to ensure all necessary utilities are available:

```js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // StepMaster brand yellow
        'stepmaster-yellow': '#FFD12A',
      },
      aspectRatio: {
        '16/9': '16 / 9',
      },
    },
  },
  plugins: [],
}
```

**Note**: The button color `#FFD12A` can be used directly in className using Tailwind's arbitrary value syntax: `bg-[#FFD12A]`, so the color extension is optional but recommended for consistency.

---

## Step 3: Copy Component Files

Copy the following files to your project:

```bash
# Core component
components/ui/SectorCard.tsx

# Grid layout component
components/sections/SectorCardsGrid.tsx

# Type definitions
types/sector.ts

# Example page (optional)
pages/example-sectors.tsx
```

---

## Step 4: Add Images

Place your 16:9 sector images in the following structure:

```
public/
└── images/
    └── sectors/
        ├── taekwondo.jpg  (1920x1080 or 1280x720)
        ├── taichi.jpg
        ├── yoga.jpg
        └── dance.jpg
```

### Image Specifications
- **Aspect Ratio**: 16:9
- **Recommended Size**: 1920x1080 or 1280x720
- **Format**: JPG, PNG, or WebP
- **File Size**: < 500KB (optimized)
- **Quality**: 80-85% for JPG

---

## Step 5: Verify Installation

### Test Individual Component

Create a test page:

```tsx
// pages/test-sector-card.tsx
import SectorCard from '../components/ui/SectorCard';

export default function TestPage() {
  return (
    <div className="container mx-auto p-8">
      <SectorCard
        imageSrc="/images/sectors/yoga.jpg"
        imageAlt="밝은 스튜디오에서 요가 포즈를 취하는 강사"
        title="요가"
        bullets={['바디 리셋 시리즈', '스트레칭 & 밸런스', '회복과 이완 루틴']}
        ctaLabel="요가 시작하기"
        ctaHref="/sectors/yoga"
      />
    </div>
  );
}
```

### Test Grid Layout

```tsx
// pages/test-grid.tsx
import SectorCardsGrid from '../components/sections/SectorCardsGrid';

export default function TestGridPage() {
  return <SectorCardsGrid />;
}
```

---

## Step 6: Run Development Server

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

Visit:
- Individual card test: http://localhost:3000/test-sector-card
- Grid layout test: http://localhost:3000/test-grid
- Full example: http://localhost:3000/example-sectors

---

## Integration Examples

### Add to Existing Landing Page

```tsx
// pages/index.tsx
import SectorCardsGrid from '@/components/sections/SectorCardsGrid';

export default function HomePage() {
  return (
    <main>
      {/* Your existing hero section */}
      <HeroSection />

      {/* Add sector cards */}
      <SectorCardsGrid />

      {/* Your existing footer */}
      <Footer />
    </main>
  );
}
```

### Use Individual Cards in Custom Layout

```tsx
import SectorCard from '@/components/ui/SectorCard';
import { SECTOR_MAPPING, SectorType } from '@/types/sector';

export default function CustomPage() {
  const taekwondo = SECTOR_MAPPING[SectorType.TAEKWONDO];
  const yoga = SECTOR_MAPPING[SectorType.YOGA];

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
      <SectorCard
        {...taekwondo}
        animationDelay={0}
      />
      <SectorCard
        {...yoga}
        animationDelay={0.1}
      />
    </div>
  );
}
```

---

## Troubleshooting

### Issue: "Module not found: Can't resolve 'framer-motion'"

**Solution**:
```bash
npm install framer-motion --save
# Then restart dev server
```

### Issue: Images not displaying

**Solution**:
1. Verify images are in `public/images/sectors/`
2. Check image paths in `types/sector.ts`
3. Ensure Next.js image optimization is enabled

### Issue: Tailwind classes not working

**Solution**:
1. Verify `tailwind.config.js` includes component paths
2. Restart dev server after config changes
3. Clear `.next` cache: `rm -rf .next`

### Issue: Animations not smooth

**Solution**:
1. Check Framer Motion version (requires ≥11.0)
2. Verify GPU acceleration: Use Chrome DevTools → Rendering → Paint flashing
3. Reduce animation complexity if on low-end devices

---

## Performance Checklist

After installation, verify:

- [ ] Next.js Image component is used (not `<img>`)
- [ ] Images are optimized and < 500KB each
- [ ] Framer Motion is code-split (lazy loaded)
- [ ] No layout shift during animation (CLS < 0.1)
- [ ] Lighthouse Performance score ≥ 90

---

## Next Steps

1. **Replace placeholder images** with your actual sector photos
2. **Customize content** in `types/sector.ts` if needed
3. **Test accessibility** using Lighthouse and screen readers
4. **Deploy** to production after verification

---

## Support

For issues or questions:
- Check `SECTOR_CARDS_README.md` for detailed documentation
- Review example page at `/example-sectors`
- Contact the development team

**Installation Version**: 1.0.0
**Compatible with**: Next.js 14+, React 18+, Tailwind CSS 3+
