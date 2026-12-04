# AcciSure Staff CRM Phase 1 — Tokens, UI Kit, AppShell

> **For agentic workers:** Execute task-by-task. Spec: `docs/superpowers/specs/2026-12-04-accisure-staff-crm-design-system.md` (APPROVED). Preserve Modules 6–9 Rev3b behavior.

**Goal:** Land the frozen design-system tokens, restyle the shared UI kit, and update the staff AppShell/BrandLogo so CRM pages inherit the Abyssal Midnight system without changing routes, permissions, or InsuranceOps mutations.

**Architecture:** CSS variables + Tailwind `@theme` drive kit/shell; no new domains.

**Tech Stack:** Next.js 16, React 19, Tailwind 4, existing `app/components/ui` + `AppShell`.

## Global Constraints

- No Rev3b / InsuranceOps / route / permission changes
- Primary buttons = Heritage Navy + white text; Sovereign Gold brand-only
- Status = color + readable text
- Manrope UI; IBM Plex Mono for IDs (already loaded); Instrument Serif outside CRM chrome
- One token system (marketing can share tokens)

---

### Task 1: Design tokens

**Files:** `app/globals.css` (and layout only if needed)

- [x] Map tokens: midnight `#041322`, navy `#00385C`, gold `#E8B954`, cyan `#56C8E8`, mint `#2BB588`, porcelain `#FAFBFD`, white, border `#E2E8F0`, warning amber `#D97706`, keep error red family
- [x] Remap `--color-primary` → Heritage Navy; `--color-navy` / foreground → Abyssal/Heritage as appropriate; page → Porcelain; success → Mint; accent → Cyan; add border/gold/midnight utilities
- [x] Calm staff canvas (porcelain); keep light marketing atmosphere without old blue/teal blobs if conflicting
- [x] Commit: `Add Abyssal Midnight design tokens for staff CRM.`

### Task 2: UI kit restyle

**Files:** `app/components/ui/*` (Button, FormControls, StatusBadge, AlertBanner, PageHeader, DataTable, EmptyState, ConfirmDialog, LoadingState, styles.ts as needed)

- [x] Primary button navy/white; focus uses cyan companion; borders `#E2E8F0`
- [x] StatusBadge semantic tones + always visible text
- [x] Tables denser; panel/card borders consistent
- [x] Commit: `Restyle shared UI kit to AcciSure staff design tokens.`

### Task 3: Staff AppShell + BrandLogo

**Files:** `app/components/layout/AppShell.tsx`, `BrandLogo.tsx` (visual only)

- [x] Sidebar Abyssal Midnight; active Heritage Navy + cyan rail
- [x] Top bar white/porcelain + border
- [x] BrandLogo: Sovereign Gold on “Sure”
- [x] Commit: `Apply staff AppShell and brand chrome to design system.`

### Task 4: Verify

- [x] Focused tests for any broken class assumptions; `npm test` subset or full if fast; lint touched files
- [ ] Manual smoke: login → dashboard/customers shell colors

---

## Out of Phase 1

Dashboard KPI rewrite; Customers/Vehicles/Policies/Premiums page layout passes (Phase 2+).
