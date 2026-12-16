# spaceship-game

A small, mobile-first spaceship game written in TypeScript and rendered to an
HTML `<canvas>`. No game engine and no runtime dependencies — just
[Vite](https://vite.dev) for the dev server and build.

## Getting started

Requires Node.js 22+.

```sh
npm install
npm run dev        # dev server with hot reload, exposed on your LAN
```

`npm run dev` binds to all interfaces, so you can open the printed
`Network:` URL on your phone (same Wi-Fi) to play-test on a real device.

| Script              | What it does                                     |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Start the dev server (LAN-accessible)            |
| `npm run build`     | Type-check, then bundle to `dist/`               |
| `npm run build:single` | Type-check, then bundle to one self-contained `dist-single/index.html` |
| `npm run preview`   | Serve the production build locally               |
| `npm run typecheck` | Type-check only                                  |

## Controls

- **Touch:** press and drag — the ship flies to just above your finger.
- **Keyboard:** arrow keys or WASD.

## Project layout

```
index.html            Page shell (mobile viewport, meta tags, inline icon)
src/main.ts           Entry point
src/style.css         Full-screen canvas, disables scroll/zoom/selection
src/game/
  Game.ts             Owns all systems; top-level update/render
  Loop.ts             Fixed-timestep (60 Hz) loop on requestAnimationFrame
  Screen.ts           Canvas sizing + devicePixelRatio scaling
  Input.ts            Pointer (touch/mouse/pen) + keyboard input
  Ship.ts             Player ship: movement + drawing
  Starfield.ts        Parallax scrolling stars
  math.ts             Small vector/math helpers
```

All game code draws in CSS pixels; `Screen` handles the high-DPI scaling.
`update(dt)` always receives a fixed `dt` of 1/60 s, so movement is the same
on 60 Hz and 120 Hz phones.

## Single-file build

`npm run build:single` inlines all JS, CSS and the icon into one
`dist-single/index.html` (~7 kB). You can double-click it to play from disk
(`file://`), email it, or drop it into any host — nothing else is needed.

Keep it single-file friendly: put small assets (images, sounds) in `src/` and
`import` them so Vite can inline them, rather than using a `public/` folder,
whose files are copied alongside the HTML instead of inlined.

## Releasing

The production build in `dist/` is a plain static site (one HTML file plus
hashed JS/CSS) with relative paths, so it can be hosted anywhere.

`.github/workflows/deploy.yml` builds every push and PR, and deploys `main` to
GitHub Pages. Each run also attaches the single-file build as a downloadable
`spaceship-game-single-file` artifact on the run's summary page.

One-time setup: in the repository's **Settings → Pages**, set **Source** to
**GitHub Actions**.
