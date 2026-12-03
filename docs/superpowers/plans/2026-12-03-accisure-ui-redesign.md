# AcciSure Full UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the entire AcciSure frontend (marketing, auth, portal) to a modern editorial/product/human visual system without conventional AI SaaS UI patterns.

**Architecture:** Design-system first — update tokens, fonts, shared shells, and UI kit, then restyle page families so most pages inherit the new look. Preserve all auth/API/permission behavior.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 4, `next/font` (Instrument Serif + Manrope), lucide-react, existing app components under `app/`.

## Global Constraints

- Keep navy `#142344` and primary `#347FDF`; replace purple accent with steel/teal `#2F7F8A`
- No hero overlays, first-viewport stats, or decorative card grids on marketing heroes
- Cards only for real interaction surfaces
- No new features or API contract changes
- Desktop + mobile must remain usable
- Spec: `docs/superpowers/specs/2026-12-03-accisure-ui-redesign-design.md`

---

### Task 1: Design tokens and fonts

**Files:**
- Modify: `app/globals.css`
- Modify: `app/layout.tsx`

- [ ] **Step 1:** Update CSS variables — page wash, accent teal, display/sans font vars, subtle motion keyframes
- [ ] **Step 2:** Switch root layout from Geist to Manrope (sans) + Instrument Serif (display)
- [ ] **Step 3:** Verify `npm run build` still typechecks fonts

---

### Task 2: Shared shells and brand

**Files:**
- Modify: `app/components/layout/BrandLogo.tsx`
- Modify: `app/components/layout/PublicHeader.tsx`
- Modify: `app/components/layout/PublicFooter.tsx`
- Modify: `app/components/auth/AuthPageShell.tsx`
- Modify: `app/components/layout/AppShell.tsx` (visual classes only)

- [ ] **Step 1:** Quieter public header/footer; brand-forward logo; remove status pill soup in footer
- [ ] **Step 2:** Auth shell — full-bleed atmosphere, less HUD framing, calmer form panel
- [ ] **Step 3:** AppShell — clearer hierarchy, less rounded chrome; keep nav/notification logic

---

### Task 3: UI kit token pass

**Files:**
- Modify: `app/components/ui/Button.tsx`
- Modify: `app/components/ui/FormControls.tsx`
- Modify: `app/components/ui/StatusBadge.tsx`
- Modify: `app/components/ui/PageHeader.tsx`
- Modify: `app/components/ui/DataTable.tsx` (classes only as needed)
- Grep/fix remaining `bg-accent` purple assumptions

- [ ] **Step 1:** Align radii/borders/focus to new system; accent variant uses teal
- [ ] **Step 2:** Soften page headers/tables/badges toward operational clarity

---

### Task 4: Marketing pages

**Files:**
- Modify: `app/page.tsx` (home — full rewrite per spec)
- Modify: `app/services/page.tsx`
- Modify: `app/how-it-works/page.tsx`
- Modify: `app/about/page.tsx`
- Modify: `app/contact/page.tsx`
- Modify: `app/terms/page.tsx`
- Modify: `app/privacy-policy/page.tsx`

- [ ] **Step 1:** Home — full-bleed hero, brand-level title, timeline, bands, human proof, quiet CTA
- [ ] **Step 2:** Remaining public pages — same type scale, open layouts, stacked bands

---

### Task 5: Auth pages

**Files:**
- Modify as needed for tone/classes: `app/login/page.tsx`, `app/register/page.tsx`, `app/forgot-password/page.tsx`, `app/reset-password/page.tsx`, `app/verify-email/page.tsx`, `app/account-pending/page.tsx`, `app/403/page.tsx`

- [ ] **Step 1:** Rely on AuthPageShell; trim buzzword copy; keep flows intact

---

### Task 6: Portal page surfaces

**Files:**
- Modify visual classes: `app/dashboard/page.tsx`, `app/claims/page.tsx`, `app/claims/new/page.tsx`, `app/repairs/page.tsx`, `app/operations/**`, `app/admin/users/page.tsx`, `app/profile/page.tsx`

- [ ] **Step 1:** Remove decorative AI clutter; keep data/API wiring
- [ ] **Step 2:** Ensure pages compose with updated AppShell + UI kit

---

### Task 7: Verify

- [ ] **Step 1:** Run `npm run build` and fix errors
- [ ] **Step 2:** Spot-check home, login, dashboard visually if server available
