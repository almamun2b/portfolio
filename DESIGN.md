---
name: Md Abdul Mamun — Portfolio
description: A two-hue night console for a full-stack engineer (active palette violet → indigo); dark by default, glass panels, pill controls, two colours and two-stop gradients only.
colors:
  night-ground: "#09070f"
  night-text: "#f5f3ff"
  night-card-solid: "#110d1c"
  night-popover: "#140f21"
  signal-primary: "#8b5cf6"
  primary-strong: "#c4b5fd"
  signal-secondary: "#818cf8"
  secondary-strong: "#a5b4fc"
  muted-text: "rgb(245 243 255 / 0.64)"
  primary-wash: "rgb(139 92 246 / 0.08)"
  glass-card: "rgb(255 255 255 / 0.035)"
  hairline-primary: "rgb(139 92 246 / 0.14)"
  hairline-primary-strong: "rgb(139 92 246 / 0.3)"
  hairline-primary-glow: "rgb(139 92 246 / 0.55)"
  input-stroke: "rgb(167 139 250 / 0.55)"
  success-green: "#34d399"
  error-rose: "#fb7185"
  button-stop-from: "#7c3aed"
  button-stop-to: "#4f46e5"
  day-ground: "#f8f6fd"
  day-ink: "#140b24"
  day-primary: "#6d28d9"
  day-primary-strong: "#5b21b6"
  day-secondary: "#6366f1"
  day-secondary-strong: "#4338ca"
  day-display-start: "#2e1065"
  day-muted-ink: "rgb(20 11 36 / 0.7)"
  day-success: "#03543f"
  day-error: "#be123c"
  whatsapp-green: "#25d366"
typography:
  display:
    fontFamily: "Space Grotesk, Inter, ui-sans-serif, sans-serif"
    fontSize: "clamp(2.6rem, 6.4vw, 4.75rem)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Space Grotesk, Inter, ui-sans-serif, sans-serif"
    fontSize: "clamp(2.25rem, 5.5vw, 4rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  headline-section:
    fontFamily: "Space Grotesk, Inter, ui-sans-serif, sans-serif"
    fontSize: "clamp(1.85rem, 4vw, 3rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Space Grotesk, Inter, ui-sans-serif, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "-0.02em"
  body-lead:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 400
    lineHeight: 1.625
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.92rem"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.25
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "4px"
  xl: "12px"
  2xl: "16px"
  3xl: "24px"
  4xl: "32px"
  full: "9999px"
spacing:
  gutter-phone: "16px"
  gutter-tablet: "24px"
  gutter-desktop: "32px"
  card-pad: "24px"
  card-pad-wide: "28px"
  section-y: "80px"
  section-y-sm: "96px"
  section-y-lg: "112px"
components:
  button-primary:
    backgroundColor: "{colors.button-stop-from}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "44px"
  button-primary-lg:
    backgroundColor: "{colors.button-stop-from}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    padding: "0 28px"
    height: "52px"
  button-outline:
    backgroundColor: "{colors.glass-card}"
    textColor: "{colors.night-text}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "44px"
  button-outline-hover:
    backgroundColor: "{colors.primary-wash}"
  button-ghost:
    textColor: "{colors.night-text}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "44px"
  button-soft:
    backgroundColor: "{colors.primary-wash}"
    textColor: "{colors.primary-strong}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "44px"
  badge:
    backgroundColor: "{colors.primary-wash}"
    textColor: "{colors.primary-strong}"
    rounded: "{rounded.full}"
    padding: "0 10px"
    height: "24px"
  card-glass:
    backgroundColor: "{colors.glass-card}"
    textColor: "{colors.night-text}"
    rounded: "{rounded.3xl}"
    padding: "{spacing.card-pad}"
  input:
    backgroundColor: "{colors.glass-card}"
    textColor: "{colors.night-text}"
    rounded: "{rounded.2xl}"
    padding: "0 16px"
    height: "48px"
  nav-link:
    textColor: "{colors.muted-text}"
    rounded: "{rounded.full}"
    padding: "0 16px"
    height: "36px"
  nav-link-active:
    backgroundColor: "{colors.primary-wash}"
    textColor: "{colors.night-text}"
  floating-action:
    backgroundColor: "{colors.button-stop-from}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    size: "56px"
  floating-action-whatsapp:
    backgroundColor: "{colors.whatsapp-green}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    size: "56px"
---

# Design System: Md Abdul Mamun — Portfolio

All tokens live in `src/app/globals.css` as semantic CSS variables. The frontmatter records the **active palette's** dark (default) theme values plus the light-theme values that differ in role. Token names are role-based (`signal-primary`, `hairline-primary`), so they survive a palette change. Use them via the semantic utilities (`bg-background`, `text-muted-foreground`, `border-border-strong`, `text-primary-strong`, `bg-gradient-button`, `glass`); never write raw hex in components.

**Palettes.** The colour system is swappable. Every saved palette, with its full dark and light token sets, lives in [`src/styles/color-systems/`](src/styles/color-systems/README.md); **Violet → Indigo** is active and the original is saved as **Emerald → Cyan**. `tests/unit/palettes.test.ts` checks every palette for contrast and checks that `globals.css` matches the active one.

## Overview

**Creative North Star: "The Night Console"**

The engineer stands at the centre of his own stack, under a plum-black sky (#09070f) lit by two soft lights: the primary hue (violet) top-left, the secondary hue (indigo) bottom-right. Content sits on frosted glass panels edged with primary hairlines; actions are pills; a moving scene in the primary and secondary colours drifts behind the page and answers the cursor (a constellation, unless the owner picks another in Settings › Background). The palette is two colours, two-stop gradients, nothing else; which two is the owner's choice (see Palettes above). The layout and motion vocabulary is glass panels, pill controls, spring lifts and gradient last words.

Dark is the default and the server-rendered theme: `:root, .dark` carry the night tokens, `.light` carries the day tokens (a pale lavender ground with deep violet and deep indigo). `next-themes` runs with `defaultTheme="dark"` and `enableSystem={false}`, so the OS preference is deliberately ignored; the day/night switch in the header is the only way in. Tailwind exposes `dark:` and `light:` custom variants; components are written for night first and use `light:` only where day genuinely differs.

Density is generous: wide sections, short copy, one strong action per block. Motion is inertial smooth scrolling, a spring lift on hover, a staggered rise on scroll, and a slow ambient drift, and all of it stops under reduced motion.

**Key Characteristics:**

- Cool near-black ground with two soft radial glows (`--page-glow`), primary top-left (11%) and secondary bottom-right (7%), fixed to the viewport.
- Two colours only: a primary and a secondary hue. Every gradient has exactly two stops.
- Glass panels: 3.5% white fill, 16px blur, primary hairline borders, 24px corners.
- Pill-shaped everything that you press or read as a tag.
- Space Grotesk headings with the last words of a section title in the brand gradient.
- Real screenshots in a fixed frame, or designed, labelled cover illustrations; never stock imagery.

## Colors

A primary-led two-colour palette: the primary hue (violet) carries action and identity, the secondary hue (indigo) carries orientation, secondary signal, and the far end of every gradient, on a plum-black (night) or pale lavender (day) ground. Values below are the active palette's.

### Primary

- **Signal Primary** (`signal-primary`, `--primary`): the identity colour. Glows, hairline tints, the scrollbar, caret, selection wash, the active slider thumbnail border, and the start of every decorative gradient. A fill/border colour; text uses Primary Strong (4.7:1 on the night ground). In day it becomes **Day Primary** (`day-primary`, 6.6:1 on the day ground), which is also the day focus ring.
- **Primary Strong** (`primary-strong`, `--primary-strong`): the primary hue as _text_ — links, soft-button labels, badge text, and the focus ring (`--ring`). 10.8:1 on night. Day: `day-primary-strong`.

### Secondary

- **Signal Secondary** (`signal-secondary`, `--secondary` / `--secondary-strong` / `--accent`): location pins, path labels, status pills, the far end of the brand gradient, the second constellation colour. **Secondary Strong** (`secondary-strong`, `--accent-strong`) is the secondary text form on night and the end stop of the hero display gradient. In day the fill form is **Day Secondary** (`day-secondary`) and the text form deepens to **Day Secondary Strong** (`day-secondary-strong`), because a bright hue fails as text on a pale ground.

### Neutral

- **Night Ground** (`night-ground`): page canvas. Day: `day-ground`.
- **Night Text** (`night-text`): body and heading text, and the start stop of the night display gradient. Day: `day-ink`.
- **Muted Text** (`muted-text`, alpha 0.64): secondary copy, captions, inactive nav, the slider counter. Day: `day-muted-ink` (alpha 0.7). These alphas were raised deliberately for contrast; do not lower them.
- **Glass Card** (`glass-card`) on blur; **Night Card Solid** (`night-card-solid`) where blur is not wanted (also the slider stage behind screenshots); **Night Popover** (`night-popover`) for dialogs, the chat sheet, and widget tooltips.
- **Hairlines**: `hairline-primary` (default border, applied globally), `hairline-primary-strong` (outline buttons, badges, scrolled header, slider frame), `hairline-primary-glow` (hover/focus-within on interactive cards).
- **Theme switch** (`--toggle-track`, `--toggle-thumb`, `--toggle-thumb-foreground`; utilities `bg-toggle-track`, `bg-toggle-thumb`): night track `#2e1065` with a `#ddd6fe` → `#c4b5fd` thumb; day track `#ede9fe` → `#e0e7ff` with a `#c4b5fd` → `#8b5cf6` thumb.
- **Theme-independent surfaces** (defined once on `:root`): `traffic-red/yellow/green` (`#ff5f57`, `#febc2e`, `#28c840`) for window-chrome dots on mock-ups only; `surface-light` (`#f5f5f7`) behind detail screenshots, which are captured on white; `device` (`#1b1d2a`) for the device body in cover art; `backdrop` (`rgb(2 3 10 / .72)`) behind modal dialogs.
- **Status**: success is `success-green` (day `day-success`) and error is `error-rose` (day `day-error`) in every palette, so status never depends on the brand hue.

### Gradients (globals.css)

All four are two-stop, 135°.

- `--gradient-button` (`button-stop-from` → `button-stop-to`, the same in both themes): the fill for every filled control, the logo tile, the favicon and app icons, and the chatbot launcher. Both stops hold ≥5.7:1 with white.
- `--gradient-brand` (`signal-primary` → `signal-secondary`; day uses the button stops): gradient text on section-title highlights, the hover bar under cards, the scrollbar thumb. Decorative only.
- `--gradient-display` (`night-text` → `secondary-strong`; day `day-display-start` → `day-secondary-strong`): the hero name only.
- `--gradient-tile` (primary 16% → secondary 8%): icon tiles.

### Named Rules

**The Two Colours Rule.** The active palette has one primary and one secondary hue, and every gradient has exactly two stops, primary first. No third hue, no three-stop gradients. Success green, warning amber and error rose are status colours, not brand colours: they only ever report a state, always with an icon or words beside them.

**The Deep Stops Rule.** White text and white icons only ever sit on `--gradient-button` (#7c3aed → #4f46e5). Never put white on `--gradient-brand`; its bright stops fail contrast.

**The Strong-For-Text Rule.** A hue used as text uses its `-strong` token (`text-primary-strong`, `text-secondary-strong`, `text-accent-strong`). The base tokens are for fills, glows, and borders.

**The No Raw Colour Rule.** Components, CSS rules, OG images, and the manifest never hardcode a brand colour. In class names use Tailwind utilities (`bg-primary/20`, `shadow-focus`), never `var(--…)`; only CSS files read the tokens with `var()` (`color-mix(in srgb, var(--primary) 14%, transparent)` for tints). When no utility fits, add a named token to `globals.css` (see [Named utilities](#named-utilities)). Code that can't read CSS variables (`next/og`, the manifest, `themeColor`, the constellation fallbacks) imports `brand` from `src/lib/brand-colors.ts`.

**The Brand Exception Rule.** WhatsApp green (`whatsapp-green`) appears on the floating WhatsApp button and nowhere else. Third-party brand colours stay inside their own marks.

## Typography

**Display Font:** Space Grotesk (fallback Inter, ui-sans-serif)
**Body Font:** Inter (fallback ui-sans-serif, system-ui)
**Mono Font:** JetBrains Mono (fallback ui-monospace, SFMono-Regular, Consolas)

All three load through `next/font/google` as `--font-space-grotesk`, `--font-inter`, `--font-jetbrains-mono`, mapped to `font-display`, `font-sans`, `font-mono`. Bengali letters, which none of the three has, come from Noto Sans Bengali (`--font-noto-sans-bengali`, behind each family, downloaded only where Bengali text is); under `:lang(bn)` headings have no letter tightening and a 1.4 line height.

**Character:** a geometric, slightly technical display face over a neutral, highly legible text face, with mono reserved for things that are literally code or data.

### Hierarchy

- **Display** (700, `clamp(2.6rem,6.4vw,4.75rem)`, 1.02): the hero name only, in `text-gradient-display`.
- **Headline** (700, `clamp(2.25rem,5.5vw,4rem)`, 1.05): the page `<h1>` on inner pages.
- **Section headline** (700, `clamp(1.85rem,4vw,3rem)`, 1.1): section `<h2>`; final words may carry `text-gradient`.
- **Title** (600, 1.125rem, 1.375): card and item titles.
- **Body lead** (400, 1.05rem, 1.625; hero pitch 1.75): section descriptions, max ~42rem (`max-w-2xl`).
- **Body** (400, 0.92rem, 1.625): card descriptions in `muted-text`.
- **Label** (500, 0.875rem): nav links, form labels, buttons (600).
- **Mono** (400, 0.75–0.85rem): code windows, years, file names, data values, the slider's `n / N` counter.

Every `h1–h4` gets `font-display`, `text-balance`, and −0.02em tracking from the base layer; paragraphs get `text-wrap: pretty`; `<time>` and `<data>` get tabular figures.

### Named Rules

**The Mono Is Data Rule.** JetBrains Mono appears only on code, file paths, years, counters, and data values. Never on headings, buttons, or running prose.

**The Gradient Last Words Rule.** A section title may end in a `text-gradient` highlight (one phrase, at the end). The hero name uses `text-gradient-display`. No other text is gradient-filled. (Sanctioned detector exception in `.impeccable/config.json`; the utilities are defined once in globals.css.)

## Layout

- **Container:** centred, `max-w-7xl` (1280px), 1440px from 1600px viewports; gutters 16 / 24 / 32px at base / `sm` / `lg`.
- **Section rhythm:** `py-20 sm:py-24 lg:py-28` (80 / 96 / 112px) via `<Section>`.
- **Breakpoints:** Tailwind defaults (`sm` 640, `md` 768, `lg` 1024, `xl` 1280) plus 1600px for the wide container. Two-column splits (hero, page heroes) begin at `lg`; below that everything stacks.
- **Header:** sticky, 70px tall; `scroll-padding-top: 6rem` and the Lenis anchor offset (−96px) keep anchors clear of it.
- **Splits:** asymmetric two-column splits such as `minmax(0,1.08fr) minmax(0,1fr)` for heroes.
- **Project grids:** the home "Selected work" and `/projects` grids are equal cards, `grid-cols-1 md:grid-cols-2 xl:grid-cols-3`, gap 24px. No lead card; every project gets the same frame.
- **Floating stack:** bottom-right, 16px from the edges (respecting safe-area insets), 24px from `sm`; `z-40`, under dialogs.

**The Explicit Base Rule.** Every responsive grid declares `grid-cols-1` (or another explicit count) at the base, and every `fr` track is written `minmax(0,…fr)` so long words, code, or images can never force overflow. Check at 375px.

## Elevation & Depth

Depth comes from light, not from paper: tonal glass over a glowing ground, primary hairlines, and primary-tinted shadows that appear on interaction. Surfaces are flat at rest, except the floating actions, which float by definition.

### Shadow Vocabulary

- **Card** (`--shadow-card`: night `0 24px 64px rgb(0 0 0 / .5)`; day `0 12px 40px rgb(109 40 217 / .12)`): large floating panels such as dialogs and widget tooltips.
- **Lift** (`--shadow-lift`: night `0 20px 48px rgb(139 92 246 / .2)`; day `0 18px 44px rgb(109 40 217 / .18)`): hover state of cards, primary buttons, and the chatbot launcher.
- **Button** (`--shadow-button`: night `0 6px 24px rgb(139 92 246 / .35)`; day `0 6px 22px rgb(109 40 217 / .3)`): resting glow under filled buttons and the chatbot launcher.
- **Header scrolled** (`0 6px 40px` of `--primary` at 14%, via `color-mix`): applied by a scroll-driven animation after 80px.
- **Focus halo on inputs** (`shadow-focus`): `0 0 0 4px` of `--primary` at 22%; an invalid field uses `shadow-focus-error`, the same halo in `--error`.

### Named utilities

Defined in `globals.css` so class names never need `var()`. Plain rings and halos of another size use Tailwind's own `ring-*` and `inset-ring-*` (`ring-6 ring-primary/14`).

| Utility                                      | Value                                                                     | Used for                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------- |
| `shadow-focus`                               | `0 0 0 4px` of `--primary` at 22%                                         | Focused field                                             |
| `shadow-focus-error`                         | `0 0 0 4px` of `--error` at 22%                                           | Focused invalid field                                     |
| `shadow-glow-primary` (color `glow-primary`) | `--glow-primary`                                                          | Colour of a glow: `shadow-[0_0_14px] shadow-glow-primary` |
| `bg-error-hover` (color `error-hover`)       | `--error` at 88% mixed with `--foreground`                                | Hovered danger button                                     |
| `bg-header` (color `header`)                 | `--header`                                                                | Sticky header before scrolling                            |
| `bg-cover-glow`                              | radial `--primary` 22% top left and `--secondary` 16% bottom right        | Designed project covers                                   |
| `bg-portrait-disc`                           | radial at 50% 35%, `--primary` at 35% on `--card-solid` to `--card-solid` | Disc behind the hero portrait                             |
| `opacity-scene`                              | `--scene-opacity`                                                         | Background canvas                                         |

### Named Rules

**The Lift Rule.** Interactive surfaces rise on hover (buttons −2px, floating actions −4px, cards −6px) on the spring easing and gain `--shadow-lift`; they return on `:active`. Nothing else moves on hover.

## Shapes

Soft, rounded geometry throughout. Pills (`rounded-full`) for buttons, badges, status pills, nav, the theme switch, and the 56px floating actions; 24px (`rounded-3xl`) for cards, panels, and the screenshot slider frame; 16px (`rounded-2xl`) for inputs, inner tiles, and the lightbox stage; 12px for small tiles and slider thumbnails; 4px only for inline link focus. Borders are 1px primary hairlines; the decorative `hairline` utility is a 1px gradient rule fading at both ends. The portrait is a circle inside a gradient ring. The logo is a 40–44px rounded tile (0.85rem) on `--gradient-button` with a white "M".

## Components

All primitives are hand-built in `src/components/ui/` on native platform features, by the owner's decision: **no shadcn, no Radix**. The one exception is the calendar: `react-day-picker` with `date-fns`, a headless library loaded only in the admin. `Dialog` / `Sheet` / `Lightbox` use the modal `<dialog>` (browser focus trap, Esc, focus return; `html:has(dialog[open]:modal)` locks scroll). `Tabs` is a WAI-ARIA tablist with roving tabindex. `Accordion` is `<details>` with an `interpolate-size` height transition. Variants are declared with `cva`, classes merged with `cn`. Reuse these; do not add a second implementation.

### Buttons

Confident, luminous pills.

- **Shape:** full pill; heights 32 / 36 / 44 / 52px (`xs` / `sm` / `md` / `lg`), icon buttons 32 / 36 / 44px square.
- **Primary:** `--gradient-button` fill, white semibold text, `--shadow-button`. Hover lifts 2px, swaps to `--shadow-lift`, and brightens through a 12% white overlay.
- **Secondary:** flat `--secondary-strong` fill with the page background as text colour; no glow. For a second strong action beside the primary.
- **Outline:** glass fill with `hairline-primary-strong` border; hover lifts and turns the border `--primary`.
- **Danger:** `--error` fill, for actions that remove something.
- **Ghost / Soft / Link:** ghost is text on a primary wash on hover; soft is primary-strong text on the wash; link is underlined primary-strong text.
- **Focus:** 2px `--ring` outline, 3px offset. `ButtonLink` shares the same variants so links and buttons cannot drift.

### Chips

- **Badge:** pill, 1px border, 24–28px tall. Default primary-strong on primary wash; `secondary` secondary hue; `success`, `warning` and `danger` the status colours; `outline` muted; `solid` uses the button gradient.
- **Status pill:** larger pill with a pulsing dot (`animate-pulse-dot`) for availability.

### Cards / Containers

- **Corner Style:** 24px.
- **Background:** `glass` (default), `card-solid`, or transparent outline.
- **Border:** `hairline-primary`; interactive cards go to `hairline-primary-glow` on hover and focus-within.
- **Interactive signature:** a 3px `--gradient-brand` bar grows from the left along the bottom edge on hover/focus-within, with the 6px lift.
- **Internal Padding:** 24px, 28px from `sm`.

### Inputs / Fields

- **One size scale:** every control (input, select, combobox, date picker, button) takes `xs` 32, `sm` 36, `md` 44 or `lg` 52px and defaults to `md`, so controls placed side by side always line up (`ui/_internal/sizes.ts`).
- **Native and custom:** `Select`, checkbox, radio, date, time, colour, slider, file and progress each exist as the browser's own control and as a custom one that posts its value through a hidden input. The UI kit shows both.
- **Uploading:** the thing being uploaded shows its own wait, at its own size, and nothing is added below it. `FileDropzone` dims as it is, with a label over it that goes "Uploading 40%", "Saving", "Saved" and then leaves the box as it was (`uploading`, `uploaded`, `failed`, `onCancel`; `useUploadQueue().zone` gives the first three), `NativeFile` dims with a spinner at its end, and `Avatar`/`AvatarUpload` dim the picture with a small spinner in its middle (`loading`). `UploadList` lists only failed files, to retry. In the media library's upload window the files that arrived are listed in a table (`UploadedFiles`: picture, name, description, dimensions, size), each with an Edit button that opens the file's form (`MediaForm`) in a window. No layout shift while a file is on its way.
- **Library cards** (`MediaCard`): the picture, its name and one line with dimensions and size, all one link to the file's page. On the picture, always in sight as a phone has no hover: the checkbox at the left (the plain one, filled so it shows on any picture, with no box around it), Edit and Delete as icons at the right. The file name is on the file's page. A ticked card gets the primary border and wash. `SelectionBar inline` puts the count and Delete at the end of the "Select all" row, which has a fixed height, so ticking a card moves nothing.
- **Replacing a file** (`ReplaceMedia`): a button beside Copy link and Open, and under the picture in the edit window. Choosing a file opens one confirmation with both pictures and in how many places it changes; its button shows "Uploading 40%", and there is nothing to save after it.
- **Style:** 16px corners, glass fill, `input-stroke` border (0.55 alpha so the boundary passes 3:1).
- **Hover / Focus:** border to `--primary` at 70% / 100%, plus a 4px primary halo.
- **Error:** `error-rose` border and halo; errors linked with `aria-describedby` / `aria-invalid` through `fieldIds()`.

### Navigation

- **Header:** sticky glass bar (`--header` fill, 28px blur) that deepens to `--header-scrolled` with a primary glow by CSS scroll-driven animation (no JS).
- **Desktop nav:** a glass pill holding 36px pill links; inactive links are muted, the active one gets a primary wash, an inset 1.5px `--primary` ring, and a soft glow. Shown from `lg`.
- **Mobile:** a `<dialog>`-based sheet.
- **Theme switch:** a pill track with a sliding knob (moon on night, sun on day, both on `--toggle-thumb`) on the bounce easing. Hover and keyboard focus preview the switch: the track border turns `--primary` with a 4px primary halo, the thumb scales to 110% with a `--glow-primary` glow and its icon tilts, and the target theme's icon fades in on the empty side of the track; pressing squeezes the thumb to 90%.

### Floating actions

A bottom-right stack (`src/components/widgets/`), assistant above, WhatsApp below, 12px apart.

- **Chatbot launcher:** 56px pill on `--gradient-button` with a white bot glyph, `--shadow-button`, lifting 4px to `--shadow-lift` on hover. It opens a `Sheet` (popover at 95% with a heavy blur) holding the chat; the message list is `role="log"`, read out when an answer is complete (`aria-busy` until then). An answer is a bubble with small raised source numbers and the list of sources under a hairline, then the contact button and two quiet thumbs. The note on top says it is an AI. Dialog-based, so it inherits focus trap, Esc, and scroll lock.
- **WhatsApp button:** 56px pill in `whatsapp-green` with the `simple-icons` WhatsApp mark in white and a green-tinted shadow; opens wa.me in a new tab with a prefilled greeting. The only place that green appears.
- **Tooltip:** a decorative label to the left of each button on hover/focus (popover fill, strong hairline, 8px corners, `--shadow-card`); `aria-hidden` because the buttons carry their own names.

### Screenshot slider (case studies)

Embla carousel in `projects/[slug]/_components/`. Every slide shares one 16:10 stage inside a 24px-corner frame with a strong hairline; images are `object-contain` on `night-card-solid` (detail shots on a pale #f5f5f7 mat), so desktop, phone, and detail shots sit in the same frame without cropping. A device pill sits top-left; an expand affordance fades in bottom-right; clicking a slide opens the Lightbox at the same index (the index is shared both ways). Outline icon buttons on a popover wash step prev/next; arrow keys work. Below: a row of 88×56px thumbnails (12px corners, 2px border; active `--primary`, others 60% opacity) and a mono `n / N` counter (`aria-live="polite"`). Under reduced motion the slide transition is instant.

### Lightbox

A centred `<dialog>` at the `xl` width (80rem, fixed). The stage has a **fixed** height of `min(68dvh, 46rem)`, 16px corners, a hairline, and a 70% ground wash; images are `object-contain` with 8px of padding and fade/zoom in only under `motion-safe`. The frame never resizes between images. Arrow keys step through the set.

### Admin console

The `/admin` area reuses the same tokens, with a utilitarian layout (no constellation, no smooth scroll).

- **Shell:** a fixed sidebar (16rem; collapses to 4.5rem icons with a 300ms `ease-out-expo` width transition, the choice kept in a cookie that an inline script copies to `<html data-admin-sidebar>` before first paint; styled with the `rail:` and `collapsed:` variants) from `lg`, toggled by a round handle on the sidebar's right edge in the header row; the signed-in user (avatar, name, email, account menu that opens above it, right-aligned with the block) sits in a footer at the bottom of the sidebar, avatar only when collapsed. Below `lg` a left `Sheet` drawer opened from the top bar, with a close button and the same user footer. The top bar is a sticky glass strip with breadcrumbs and the theme switch. Active nav item: primary wash plus an inset 1.5px `--primary` ring, the same as the site's nav. Collapsed icons get a right-hand `Tooltip`.
- **Back button:** a page below a list (a post, project, file, user or message) has a round arrow in front of its title: `back={{ href, label }}` on `PageHeader`, or `BackLink` in a header of its own. It leads to the list with the search, filters and page it had, read from the tab's history (`useBackHref`), else to the plain list. List pages, the dashboard and settings have none. Give the page's skeleton `back` too.
- **Data table:** `DataTable` (`components/ui`) in a `rounded-3xl` glass `Card`; a muted uppercase header row with sort links (`aria-sort`), 1px dividers, `hover:bg-muted/50` rows, and a `Pagination` footer: the summary ("Showing 1–10 of 42"), a **Rows per page** dropdown (`PerPageSelect`, a native `<select>`, 10/25/50, in a GET form so it works without JS), and numbered page links (`PageNav`). While a link or control is navigating, `ListRegion`/`ListBody` dim the table (`opacity-60`) and `PendingMark` announces "Loading"; the first server render shows no loader. No column is ever hidden.
- **Admin on small screens:** three layouts. Below `sm` the page scrolls and each table row is a card in one column; from `sm` to `lg` the cards stand in two columns (one when rows can be dragged); from `lg` it is a table, and on list pages only the list scrolls (the `admin-list:` variant, which also needs a window at least 35rem high). It is the same `<table>` throughout, laid out by `components/ui/table-cards.ts`. Rows of tabs that scroll sideways fade at the end with more (`scroll-fade-x`).
- **Row menu:** `Dropdown` on the native Popover API (top layer, so overflow can't clip it): popover fill, strong hairline, 16px corners, `shadow-card`, roving arrow-key focus. Destructive items use `text-error`.
- **Overlays:** `Drawer` (right `Sheet`, `md` width) for create and edit; `Dialog` for set password; `ConfirmDialog` (`sm`) for disable, delete, and revoke, with an optional type-to-confirm phrase. A destructive confirm button is `bg-error`.
- **Long forms:** `SaveBar` at the foot of a form with `guard`: sticky at the bottom of the window, a dot and words for "Unsaved changes" / "No unsaved changes", and the save button; one row on a phone. Messages sit above it, and a focused field never stops behind it (`globals.css`, Save bar). Until the form can be saved the button is off, and the bar says why: "To save, fix: Title Summary Post and 1 more". Each name is a button that goes to its field and shows its message; nothing turns red before that. A field that keeps its value in a hidden input carries `data-field="<name>"` on its frame, so that it can be found (`field-target.ts`).
- **Clear filters:** every list with filters has `<ClearFilters />` (`src/components/ui/clear-filters.tsx`) at the end of its toolbar and in its "nothing matches" state. It shows only while a search or filter is on, clears them all in one press and keeps the sorting and the rows per page.
- **Feedback:** `Toaster` (bottom, `aria-live="polite"`, auto-dismiss 4.5s, errors 8s), `EmptyState`, `Skeleton`/`TableSkeleton`/`UserMenuSkeleton`/`ActivitySkeleton` (same footprint as the content; shown only when navigating inside the admin, never on a reload), `Spinner`, `ErrorState` for `error.tsx`, and `WidgetBoundary` (an inline error card with retry for one dashboard widget).
- **Forms:** `Field` + `Input`, `PasswordInput` (show/hide button with `aria-pressed`), `Select` (native), `SearchInput` (GET form that also updates the URL after a pause). Errors are linked with `aria-describedby`/`aria-invalid`, and focus moves to the first invalid field.
- **Status:** `Badge` gains a `danger` variant (error rose) next to `success`; an account is Active (success) or Disabled (danger). `Avatar` shows the picture, or initials on `--gradient-tile`. `StatCard` is a glass card with an icon tile.
- **Menus:** every list that drops down (select, combobox, dropdown, icon and date pickers, editor menus) opens under its trigger with the same short fade and scale, never from the side. The panel has no padding on its right edge, so its thin scrollbar runs along the edge.
- **Scrollbars:** 6px everywhere, `--gradient-brand` thumb on a clear track. The sidebar's own menu only scrolls when the screen is too short for it.
- **Icon picker:** three per row with names on up to two lines; the search field is focused on opening and covers the whole Lucide library, by name and by meaning.
- **Emoji and special characters:** `EmojiPicker` and `CharacterPicker` (`src/components/ui/symbol-picker.tsx`) are a button with a searchable list behind it, for any form or page. They only hand over the chosen character; `insertText()` (`src/lib/insert-text.ts`) puts one at the cursor of a field. The editor shows the same list (`SymbolPanel`) in a window.
- **Choosing a file:** one window of a fixed height in which only the library scrolls; the drop zone, search and the "Use this image" bar stay put. A press chooses, a double press uses it at once. The pencil beside a picture's name opens its alt text in a small dialog on top. Cover and screenshot fields also take a web address, folded away under the drop zone, shown as a picture before it is used, and closed again with its ✕.
- **One-time code:** `OtpInput` draws `length` boxes over one real text field (paste, message autofill and screen readers just work); `letters` takes letters too, `groupSize` adds a dash. `NativeOtp` is the plain field.
- **Side columns:** facts beside a form use `<DescriptionList dense>`, and saving and deleting share one row, so the column fits on one screen.
- **Picture fields** (`CoverField`, `ShotsField`): show the picture, never its address. Empty is a tile to press; filled is a preview that opens in the lightbox, with Change and Remove.
- **Several choices** (categories, technologies): `MultiSelectField`, a searchable list with the chosen ones as chips; no walls of checkboxes.
- **Pictures, videos and players in the editor:** the selection line hugs the media itself. It has a grip on each corner and side; while the proportions are locked every grip keeps the shape, unlocked a side changes only its own dimension. The lock is shared with the menu's width and height fields, which also have "Original size". The menu starts with the file's own link and a Library button beside it: either puts another file in the same place, which keeps the caption, the side and the width. An audio player has a width only. A shape that isn't the picture's own crops it (`object-fit: cover`), never squashes it, and it narrows in proportion on small screens. The toolbar's Align list places media left, centre (the default) or right.
- **Menus over the text in the editor** (text, table, code, media) take their place from `menuPlace()` (`rich-text/menu-place.ts`): above what they belong to, else below it (a picture's or player's menu else beside it), and over it when it fills the window. They never leave the part of the text that is in view, scroll inside when they are taller than that, and go away with what they belong to.
- **Editor toolbar:** one row. Tools that do one kind of thing share a button with a ▾ (align, bullets, numbers, colours, table size, change case, and image, video and audio, which open the device's files and list the library and a web address): the button does the usual or last chosen thing at once and only the ▾ opens the list. The align button's icon is the side the text is on, the one ticked in its list. Line height has no usual choice, so all of it opens the list. A colour button draws the colour it puts on as a line under its icon. What the width can't hold moves into the `+` at the end, under the headings Insert, Text, Paragraph and Tools; Bold, Italic and Link never leave the bar. Every tool is one entry in `buildTools()` (`src/components/ui/rich-text/toolbar-items.ts`), so it can't be in both places or in neither. Shortcuts stand in the tooltip and beside the name in lists.
- **Text colours in articles:** eight inks (`--ink-*`) and eight markers (`--mark-*`) with a dark and a light value each, stored by name, so an article follows the theme; `tests/unit/palettes.test.ts` checks their contrast. A colour of the author's own is stored as it is, in both themes, so the picker says in which theme it falls below 4:1 (no single colour reaches 4.5:1 on both backgrounds).
  Tools marked `late` (line height, checklist, indents, table, code, moving a block) get a place only after the others.
- **Editor windows:** link, special characters, emoji, source code, preview and the accessibility check are `Dialog`s that hand the focus back to the text. Find and replace is a row under the toolbar, because the text has to stay in view. Full screen puts the editor itself in the top layer; Esc closes what is open on top first.
- **Nothing jumps in the editor:** a paste taller than the window stays at its beginning (`long-paste.ts`), a click that brings the focus back leaves the scroll where it is (`first-click.ts`), and a picture is loaded before its address changes on a save (`waiting-media.ts`).
- **Choosing a file from the library:** 12 at a time; the next ones load as the list is scrolled, and what is shown stays when they can't be had.
- **Fonts in the editor:** a searchable list beside the text size: the site's fonts, then the ones on the device ("Show every font on this computer" asks the browser for all of them). Nothing is chosen until the author picks one, and every choice is stored with a fallback the visitor has (`src/lib/rich-text/fonts.ts`).
- **First line of an article:** whatever block it is, it starts at the top with no space of its own; the same block further down keeps its normal space.
- **Links from the admin to the public site** open in a new tab and say so to screen readers.

### Icons

- **UI glyphs:** `lucide-react`, 16px in buttons, `aria-hidden` beside visible text.
- **Tech and social marks:** `simple-icons` paths in brand colour. Near-black marks render in `currentColor`; dim marks (luma < 130) are lifted with `color-mix(in srgb, <hex> 60%, white)` so they hold 3:1 on dark tiles.

### Project covers

Real screenshots where they exist; otherwise a designed CSS/SVG cover illustration (`components/projects/cover-art*`) visibly labelled "illustration". Anonymized client work never shows client names or logos.

### Motion

- **Easings:** `--ease-spring` `cubic-bezier(0.34,1.2,0.64,1)` for hover lifts; `--ease-bounce` `cubic-bezier(0.34,1.56,0.64,1)` for the theme knob; `--ease-out-expo` `cubic-bezier(0.16,1,0.3,1)` for bars and `<details>`. The two overshoot curves are sanctioned exceptions in `.impeccable/config.json`.
- **Smooth scroll:** Lenis (`components/effects/smooth-scroll.tsx`, `lerp` 0.1) drives the real document scroll, so scroll-driven CSS keeps working. It is not started under reduced motion, stops while any `<dialog>` is open, lets dialogs and `[data-lenis-prevent]` boxes scroll natively, and offsets anchors by −96px. There is no CSS `scroll-behavior: smooth`.
- **Reveal:** `<Reveal>` sets `data-reveal`; a CSS scroll-driven `view()` animation rises content 28px with a 36px-per-item stagger, fully shown after 220px. It never hides content by script, is plain-visible without support or under reduced motion, and never wraps the hero.
- **Ambient loops:** hero glows float, stack logos orbit the portrait, the marquee scrolls, the background drifts (reading the `--scene-*` primary/secondary tokens; 70% opacity in day).
- **Breadcrumb:** `PathTrail` (`components/layout/path-trail.tsx`), the page's path in mono: `~/projects/<slug>`, `~/blog/<category>`. The same on every public page, with the same space above it (`PAGE_TOP`); `~` is home and the last step takes `text-secondary-strong`.
- **Pagination:** `PageNav` (`components/ui/page-nav.tsx`) in three layouts: `corners` (hairline above, Previous and Next at the edges, numbers between; the blog), `inline` (admin tables) and `simple` (Previous and Next only). All are in the UI kit.
- **Blog post page:** title and cover as wide as the page (title at most 72rem, summary 64rem in `text-xl`; cover 40rem high from `xl`, 2:1 from `lg`, the picture's own shape below); under it, centred, the contents (15rem) and the text (50rem) with a 4.5rem gap. `PostCover whole` never crops: the picture's edge colours fill the sides. The contents stay beside the text, mark the section being read, and scroll without a scrollbar when they are taller than the window; below `lg` they fold above the text.
- **Sliding selection:** tabs and the `/projects` filter move one gradient pill, or the line of underline and vertical tabs, (`components/ui/sliding-indicator.tsx`) to the active option with `--ease-spring` over 500ms, across wrapped rows too. Without JS, the active option paints its own pill or line. The theme knob slides with a Web Animation on `--ease-bounce` (next-themes disables CSS transitions during the swap).
- **Backgrounds:** nine scenes: Constellation (default), Constellation 2, Murmuration, Light loom, Orrery, Glass web, Code web, Dot cube and Solar system. A scene is one file (or folder) in `components/effects/background/` that only draws; `stage.ts` does the rest (size, pointer, scroll, theme, pausing, slow devices). It takes its colours from the four `--scene-*` tokens and nothing else. **Solar system is the one exception to the colours:** its planets, sun and Milky Way have their real colours, by the owner's decision, in `solar-system/planet-shader.ts` and `sky.ts`; its orbits and small stars still use the tokens. **Constellation stays as it is**, by the owner's decision: Constellation 2 opens on the same picture (its six solids, its two rings in their places) and is the one that moves with the page.
  - **Quiet (the owner's rule):** a background is only felt behind the text, never the first thing seen. Constellation is the measure (on average 0.5 of 255 lighter than the page, its brightest hundredth from 10). Every scene has a `level` (`View` in `gl.ts`), no white highlights, no glows, and small shapes. `tests/e2e/background.spec.ts` measures all of them in both themes and fails above the limit. A newer Chromium can draw the same scene up to 45% lighter, so measure in the version that `@playwright/test` pins, over the whole flight of a scene and not at one moment, and stay well below the limit.
  - **Depth:** `web.ts` holds the points and threads that Glass web and Code web share: 290 small dots in a space 40 deep, with long, faint threads, so the web seems to go on for ever. `hanging.ts` hangs the shapes of `things.ts` in it (thin edges, faces only for glass). Signs of code never turn their back.
  - **Balance:** no side of the page is left empty. Dot cube has a field of loose dots and small cubes around the large one (`dot-field.ts`), and a wave runs through it when the cube turns inside out. Orrery stands beside a chart of the northern sky (`star-chart.ts`) with real constellations, placed by right ascension and declination. Murmuration flies over folded mountains, still water and rising stars (`dusk.ts`). A layer that must hide what is behind it, like a mountain, sets `solid` (`gl-scene.ts`).
  - **Scrolling** is one soft movement: nothing jumps, and nothing starts or stops at once. It moves the camera (`travelled()` in `gl.ts`: nearer and farther, a little to the sides), by the `travel` of a scene. In Constellation 2, Glass web and Code web things rise from below, the near ones faster, and come round again where nobody sees it (`wrap()` in `constellation-2/particles.ts`, `RISE` in `web.ts`). In Solar system the whole system turns a little, drifts from side to side and comes slightly nearer and farther; `createGlide()` (`solar-system/camera.ts`) gives it a top speed, so a jump to the end of the page is no jump there.
  - **Pointer:** things lean or move a little. Nothing grows by more than 15%, and planets not at all; only the small dots of Dot cube grow more, because they are its answer to the pointer.
  - **Credit:** every scene exports `copyright`, its name and `__CREDIT__` (© owner · `SITE_URL`). `next.config.ts` writes that into the code when the site is built, so the address is never typed anywhere; `stage.ts` also puts it on the canvas as `data-copyright`. Nothing of it is seen on the page. A new scene doesn't pass the type check without it.
- **Pause animations:** a footer control (`components/layout/motion-toggle.tsx`, Pause/Play icons) sets `data-motion="paused"` on `<html>`, remembered in localStorage and applied before paint. Looping and entry animations end at once, the typewriter holds its word, and the background stops; hover and state transitions stay. This is the WCAG 2.2.2 control for visitors who haven't set reduced motion.
- **Reduced motion:** every animation and transition collapses to 0.01ms, Lenis stays off, the slider switches instantly, and all ambient loops stop.

## Do's and Don'ts

### Do:

- **Do** use semantic token utilities only; the hex values in this file are documentation, `globals.css` is the source.
- **Do** keep to the active palette's two hues, with two-stop gradients that start on the primary.
- **Do** design for night first and add `light:` overrides only where day differs.
- **Do** put white text and icons only on `--gradient-button`.
- **Do** use the `-strong` token whenever a hue is text.
- **Do** keep muted text at 0.64 (night) / 0.7 (day) alpha.
- **Do** give every responsive grid an explicit base column count and wrap `fr` tracks in `minmax(0,…)`.
- **Do** show screenshots `object-contain` in a fixed frame (16:10 slider stage, fixed-height lightbox stage) so the frame never jumps.
- **Do** build interactive primitives on `<dialog>`, `<details>`, and ARIA patterns in `src/components/ui/`.
- **Do** stop every loop and smooth scrolling under `prefers-reduced-motion`.

### Don't:

- **Don't** reintroduce violet, purple, pink, or any third brand hue, or a three-stop gradient.
- **Don't** use WhatsApp green anywhere but the WhatsApp button.
- **Don't** add shadcn, Radix, or a second dialog/tab/carousel implementation.
- **Don't** add CSS `scroll-behavior: smooth`; Lenis owns smooth scrolling.
- **Don't** follow the OS colour scheme or make light the default.
- **Don't** hide content with JavaScript for reveal effects.
- **Don't** gradient-fill text beyond the section-title highlight and the hero name.
- **Don't** set headings, buttons, or prose in JetBrains Mono.
- **Don't** use stock photos or unlabelled fake screenshots; use real screenshots or a labelled illustration.
- **Don't** introduce hard offset shadows or glow colours outside the active palette's two hues.

## Setup status

Keep this in step with `src/app/globals.css` and ARCHITECTURE.md's Implementation status table.

| Item                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Status                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Tailwind v4 via `postcss.config.mjs` (`@tailwindcss/postcss`), `tw-animate-css`                                                                                                                                                                                                                                                                                                                                                                                                                            | Done. Without the PostCSS config Turbopack fails on `tw-animate-css`.                          |
| Night (`:root, .dark`) and day (`.light`) palette tokens (active: violet → indigo), `@theme inline` mapping                                                                                                                                                                                                                                                                                                                                                                                                | Done; every saved palette is contrast-checked in both themes by `tests/unit/palettes.test.ts`. |
| `@custom-variant dark` / `light`                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Done.                                                                                          |
| Fonts (Space Grotesk / Inter / JetBrains Mono via `next/font`)                                                                                                                                                                                                                                                                                                                                                                                                                                             | Done.                                                                                          |
| `ThemeProvider` (dark default, no system) and header theme switch                                                                                                                                                                                                                                                                                                                                                                                                                                          | Done.                                                                                          |
| Primitives in `src/components/ui/` (button, badge, card, field, dialog/sheet, lightbox, tabs with sliding indicator, accordion, tooltip, timeline, marquee, typewriter, stat counter)                                                                                                                                                                                                                                                                                                                      | Done, hand-built, no shadcn/Radix.                                                             |
| Form controls (select menu, combobox, checkbox, radio group, switch, slider, colour picker, date, range, date-time and time pickers, tag input, file dropzone and upload list, icon and visual pickers), sortable list, alert, description list, loading bar                                                                                                                                                                                                                                               | Done; all shown in `/admin/ui-kit`.                                                            |
| `--warning` status colour in every palette                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Done; contrast-checked with the other status colours.                                          |
| CMS form fields (`TextareaField`, `SelectField`, `CheckboxField`, `MultiSelectField`, `ShotsField`, Tiptap `RichTextField`) and the token-based `.rich-text` typography in `globals.css` (including `figure`, `figcaption`, and 16:9 players and full-width audio players for blog media); `LanguageSwitch` (Bengali or English posts, lit by `<html data-blog-lang>`); `PostCover` placeholder for posts without an image; `PathTrail`, `PageNav`, `FeaturedPost`, `PostToc`, `PostShare`, `RelatedPosts` | ✅ present                                                                                     |
| Admin primitives (avatar, table and data-table, pagination with a rows-per-page dropdown, list region, pending mark, search, filter select, password input, drawer, confirm dialog, dropdown, toast, empty state, stat card, page header, spinner) and the admin shell                                                                                                                                                                                                                                     | Done, hand-built on native `<dialog>` and Popover (see Admin console).                         |
| Lightbox fixed frame (`xl` width, stage `min(68dvh,46rem)`, `object-contain`)                                                                                                                                                                                                                                                                                                                                                                                                                              | Done.                                                                                          |
| Case-study screenshot slider (Embla, 16:10 stage, thumbnails, `n / N` counter)                                                                                                                                                                                                                                                                                                                                                                                                                             | Done.                                                                                          |
| Floating actions (chatbot launcher + Sheet with the assistant, WhatsApp button)                                                                                                                                                                                                                                                                                                                                                                                                                            | Done. On phones the stack steps aside while the hero CTAs are on screen.                       |
| Lenis smooth scroll (off under reduced motion, paused while a dialog is open)                                                                                                                                                                                                                                                                                                                                                                                                                              | Done; CSS `scroll-behavior: smooth` removed.                                                   |
| CSS scroll-driven Reveal and scrolled header                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Done; Firefox and reduced motion get static, visible content.                                  |
| Moving backgrounds (nine, see Motion) reading `--scene-*` tokens; Solar system has real colours                                                                                                                                                                                                                                                                                                                                                                                                            | Done (active palette).                                                                         |
| Logo tile and favicon on `--gradient-button`                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Done (Deep Stops Rule).                                                                        |
| Prettier with `prettier-plugin-tailwindcss` (`tailwindStylesheet` → `globals.css`)                                                                                                                                                                                                                                                                                                                                                                                                                         | Done.                                                                                          |
| Theme-switch colours, window-chrome dots, light screenshot stage, device body                                                                                                                                                                                                                                                                                                                                                                                                                              | Done: tokenized (`--toggle-*`, `--traffic-*`, `--surface-light`, `--device`).                  |
