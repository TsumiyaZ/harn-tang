---
name: Oceanic Ledger
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#434655'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#737686'
  outline-variant: '#c3c6d7'
  surface-tint: '#0053db'
  primary: '#004ac6'
  on-primary: '#ffffff'
  primary-container: '#2563eb'
  on-primary-container: '#eeefff'
  inverse-primary: '#b4c5ff'
  secondary: '#585f67'
  on-secondary: '#ffffff'
  secondary-container: '#dce3ec'
  on-secondary-container: '#5e656d'
  tertiary: '#006242'
  on-tertiary: '#ffffff'
  tertiary-container: '#007d55'
  on-tertiary-container: '#bdffdb'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b4c5ff'
  on-primary-fixed: '#00174b'
  on-primary-fixed-variant: '#003ea8'
  secondary-fixed: '#dce3ec'
  secondary-fixed-dim: '#c0c7d0'
  on-secondary-fixed: '#151c23'
  on-secondary-fixed-variant: '#40484f'
  tertiary-fixed: '#6ffbbe'
  tertiary-fixed-dim: '#4edea3'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
  ocean-blue-light: '#3B82F6'
  owed-to-you: '#10B981'
  you-owe: '#EF4444'
  surface-card: '#F8FAFC'
  border-subtle: '#E2E8F0'
  text-primary: '#0F172A'
typography:
  display-lg:
    fontFamily: Noto Sans Thai, Inter, sans-serif
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Noto Sans Thai, Inter, sans-serif
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Noto Sans Thai, Inter, sans-serif
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Noto Sans Thai, Inter, sans-serif
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  headline-sm:
    fontFamily: Noto Sans Thai, Inter, sans-serif
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  title-md:
    fontFamily: Noto Sans Thai, Inter, sans-serif
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Noto Sans Thai, Inter, sans-serif
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Noto Sans Thai, Inter, sans-serif
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-lg:
    fontFamily: Inter, Noto Sans Thai, sans-serif
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Inter, Noto Sans Thai, sans-serif
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  label-sm:
    fontFamily: Inter, Noto Sans Thai, sans-serif
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system embodies **Minimalism** paired with **Corporate / Modern** clarity, tailored for a mobile-first Thai group bill-splitting and debt-tracking experience. 

* **Brand Personality:** Effortless, transparent, friendly, and trustworthy. It removes the social friction and awkwardness of splitting bills among friends, roommates, and travel companions.
* **Target Audience:** Digitally native Thai young adults, university students, and young professionals managing shared expenses (e.g., shabu dinners, road trips, dorm utilities) on mobile devices and desktop browsers.
* **Emotional Response:** Immediate financial clarity and relief. Users should feel confident that every baht is accounted for accurately without cognitive overload.
* **Visual Direction:** Crisp white canvases, generous breathing room, cool-tinted card surfaces, and restrained use of color—reserving vibrant ocean blue for primary actions and semantic emerald/coral strictly for debt directionality.

## Colors

The palette is built on a high-legibility light mode foundation that keeps financial figures unmistakable at a glance.

* **Primary (`#2563EB` to `#3B82F6`):** A medium-soft ocean blue used for primary CTAs, active navigation states, and as a subtle diagonal gradient (`135deg, #2563EB 0%, #3B82F6 100%`) on hero balance cards.
* **Secondary (`#EFF6FF`):** Light sky-blue reserved for active selection highlights, selected member chips, and subtle informational banners.
* **Semantic Debt Indicators:**
  * **Owed to You (`#10B981`):** Emerald green used exclusively for positive net balances and incoming settlement amounts.
  * **You Owe (`#EF4444`):** Soft coral red used exclusively for outstanding debts and outgoing payment prompts.
* **Neutrals & Surfaces:**
  * **Canvas (`#FFFFFF`):** Crisp white main background for maximum contrast.
  * **Card Surface (`#F8FAFC`):** Soft cool-tinted surface for grouped content, receipt items, and dashboard summaries.
  * **Borders (`#E2E8F0`):** Subtle `1px` structural dividers and card outlines.
  * **Typography (`#0F172A` / `#64748B`):** Deep slate for primary headings and currency amounts; muted slate for secondary labels, timestamps, and metadata.

## Typography

The system pairs **Noto Sans Thai** for Thai script legibility with **Inter** for crisp Latin characters, UI labels, and numerical precision.

* **Thai Script & Line Height:** Thai diacritics and tone marks require generous vertical breathing room. Body and headline styles maintain a `1.4x–1.5x` line-height ratio to prevent vertical clipping.
* **Tabular Numerals:** All currency amounts (e.g., `฿1,250.00`), receipt item prices, and split calculations must apply `font-variant-numeric: tabular-nums` so columns of numbers align cleanly.
* **Mobile Scaling:** Hero balance figures use `display-lg-mobile` (`28px`) on viewports below `640px` and scale to `display-lg` (`36px`) on tablet and desktop.

## Layout & Spacing

This design system uses a **mobile-first fluid grid** that prioritizes thumb-friendly ergonomics and generous whitespace.

* **Grid Structure:**
  * **Mobile (`< 640px`):** 4-column fluid grid with `1rem` (`16px`) outer margins and `1rem` (`16px`) gutters.
  * **Tablet (`640px – 1024px`):** 8-column fluid grid with `1.5rem` (`24px`) outer margins and `1rem` (`16px`) gutters.
  * **Desktop (`> 1024px`):** 12-column fluid grid centered within a `1024px` maximum container width to prevent overly wide receipt and debt lists.
* **Touch Targets:** Every interactive element—including buttons, member selection chips, and receipt item checkboxes—must maintain a minimum `44px × 44px` hit area.
* **Rhythm:** Use `space-md` (`16px`) for internal card padding and `space-lg` (`24px`) between distinct vertical sections (e.g., between the hero balance card and the recent bills list).

## Elevation & Depth

Visual hierarchy is achieved through **low-contrast outlines** paired with **soft ambient shadows**, keeping the interface light and uncluttered.

* **Resting Surfaces:** Standard cards and list containers sit flat on the `#FFFFFF` canvas using a `#F8FAFC` fill and a crisp `1px solid #E2E8F0` border, with zero drop shadow.
* **Hero & Interactive Elevation:** Primary balance cards and floating action buttons (such as "+ Add Expense / Scan Bill") use a soft, cool-tinted ambient shadow (`0 4px 12px rgba(15, 23, 42, 0.06)`) to lift them subtly above the scroll plane.
* **Modals & Bottom Sheets:** Payment QR sheets and receipt review drawers use a slightly deeper ambient shadow (`0 12px 32px rgba(15, 23, 42, 0.12)`) backed by a `rgba(15, 23, 42, 0.4)` scrim.

## Shapes

The shape language is **Rounded**, balancing approachable friendliness with clean geometric structure.

* **Cards & Containers (`16px` / `1rem`):** Dashboard summary cards, group cards, and receipt item containers use `16px` border-radius (`rounded-lg`).
* **Buttons & Chips (`12px` / `0.75rem`):** Primary CTAs, secondary buttons, input fields, and member/split-mode chips use `12px` border-radius for a tactile, cohesive feel.
* **Avatars & Badges:** Member profile avatars and notification dots use full circular rounding (`9999px`).

## Components

All components adhere to the `44px` minimum touch target rule, `1px` subtle borders, and `Noto Sans Thai` / `Inter` typography.

* **Buttons:**
  * *Primary CTA:* `12px` radius, `48px` height, `#2563EB` to `#3B82F6` gradient fill, `#FFFFFF` bold label. Used for "+ เพิ่มค่าใช้จ่าย / สแกนบิล" and "บันทึกบิล".
  * *Secondary / Ghost:* `12px` radius, `44px` height, `#FFFFFF` fill with `1px solid #E2E8F0` border and `#0F172A` text.
* **Chips:**
  * `12px` radius, `36px` visual height (with `44px` touch wrapper). Unselected chips use `#F8FAFC` with `#E2E8F0` border; selected chips (e.g., active split mode or selected group member) use `#EFF6FF` background with `#2563EB` text and border.
* **Cards:**
  * *Standard Card:* `16px` radius, `#F8FAFC` background, `1px solid #E2E8F0` border, `16px` internal padding.
  * *Hero Balance Card:* `16px` radius, `#2563EB` to `#3B82F6` gradient, `#FFFFFF` text, displaying net group balance with `tabular-nums`.
* **Lists (Debt & Receipt Items):**
  * Clean vertical stacks separated by `1px solid #E2E8F0` dividers. Each row pairs a left-aligned title/member avatar with a right-aligned, color-coded currency figure (`#10B981` for owed to you, `#EF4444` for you owe).
* **Checkboxes & Radio Buttons:**
  * Wrapped in a `44px × 44px` touch target. Active states fill with `#2563EB` and a crisp white checkmark.
* **Input Fields:**
  * `48px` height, `12px` radius, `#FFFFFF` background, `1px solid #E2E8F0` border, transitioning to a `2px solid #2563EB` focus ring.
* **Product-Specific Patterns:**
  * *AI Receipt Scanner:* Full-bleed camera/upload frame with high-contrast corner guides, transitioning into an editable list of extracted items where users tap member avatar chips to assign each dish.
  * *PromptPay Settle-Up Sheet:* Bottom sheet featuring a centered dynamic Thai PromptPay QR code, one-tap "คัดลอกเลขบัญชี" (Copy Account) button, and a dashed-border slip upload dropzone.