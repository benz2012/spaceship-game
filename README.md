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

- **Touch:** press anywhere to place a virtual joystick there, then drag. The
  direction you drag steers the ship; how far you drag (up to the edge of the
  outer circle) sets its speed. Lift your finger to let the ship coast to a stop.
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
  Joystick.ts         Floating virtual joystick: math + drawing
  Ship.ts             Player ship: velocity, centered spring offset, drawing
  Starfield.ts        Parallax stars that scroll opposite the ship's motion
  math.ts             Small vector/math helpers
```

All game code draws in CSS pixels; `Screen` handles the high-DPI scaling.
`update(dt)` always receives a fixed `dt` of 1/60 s, so movement is the same
on 60 Hz and 120 Hz phones.

## Releasing

The production build in `dist/` is a plain static site (one HTML file plus
hashed JS/CSS) with relative paths, so it can be hosted anywhere.

`.github/workflows/deploy.yml` type-checks and builds every push and PR, and
deploys `main` to GitHub Pages:

**https://benz2012.github.io/spaceship-game/**

To release, merge to `main`. The deploy takes about a minute.
