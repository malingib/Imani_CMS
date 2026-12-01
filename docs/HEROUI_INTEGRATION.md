# HeroUI integration

Imani CMS uses HeroUI v3 as its accessible React component foundation.

## Installed packages

- `@heroui/react` — React Aria-backed components.
- `@heroui/styles` — HeroUI component styles and theme defaults.

The project already uses React 19 and Tailwind CSS 4, which satisfy HeroUI v3's runtime and styling requirements.

## Styling entry point

The global stylesheet imports Tailwind first and HeroUI second:

```css
@import "tailwindcss";
@import "@heroui/styles";
```

Imani's established deep-teal, warm-neutral and restrained-brass palette remains the application theme. HeroUI semantic surface tokens are aligned to those existing values in `index.css`.

## Component migration

The shared `src/lib/shared/BaseButton.tsx` now wraps HeroUI's Button component. It preserves the application's existing `BaseButton` API (including its legacy semantic variants, sizes, icon slots, loading state and `onClick` callback) so existing administrative screens do not need a disruptive bulk rewrite.

Use HeroUI v3 compound components and `onPress` for new direct integrations. HeroUI v3 does not require a global provider; do not add the v2 `HeroUIProvider` pattern.

Migrate other shared controls incrementally, checking keyboard behavior, screen-reader labels, focus visibility, responsive layout and existing workflows as each control is replaced.
