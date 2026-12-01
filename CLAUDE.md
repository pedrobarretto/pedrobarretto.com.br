# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
npm run dev      # Start dev server with Turbopack
npm run build    # Production build
npm run lint     # Run ESLint
npm test         # Run the vitest suite (markdown, narration mapping, tuner)
npm start        # Start production server
npm run narrate -- <slug> [--lang pt]   # Generate a post's narration (needs ElevenLabs keys in .env.local)
```

## Architecture

This is a **Next.js 15 portfolio website** using the App Router pattern with React 19 and TypeScript. It deploys to Vercel on every push to `main`.

### Project Structure

```
content/thoughts/        # Blog posts, one markdown file each (the file name is the URL); <slug>.pt.md is a translation
content/covers/          # Public-domain covers saved for future posts (not served)
public/
├── previews/            # Landing-page captures shown in the project cards
├── thoughts/<slug>/     # A post's cover, images, sketches and narration files (pt/ holds the translation's)
└── icons/               # Project icons and social icons (committed by hand)
scripts/narrate.ts       # ElevenLabs narration for a post
src/
├── app/
│   ├── page.tsx, home-client.tsx   # Home
│   ├── thoughts/        # Writing index, post page (post-page.tsx, shared by every language), RSS feed
│   ├── pt/thoughts/     # The Portuguese route of a translated post
│   ├── tuner/           # Guitar tuner (session.ts and coach.ts hold the pure logic)
│   ├── card/            # 3D business card
│   └── pace/            # Legal/support pages for the Pace app
├── components/
│   ├── folder-art.tsx   # The folder-tab artwork shape (tile and hero) + its clip paths
│   ├── post-card.tsx    # A post as an art tile
│   ├── home/            # Project card and home-only CSS
│   ├── clock-theme.tsx  # Live clock with time-based theme switching
│   └── ui/              # shadcn-style base components
└── lib/
    ├── projects.ts      # Project list: order, tint, preview mode
    ├── thoughts.ts      # Reads posts, covers and narration from disk (server only)
    ├── i18n.ts          # Post languages, their URLs and the interface copy around a post
    ├── markdown.ts      # Hand-rolled markdown renderer (no MDX)
    ├── pitch.ts, tuner-engine.ts, tuning.ts   # Tuner DSP and note maths
    └── theme-context.tsx
```

### Design System

**Layout**: Vertical centered container with `max-width: 640px`, responsive padding.

**Color Scheme** (CSS variables in `globals.css`, light / dark):
- Background `#f5f5f5` / `#171717`, text `#171717` / `#f5f5f5`
- Cards `#ffffff` / `#1e1e1e`
- Secondary text `--muted-foreground` `#737373` / `#a3a3a3`; tertiary `--faint`; long-form body `--prose`

**Rules of the house** (the owner's taste bar; the Emil Kowalski skills apply):
- Surfaces use `shadow-ring` (a translucent ring plus a soft shadow), not solid borders.
- Entrances use `.animate-rise` with `--d` (delay) and `--y` (travel): the lead moves first and furthest, one entrance per container, never a uniform stagger.
- UI motion stays under 300ms, on transform/opacity only, with `ease-out` (a strong custom curve). No `transition-all`, no ease-in. Hover motion only on real pointers. Respect `prefers-reduced-motion`.
- Press feedback on everything pressable (`active:scale-[0.97]`).
- No how-to captions under interactive pieces, and no status line under the name: both were tried and rejected.
- Co-located plain `.css` files for anything utilities can't express; only shared tokens go in `globals.css`.

**Home sections**: header (photo avatar linking to `/card`, name, tuner note, clock) → bio → Writing (up to 3 post tiles) → Projects (4 fixed, the rest behind "Show all") → footer (Brazil time, social icons).

### Writing a post

The `write-post` skill (`.claude/skills/write-post/`) holds the voice, the cover search and the Excalidraw workflow. The mechanics:

1. Create `content/thoughts/<slug>.md` with front matter: `title`, `description` (shown as the opening line), `date` (`YYYY-MM-DD`), and optionally `cover`, `coverAlt`, `coverCredit`, `coverPosition`, `tags`, `draft`.
2. Put the cover and images in `public/thoughts/<slug>/`.
3. An image alone on a line becomes a figure; its quoted title is the caption. `.svg` images (Excalidraw exports with a transparent background) invert in the dark theme. `>` is a pull quote.
4. Optional: `npm run narrate -- <slug>` writes `narration.mp3` and `narration.json`; a post with both gets the player.
5. Optional translation (Portuguese): `content/thoughts/<slug>.pt.md` is served at `/pt/thoughts/<slug>`. Its front matter only needs what reads differently (`title`, `description`, `coverAlt`, `coverCredit`); the rest comes from the original. Its sketches and narration go in `public/thoughts/<slug>/pt/` (`npm run narrate -- <slug> --lang pt`). A translated post shows the `en / pt` switch in its top row.

### Theme System

The theme is controlled by a **live clock** (`ClockTheme` component) that:
- Displays current time in `HH:MM:SS` format
- Auto-switches theme based on time of day:
  - **Light mode**: 7:00 AM - 4:59 PM (hours 7-16)
  - **Dark mode**: 5:00 PM - 6:59 AM (hours 17-6)
- Allows manual override by clicking (resets at next time boundary)

Theme context in `src/lib/theme-context.tsx` manages state and applies CSS class on `<html>`. A tiny inline script in `layout.tsx` sets the class before first paint so the page never flashes the wrong theme.

### Key Patterns

- **Path alias**: `@/*` maps to `./src/*`
- **Styling**: Tailwind CSS v4 with CSS custom properties (hex colors) in `globals.css`
- **UI components**: Built with class-variance-authority (CVA) for type-safe variants
- **Utility function**: `cn()` in `src/lib/utils.ts` merges Tailwind classes

### Configuration

- `components.json` - shadcn UI config (new-york style, neutral base color, Lucide icons)
- `tailwind.config.ts` - Dark mode via class toggle
- Geist font family loaded via `next/font`
