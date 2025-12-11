# 🎨 Design Specification - StepMaster Sector Cards

## 📐 Component Anatomy

```
┌─────────────────────────────────────────┐
│                                         │
│         16:9 Image Container            │  ← rounded-2xl, shadow-md
│         (Full Width, Aspect 16:9)       │  ← Hover: scale-[1.02], shadow-xl
│                                         │
└─────────────────────────────────────────┘
             ↓ 24px gap (mt-6)
┌─────────────────────────────────────────┐
│             SECTOR TITLE                │  ← text-2xl md:text-3xl, font-bold
└─────────────────────────────────────────┘
             ↓ 16px gap (mb-4)
┌─────────────────────────────────────────┐
│  • Bullet Point One                     │  ← text-base md:text-lg
│  • Bullet Point Two                     │  ← 8px vertical spacing (space-y-2)
│  • Bullet Point Three                   │
└─────────────────────────────────────────┘
             ↓ 24px gap (mb-6)
┌─────────────────────────────────────────┐
│       [ CTA Button Label ]              │  ← bg-[#FFD12A], rounded-full
└─────────────────────────────────────────┘
```

---

## 📏 Spacing & Sizing

### Image Container
```css
width: 100%
aspect-ratio: 16 / 9
border-radius: 1rem           /* rounded-2xl */
box-shadow: 0 4px 6px rgba(0,0,0,0.1)  /* shadow-md */

/* Hover State */
transform: scale(1.02)
box-shadow: 0 20px 25px rgba(0,0,0,0.15)  /* shadow-xl */
transition: all 300ms
```

### Title
```css
margin-top: 1.5rem           /* mt-6, 24px */
margin-bottom: 1rem          /* mb-4, 16px */
font-size: 1.5rem            /* text-2xl, 24px (mobile) */
font-size: 1.875rem          /* text-3xl, 30px (desktop) */
font-weight: 700             /* font-bold */
color: #111827               /* gray-900 */
text-align: center
```

### Bullet List
```css
margin-bottom: 1.5rem        /* mb-6, 24px */

/* Individual bullets */
line-height: 1.75            /* text-base/lg default */
font-size: 1rem              /* text-base, 16px (mobile) */
font-size: 1.125rem          /* text-lg, 18px (desktop) */
color: #374151               /* gray-700 */
margin-bottom: 0.5rem        /* space-y-2, 8px */

/* Bullet indicator */
color: #FFD12A               /* StepMaster yellow */
margin-right: 0.5rem         /* mr-2, 8px */
```

### CTA Button
```css
padding: 0.75rem 2rem        /* py-3 px-8, 12px 32px (mobile) */
padding: 1rem 2.5rem         /* py-4 px-10, 16px 40px (desktop) */
background: #FFD12A
border-radius: 9999px        /* rounded-full */
font-size: 1rem              /* text-base, 16px (mobile) */
font-size: 1.125rem          /* text-lg, 18px (desktop) */
font-weight: 600             /* font-semibold */
box-shadow: 0 1px 2px rgba(0,0,0,0.05)  /* shadow-sm */

/* Hover State */
filter: brightness(0.95)
box-shadow: 0 4px 6px rgba(0,0,0,0.1)  /* shadow-md */
transition: all 200ms

/* Focus State */
outline: 2px solid #FFD12A
outline-offset: 2px
```

---

## 🎨 Color Palette

### Primary Colors
```css
--brand-yellow: #FFD12A      /* CTA buttons, bullet indicators */
--gray-900: #111827          /* Title text */
--gray-700: #374151          /* Body text, bullets */
--gray-100: #F3F4F6          /* Image loading background */
--white: #FFFFFF             /* Card background */
```

### State Colors
```css
--hover-brightness: 0.95     /* Button hover effect */
--focus-ring: #FFD12A        /* Focus outline color */
--shadow-light: rgba(0,0,0,0.1)   /* Default shadow */
--shadow-medium: rgba(0,0,0,0.15)  /* Hover shadow */
```

---

## 📱 Responsive Breakpoints

### Mobile (< 768px)
```css
.card-grid {
  grid-template-columns: 1fr;
  gap: 2rem;              /* gap-8, 32px */
  padding: 1rem;          /* px-4 */
}

.card-title {
  font-size: 1.5rem;      /* text-2xl, 24px */
}

.card-bullet {
  font-size: 1rem;        /* text-base, 16px */
}

.card-cta {
  padding: 0.75rem 2rem;  /* py-3 px-8 */
  font-size: 1rem;        /* text-base */
}
```

### Tablet (768px - 1023px)
```css
.card-grid {
  grid-template-columns: repeat(2, 1fr);
  gap: 2.5rem;            /* gap-10, 40px */
  padding: 1.5rem;        /* px-6 */
}

.card-title {
  font-size: 1.875rem;    /* text-3xl, 30px */
}

.card-bullet {
  font-size: 1.125rem;    /* text-lg, 18px */
}

.card-cta {
  padding: 1rem 2.5rem;   /* py-4 px-10 */
  font-size: 1.125rem;    /* text-lg */
}
```

### Desktop (≥ 1024px)
```css
.card-grid {
  grid-template-columns: repeat(4, 1fr);
  gap: 2rem;              /* gap-8, 32px */
  padding: 2rem;          /* px-8 */
}

.card-title {
  font-size: 1.875rem;    /* text-3xl, 30px */
}

.card-bullet {
  font-size: 1.125rem;    /* text-lg, 18px */
}

.card-cta {
  padding: 1rem 2.5rem;   /* py-4 px-10 */
  font-size: 1.125rem;    /* text-lg */
}
```

---

## 🎬 Animation Specifications

### Entrance Animation (Fade Up)
```javascript
// Framer Motion configuration
initial: {
  opacity: 0,
  y: 30                    // Start 30px below
}

animate: {
  opacity: 1,
  y: 0                     // End at natural position
}

transition: {
  duration: 0.6,           // 600ms total animation
  delay: index * 0.1,      // 100ms stagger per card
  ease: [0.22, 1, 0.36, 1] // Custom cubic-bezier easing
}
```

### Hover Animation (Image Scale)
```css
/* Default state */
transform: scale(1);
transition: transform 500ms cubic-bezier(0.22, 1, 0.36, 1);

/* Hover state */
transform: scale(1.02);  /* 2% growth */
```

### Hover Animation (Shadow)
```css
/* Default state */
box-shadow: 0 4px 6px rgba(0,0,0,0.1);
transition: box-shadow 300ms ease;

/* Hover state */
box-shadow: 0 20px 25px rgba(0,0,0,0.15);
```

### Button Hover
```css
/* Default state */
filter: brightness(1);
transition: all 200ms ease;

/* Hover state */
filter: brightness(0.95);  /* 5% darker */
box-shadow: 0 4px 6px rgba(0,0,0,0.1);
```

---

## 🖼️ Image Specifications

### Dimensions & Aspect Ratio
```
Aspect Ratio:    16:9 (mandatory)
Width:           1920px (recommended)
Height:          1080px (calculated from 16:9)
Alternative:     1280x720 (acceptable)
Minimum:         960x540 (not recommended)
```

### File Optimization
```
Format:          JPG (primary), WebP (modern browsers)
Quality:         80-85% for JPG
Compression:     TinyPNG or Squoosh
File Size:       < 500KB (target: 200-400KB)
Color Space:     sRGB
DPI:             72 (web standard)
```

### Next.js Image Props
```tsx
<Image
  src={imageSrc}
  alt={imageAlt}
  fill                    // Fill parent container
  className="object-cover"  // Maintain aspect, crop if needed
  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
  priority={false}        // Lazy load
  quality={85}            // 85% JPEG quality
/>
```

---

## ♿ Accessibility Specifications

### Color Contrast Ratios
```
Title (gray-900 on white):
  Ratio: 16.93:1 ✅ WCAG AAA

Bullet Text (gray-700 on white):
  Ratio: 9.88:1 ✅ WCAG AAA

CTA Button (gray-900 on #FFD12A):
  Ratio: 11.54:1 ✅ WCAG AAA
```

### Focus Indicators
```css
/* Keyboard focus state */
outline: 2px solid #FFD12A;
outline-offset: 2px;
border-radius: inherit;

/* Focus-visible only (modern) */
&:focus-visible {
  outline: 2px solid #FFD12A;
  outline-offset: 2px;
}
```

### Screen Reader Enhancements
```html
<!-- Enhanced ARIA labels -->
<a
  href="/sectors/yoga"
  aria-label="요가 - 요가 시작하기"
  role="link"
>
  요가 시작하기
</a>

<!-- Semantic list structure -->
<ul role="list" aria-label="요가 주요 기능">
  <li>바디 리셋 시리즈</li>
  <li>스트레칭 & 밸런스</li>
  <li>회복과 이완 루틴</li>
</ul>
```

---

## 📊 Grid Layout Specifications

### Mobile Layout (< 768px)
```
┌─────────────────────┐
│     Card 1          │
│  (Taekwondo)        │
└─────────────────────┘
       ↓ 32px gap
┌─────────────────────┐
│     Card 2          │
│    (Tai Chi)        │
└─────────────────────┘
       ↓ 32px gap
┌─────────────────────┐
│     Card 3          │
│      (Yoga)         │
└─────────────────────┘
       ↓ 32px gap
┌─────────────────────┐
│     Card 4          │
│     (Dance)         │
└─────────────────────┘
```

### Tablet Layout (768px - 1023px)
```
┌─────────────┐  ┌─────────────┐
│   Card 1    │  │   Card 2    │
│ (Taekwondo) │  │ (Tai Chi)   │
└─────────────┘  └─────────────┘
       ↓ 40px gap
┌─────────────┐  ┌─────────────┐
│   Card 3    │  │   Card 4    │
│   (Yoga)    │  │   (Dance)   │
└─────────────┘  └─────────────┘

Gap between columns: 40px
```

### Desktop Layout (≥ 1024px)
```
┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐
│Card 1│  │Card 2│  │Card 3│  │Card 4│
│ TKD  │  │ Tai  │  │ Yoga │  │Dance │
└──────┘  └──────┘  └──────┘  └──────┘

Gap between columns: 32px
Container max-width: 1280px (lg container)
Horizontal padding: 32px (px-8)
```

---

## 🎯 Component Hierarchy

```tsx
<SectorCard>                          // Main wrapper, flex column
  <motion.div>                        // Animation wrapper
    <div className="group">           // Hover group container

      {/* Image Section */}
      <div className="image-container"> // 16:9 container, rounded-2xl
        <div className="aspect-16/9">   // Aspect ratio wrapper
          <Image />                     // Next.js optimized image
        </div>
      </div>

      {/* Content Section */}
      <div className="content">         // Centered content wrapper
        <h3>Title</h3>                  // Sector title

        <ul role="list">                // Semantic bullet list
          <li>Bullet 1</li>
          <li>Bullet 2</li>
          <li>Bullet 3</li>
        </ul>

        <a className="cta-button">      // Call-to-action link
          CTA Label
        </a>
      </div>

    </div>
  </motion.div>
</SectorCard>
```

---

## 🔍 CSS Class Reference

```css
/* Container */
.group                                  // Hover state group
.flex .flex-col                         // Vertical flex layout

/* Image Container */
.relative .w-full                       // Full width, relative positioning
.overflow-hidden                        // Clip scaled image
.rounded-2xl                            // 1rem border radius
.bg-gray-100                            // Loading background
.shadow-md                              // Default shadow
.group-hover:shadow-xl                  // Hover shadow

/* Image */
.aspect-[16/9]                          // 16:9 aspect ratio
.object-cover                           // Cover container, crop if needed
.group-hover:scale-[1.02]               // 2% scale on hover
.transition-transform .duration-500     // 500ms smooth transition

/* Content Wrapper */
.mt-6 .flex .flex-col                   // 24px top margin, vertical layout
.items-center .text-center              // Center alignment

/* Title */
.mb-4                                   // 16px bottom margin
.text-2xl .md:text-3xl                  // Responsive font size
.font-bold                              // 700 weight
.text-gray-900                          // Dark gray color

/* Bullet List */
.mb-6 .space-y-2                        // 24px bottom, 8px between items
.text-base .md:text-lg                  // Responsive font size
.text-gray-700                          // Medium gray color

/* CTA Button */
.inline-flex .items-center              // Inline flex, centered
.justify-center                         // Center content
.rounded-full                           // Fully rounded corners
.bg-[#FFD12A]                           // Brand yellow background
.px-8 .py-3                             // Padding (mobile)
.md:px-10 .md:py-4                      // Padding (desktop)
.text-base .md:text-lg                  // Responsive font size
.font-semibold                          // 600 weight
.shadow-sm                              // Subtle shadow
.hover:brightness-95                    // 5% darker on hover
.hover:shadow-md                        // Elevated shadow on hover
.focus:outline-none                     // Remove default outline
.focus:ring-2                           // 2px focus ring
.focus:ring-[#FFD12A]                   // Brand yellow ring
.focus:ring-offset-2                    // 2px ring offset
```

---

## 📐 Measurement Summary

| Element | Mobile | Desktop | Unit |
|---------|--------|---------|------|
| **Card Gap** | 32px | 32px | gap-8 |
| **Image Radius** | 16px | 16px | rounded-2xl |
| **Title Size** | 24px | 30px | text-2xl/3xl |
| **Title Margin** | 24px 0 16px | 24px 0 16px | mt-6 mb-4 |
| **Bullet Size** | 16px | 18px | text-base/lg |
| **Bullet Spacing** | 8px | 8px | space-y-2 |
| **Bullet Margin** | 0 0 24px | 0 0 24px | mb-6 |
| **Button Padding** | 12px 32px | 16px 40px | py-3/4 px-8/10 |
| **Button Size** | 16px | 18px | text-base/lg |

---

## 🎨 Visual Examples

### Normal State
```
╔═══════════════════════════════╗
║                               ║
║      [16:9 Image]             ║  ← Shadow: md
║                               ║  ← Scale: 1.0
║                               ║
╚═══════════════════════════════╝
         Sector Title              ← 30px, bold
    • Feature One                  ← 18px, gray-700
    • Feature Two
    • Feature Three
  ┌────────────────────┐
  │  CTA Button Label  │           ← #FFD12A, brightness 1.0
  └────────────────────┘
```

### Hover State
```
╔═══════════════════════════════╗
║                               ║
║   [16:9 Image - Scaled]       ║  ← Shadow: xl ↑
║                               ║  ← Scale: 1.02 ↑
║                               ║
╚═══════════════════════════════╝
         Sector Title
    • Feature One
    • Feature Two
    • Feature Three
  ┌────────────────────┐
  │  CTA Button Label  │           ← brightness 0.95 ↓
  └────────────────────┘          ← Shadow: md ↑
```

---

**Spec Version**: 1.0.0
**Last Updated**: 2025-11-15
**Design System**: StepMaster UI v2
