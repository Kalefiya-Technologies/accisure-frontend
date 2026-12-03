# AcciSure Full UI Redesign

**Date:** 2026-12-03  
**Status:** Approved for planning (pending user review of this spec)  
**Scope:** Entire frontend product — public marketing, auth, and authenticated portal

## Goal

Rebuild AcciSure’s visual language so the product feels modern, premium, and human — combining editorial insurance branding, clear product/claim flow, and roadside reassurance — without conventional “AI SaaS” UI patterns.

## Non-goals

- New product features or flows
- API / role / permission contract changes
- Backend work
- Rewriting business logic in claims, repairs, operations, or admin beyond presentation

## Design direction

Hybrid of three moods:

1. **Editorial / premium insurance** — full-bleed photography, strong brand typography, sparse hero copy
2. **Operational / product-led** — claim journey and portal clarity over marketing fluff
3. **Warm / human roadside** — real incident-to-resolution atmosphere and calm reassurance

### Anti-patterns to remove

- Floating HUD / telemetry chips on hero media
- First-viewport stat strips and icon grids
- Purple glow / purple accent theming
- Sparkles and “AI Powered” badge spam
- Decorative card wrappers where open layout works
- Default Geist / Inter / Roboto look for brand moments

## Approach

**Design-system first**, delivered in phases:

1. Tokens + shared shells + UI kit
2. Public marketing pages
3. Auth pages
4. Portal pages (inherit kit; light layout polish)

## Visual system

### Color

| Token | Role | Direction |
| --- | --- | --- |
| Navy `#142344` | Brand / text / shell | Keep |
| Primary `#347FDF` | CTAs / links / focus | Keep |
| Page background | Atmosphere | Soft cool wash (not flat white, not cream) |
| Card / surface | Forms, tables, dialogs | Clean white / slight elevation only when interactive |
| Success | Verified / repair complete | Keep green family |
| Warning / error | Operational states only | Keep |
| Accent | Highlights | **Replace purple** with steel/teal secondary |

### Typography

- **Display (marketing headlines):** distinctive serif or semi-serif; brand-forward
- **UI / body:** modern sans distinct from Geist/Inter/Roboto (portal, forms, tables)
- **Mono:** claim IDs, codes, technical identifiers only

### Motion (intentional, limited)

1. Hero media entrance (fade / subtle ken-burns)
2. Section reveal on scroll (subtle)
3. CTA and nav hover transitions

No bounce, glow pulses, or decorative particle effects.

## Shared chrome

### Public header / footer

- Quieter header: strong logo mark, text links, one primary CTA
- Less pill-style “active” chrome
- Footer: editorial columns; no icon soup
- Brand name remains a primary identity signal in chrome

### Auth shell

- Full-bleed or split photo atmosphere using existing auth imagery
- Brand large on the visual side
- Form side: spacious, calm, new tokens/type
- Preserve existing validation and account flows

### App shell (portal)

- Refine sidebar + top bar hierarchy; reduce rounded decorative chrome
- Keep BrandLogo visible in shell
- Preserve dynamic nav / notifications / permission behavior
- Cards only for real interaction containers (filters, forms, dialogs)

## Page families

### Marketing — Home

First viewport is **one composition**:

- Full-bleed hero photography
- Hero-level **AcciSure** brand
- One headline, one supporting sentence, one CTA group
- No overlays, badges, or stats in the first viewport

Below fold (one job per section):

1. Claim journey as editorial timeline (not four icon cards)
2. Services as image + text bands (not badge card grid)
3. Human proof: garage photography + benefits as open list
4. Quiet closing CTA band

### Marketing — other public pages

Applies to: Services, How It Works, About, Contact, Terms, Privacy.

- Shared header/footer and type scale
- One purpose per section
- Photography or strong type as visual anchor
- Services: stacked feature bands
- How It Works: timeline language aligned with home
- Contact: form may use a contained interactive panel; surrounding layout stays open

### Auth pages

Login, Register, Forgot Password, Reset Password, Verify Email, Account Pending, 403.

- Visual + tone refresh only
- Same primary CTA language as marketing (“Get started” / “Sign in”)
- Tone down tech buzz where a plain phrase works

### Portal pages

Dashboard, Claims, Repairs, Operations, Admin Users, Profile (and related routes).

- Keep existing behavior and API wiring
- Restyle via updated UI kit + AppShell
- Dashboard: keep charts/filters functional; clearer operational layout; remove decorative AI clutter

## UI kit

Update shared components so pages inherit the system:

- `Button` / action controls
- Form controls
- `DataTable`, `Pagination`, `PageHeader`
- `StatusBadge`, empty/loading/alert states
- Confirm dialogs, toasts

Prefer token and component changes over one-off page CSS.

## Phased delivery

| Phase | Deliverable |
| --- | --- |
| 1 | `globals.css` tokens, fonts in root layout, PublicHeader/Footer, Auth shell, AppShell, core UI kit |
| 2 | Home + remaining public marketing pages |
| 3 | Auth pages |
| 4 | Portal page surfaces (dashboard, claims, repairs, operations, admin, profile) |

Each phase should leave the app buildable and navigable.

## Success criteria

- First viewport of Home reads as one branded composition, not a SaaS dashboard
- Purple accent and hero HUD overlays are gone
- Marketing, auth, and portal share one token/type system
- Existing auth, claims, repairs, and admin flows still work
- Desktop and mobile layouts remain usable

## Risks

- Large surface area — mitigate with phased delivery and kit-first inheritance
- Portal regressions — do not change data fetching or permission logic while restyling
- Font/loading impact — use `next/font` with clear display/UI split
