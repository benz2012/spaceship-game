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
| `npm run preview`   | Serve the production build locally               |
| `npm run typecheck` | Type-check only                                  |

## Controls

- **Touch:** press and drag — the ship flies to just above your finger.
- **Keyboard:** arrow keys or WASD.

## Project layout

```
index.html            Page shell (mobile viewport, PWA-ish meta tags)
public/               Static files copied as-is (icon)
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

## Releasing

The production build in `dist/` is a plain static site (one HTML file plus
hashed JS/CSS) with relative paths, so it can be hosted anywhere.

`.github/workflows/deploy.yml` builds every push and PR, and deploys `main` to
GitHub Pages. One-time setup: in the repository's **Settings → Pages**, set
**Source** to **GitHub Actions**.
