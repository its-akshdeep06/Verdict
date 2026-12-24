# Verdict — Design System

## Direction
Sunlit editorial gallery (`#F6F6F3`, `#FDFDFB`, matte frame `#EBEBE6`) paired with **Optical Teal** (`#0D7A66` light / `#17B897` dark), `Clash Display` + `Satoshi` + `Azeret Mono`, tactile **9px layered Apple drop shadows**, **GSAP + ScrollTrigger** motion, and a monumental full-width `#111214` **`VERDICT`** polarity-flip footer.

## Brand & Motion
- **Logo:** Clean geometric Verdict balance-scale emblem (`src/components/ui/BrandMark.tsx`).
- **Intro Curtain (`src/components/motion/VerdictIntro.tsx`):** Snappy (~1.15s) GSAP reveal once per session on `/` with the Verdict mark and masked `VERDICT` letters. Clicking anywhere or pressing `Escape` skips silently. No visible skip or replay buttons.
- **Primitives:** `src/components/motion/SplitReveal.tsx` (`SplitText`-style masked word reveal) and `src/components/motion/Magnet.tsx` (`gsap.quickTo` pointer pull), both `prefers-reduced-motion` safe.
- **Footer:** Monumental `VERDICT` display wordmark scrubbed gently with `ScrollTrigger`.
