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
  outer circle) sets its speed. Drag past the edge and the joystick follows your
  thumb. Lift your finger to let the ship coast to a stop.
- **On a mission route** the controls change (`controls: 'route'` in
  `config/missions.ts`, `RouteController`, tuned in `ROUTE_FLIGHT`), vertical-
  scroller style: the ship flies forward by itself at its top speed and you
  steer by dragging anywhere. Nothing steers for you; following the lane's
  bends is up to you. Two steering styles (`ROUTE_FLIGHT.steering`):
  `'heading'` (default): a steering slider runs along the bottom of the
  screen (the minimap moves up above it). Its knob is where the nose is
  headed: center is straight north, the ends are 70° either way, and its
  arrow points that way. Drag anywhere and the knob slides as far as your
  finger does; the nose follows at the ship's turn rate, and the knob (and
  the heading) stay put when you let go. When the mission starts, the ship
  swings round once to face the route before setting off. `'position'`: dragging sideways moves the
  ship across the lane 1:1 with the screen and it holds that line. The camera
  keeps the lane centered, so the ship moves across the screen with your
  thumb. Drag down to brake. The lane's edges hold you in. Routes flown this
  way must always head north; their corners are rounded into curves
  (`cornerRadius`). Hitting a rock costs speed you have to build back
  up. Left/right and down keys do the same on a keyboard.
- **Keyboard:** arrow keys or WASD.
- **Weapons fire automatically** at the nearest enemy inside the dashed range
  ring, whichever way the ship is facing. The ring only appears as an enemy
  gets close (within 2 units of range). The round button bottom-left shows
  the reload.

- **Matter** (currency): destroyed enemies burst into grey blobs. Fly into
  them, or near them; your ship's magnet pulls them in.
- The starting zone is **Outlaw Territory**.
- **Repair Outpost** at (0, 5): park inside the green circle to trade Matter
  for hull at the rate shown on its label. It's dockable too: the hint opens a
  short sheet with its trade rate. After being
  destroyed you respawn at (0, 0) with 1 hull, so this is how you heal.
- **Adiaphoron Station** at (20, 40): fly into its circle to dock. A hint appears at
  the bottom; tap it to open the station sheet, and swipe the sheet down (or tap
  outside it) to close. Upgrades are locked until you buy the station's one-time
  Docking License (5 Matter). It sells ship upgrades only (weapons are separate
  items):
  - Thrusters: top speed 3.25 → 7 units/sec (5 levels).
  - Electron Injectors: time to top speed 2.5 → 0.75 sec, -0.35 sec per level (5 levels).
    Ships set this directly as `accelerationTime` in `config/ships.ts`; speed climbs
    at a steady rate, so it's exactly the time from a standstill to top speed.
  - Nose Jets: turn radius 2 → 1.1 units (3 levels).
  - Hull Plating: +1 max hull per level, and fills it too (8/10 → 9/11; 5 levels).
  - Matter Magnet: pickup reach 0.15 → 0.75 units (3 levels).
- **Turning** is limited by the `turnRadius` stat: the tightest circle the ship
  can fly at top speed (slower is tighter). Pulling the stick backwards also
  brakes, so U-turns don't need a huge loop. The nose follows the direction of
  travel.
- **Outlaw Sentries** are free-floating gun platforms scattered in a ring
  10–26.5 units out (`ENEMY_FIELD`). Their turrets track you, and their name
  shows above them when you get close (`name` in `config/ships.ts`).
- **Enemies respawn** where they started, `respawnSeconds` after being
  destroyed (180 s for the Outlaw Sentry, so a cleared area stays cleared for a while; set per ship type in `config/ships.ts`).
- **Tidbits** are spawnable map items configured in `config/tidbits.ts`: size,
  health (or unshootable), loot, how many at once, spawn style (fixed spot, or
  drifting across the player's view *as it was at spawn*), lifetime and fade,
  respawn delays, and what touching one does (damage, knockback, a bump,
  timed buffs/nerfs, or being picked up as a reward). The first is the
  **Drifting Asteroid**: it floats across your view at 1–2 u/s for 15–20 s,
  then fades; a replacement comes 60 s after it fades or is shot. Shoot it for
  3–5 Matter. It's solid: ramming it costs 1 hull (with a dust puff)
  and shoves it ahead of you. Nothing spawns while you're in the starting area,
  at a station, or after you've sat still for 5 s (`TIDBIT_SPAWN_RULES`); a due
  spawn waits until that changes, so idling can't farm them. Scenery tidbits
  drift past the same way but can't be shot or touched and ignore those rules:
  a **Derelict Satellite** every 40–60 s and a **Passing Ship** every 1.5–2 min
  (`respawnFrom: 'spawn'`, `followsSpawnRules: false`). They're a bit
  transparent and live on a farther-back parallax layer (`parallax: 0.75`),
  so they slide by slower as you fly and draw behind everything else. Tidbits
  aren't saved; fresh ones spawn on load.
- **Targeting** follows each ship's `targetOrder` (`config/ships.ts`): the
  player's gun prefers enemies, then tidbits. The player's blaster leads
  moving targets; enemy guns don't, so you can still dodge them.
- **Damage you take** pops a red "-N" over your ship, whatever caused it.
- **Missions** are one-time jobs (`config/missions.ts`), run by `world/Missions.ts`.
  A yellow **!** over a station (and on the minimap, pinned to the rim when far
  away) means a job is on offer; dock there and read the offer in its sheet.
  Accepting loads the cargo, which makes the ship heavier (stat modifiers
  tagged `mission:cargo`), and lays out an amber route to the destination,
  marked with a **?**. During a mission the camera eases out (`missionZoom`)
  and looks ahead along the route (`missionLookAhead`, in `CAMERA`), so your
  ship sits low on the screen with the course above it; routes are authored to
  run mostly north, up the phone's long side. Each mission has a time limit (shown in the mission
  panel; red in the last 15 s). Run out of time, lose all your cargo integrity (every point of hull damage hits the cargo
  too) or lose your ship (or, on a `controls: 'free'` mission, leave the route
  for 3 s), and it fails: everything it placed is cleared and you can take it again from the
  giver. Dock at the destination to complete it; completed missions are saved
  and never come back. While missions are being balanced, Settings has a
  **Reset missions** button that makes them all available again (and cancels
  one in progress) without touching anything else. Routes are polylines with a width per corner;
  obstacles are placed by distance along the route and a sideways fraction
  of its half-width, so a route can be reshaped without re-placing them.
- **Middleman** (the first mission): the **Unmarked Freighter** at (−12, 52), north of Adiaphoron,
  (shown on the minimap only by its **!**; it leaves once the job is done) asks you to carry outlaw cargo to **Emporiot**, a Vestaguard trading hub at
  (2, 196), straight north. The route runs through an asteroid belt, a narrow gate, a
  stretch flanked by Outlaw Sentries (hug the far edge to stay out of range)
  and a stretch where asteroids drift across the lane (obstacles only: they
  can't be shot and drop nothing). Speed boosts (a ring with a lightning bolt)
  give 3 s of extra speed, shown as a draining ring around your ship; grabbing
  another restarts the timer rather than stacking. Time limit 80 s. Reward:
  30 Matter. Ambient tidbits don't spawn while a mission is running.
- **Hidden stations** (`hiddenUntilFound`, like Emporiot) stay off the minimap
  until you've been within minimap range of them, or a mission points there.
- **Names** of factions and regions (Outlaw Territory, Vestaguard) live in
  `config/lore.ts`.
- **Saving** is automatic, to this device's localStorage: every 5 s and
  whenever the page is hidden or closed. It keeps your position, hull, Matter,
  upgrades, licenses, which enemies are down (and how long until they return),
  loot still floating, completed missions and stations you've found. A mission
  in progress isn't saved; after a reload it's on offer again. Respawn timers count game time, so they pause while
  the game is closed. Tap your avatar (top-left) for Settings, where **Reset
  game** (tap twice) wipes the save.

HUD: status panel top-left (pilot, hull, Matter, position), weapon buttons top-right,
minimap bottom-left (bottom-right is left free for a right-handed thumb).

## How the game is put together

```
index.html                Page shell (mobile viewport, meta tags, inline icon)
src/main.ts               Entry point (dev builds expose `__game` in the console)
src/style.css             Full-screen canvas, disables scroll/zoom/selection
src/game/
  Game.ts                 Builds the world, wires systems, applies game rules (respawn)
  config/                 Every tunable number lives here
    tuning.ts             Unit size, spawn, respawn, stations, enemy ring, camera, joystick, HUD, minimap
    tidbits.ts            Tidbit catalog: size, health, loot, spawn style, lifetime, contact effects
    missions.ts           One-time missions: text, reward, cargo, route and obstacles
    lore.ts               Faction and region names used in descriptions and mission text
    upgrades.ts           Upgrade catalog: per-level cost and stat modifier
    ships.ts              Ship blueprints: base stats, collision radius, weapons
    weapons.ts            Weapon catalog: damage, range, cooldown, projectile speed/look
  core/                   Game-agnostic building blocks
    Stats.ts              Base values + stackable add/multiply modifiers (upgrades, buffs)
    Health.ts             Damage/heal pool whose max comes from a stat
    Events.ts             Typed publish/subscribe
    Scheduler.ts          Run something after a delay in game time
    math.ts, rng.ts       Vectors, angles, seeded random numbers
  engine/                 Platform plumbing
    Loop.ts               Fixed-timestep (60 Hz) loop
    Screen.ts             Canvas sizing, devicePixelRatio, safe-area insets
    Input.ts, Joystick.ts Pointer/keyboard input and the floating joystick
    Camera.ts             World units ↔ screen pixels, zoom, springy follow
  world/                  Game state and rules, all in world units
    World.ts              Holds ships/projectiles/effects; auto-fire, hits, collisions, events
    Ship.ts               One class for every ship; behaviour is composed in
    controllers.ts        Strategies that steer a ship (player input, stationary turret)
    Weapon.ts             Weapon instance: own stats, reload, target; subclass for new fire patterns
    Projectile.ts         Straight-flying shot with limited range
    shipFactory.ts        Assembles ships from blueprints
    enemyField.ts         Scatters enemy positions around a ring
    effects.ts            Visual-only effects (explosions)
    Pickup.ts             Collectible floating in space (Matter blobs)
    Wallet.ts             Currency balances (Matter, and future currencies)
    loot.ts               Loot tables and ejecting drops when a ship is destroyed
    Tidbit.ts             A spawnable map item (asteroid, later rewards/buffs/nerfs)
    TidbitSpawner.ts      Keeps each tidbit kind topped up; drift paths across the view
    PlayerActivity.ts     Time-based facts about the player (seconds still, since damaged, ...)
    Station.ts            Station interfaces + DockingTracker (emits shipDocked / shipUndocked)
    RepairOutpost.ts      Dockable station that converts Matter to hull at a stat-driven rate
    SpaceStation.ts       Dockable station with upgrades behind a docking license
    Freighter.ts          Dockable cargo ship that gives out missions
    TradingHub.ts         Dockable trading hub (Emporiot); hidden on the minimap until found
    Missions.ts           Mission offers, cargo, route watching, obstacles, success/failure
    Route.ts              A lane with per-corner width: placing things along it, projecting onto it
    RouteController.ts    Mission flying (with hud/HeadingSlider.ts, its steering slider): automatic forward, drag to steer sideways, drag down to brake
  render/                 Drawing only
    WorldRenderer.ts      Ships, shots, range rings, health bars, effects
    hulls.ts              How each ship type looks
    matter.ts             The Matter blob (world and HUD icon)
    position.ts           The ⌖ position icon (canvas + SVG) that separates x and y in readouts
    tidbits.ts            Tidbit visuals (the asteroid)
    stations.ts           Station visuals (repair outpost, its price label, minimap marker)
    spaceStation.ts       Space station visuals (habitat ring, solar arrays, pylons...)
    freighter.ts          The freighter (containers, bridge, nav lights)
    tradingHub.ts         The trading hub (gold core, turning habitat ring, pylons, traffic)
    missions.ts           Mission route band, ! / ? markers, the back-to-route arrow
    Starfield.ts          Parallax background
  progression/
    Upgrades.ts           Purchased upgrade levels; buying spends Matter and adds stat modifiers
    Licenses.ts           Station docking licenses bought with Matter (gate each station's upgrades)
  save/
    SaveData.ts           Versioned save format + validation of loaded JSON
    SaveStore.ts          localStorage load / save / clear (best-effort, never throws)
  ui/                     HTML overlays (for menus that need scrolling and buttons)
    StationUI.ts          Docked hint + slide-up station sheet with license, upgrades or a mission offer
    MissionUI.ts          Banner for mission accepted / complete / failed
    SettingsUI.ts         Top sheet opened from the HUD avatar; Reset game
    SheetDrag.ts          Swipe-down-to-close gesture for the sheet (touch and mouse)
    station-ui.css        Neon styling to match the canvas HUD
  hud/                    Screen-space UI
    Hud.ts                Layout: status panel, weapon buttons, respawn countdown
    WeaponIndicator.ts    Auto-fire button with reload ring
    Minimap.ts            Radar of nearby ships (simple dots, not a scene redraw)
    MissionTracker.ts     Mission panel (cargo, progress) and the off-route countdown
```

**World space.** Positions are in world units with y pointing up; the player
starts at (0, 0). One unit is `UNIT_PX` (50) screen pixels at zoom 1, about
the size of a ship. Only `Camera` converts to pixels, so the view can zoom
without game code changing.

**Ships are composed, not subclassed.** A ship is `Stats` (numbers) + a
`ShipController` (who steers) + `Weapon`s (equipment) + a `Hull` (looks).
A new enemy type is usually a blueprint in `config/ships.ts`, maybe a new
controller or hull, and a factory function.

**Upgrades and consumables** change ship or weapon stats with modifiers
rather than editing base numbers, so they can be undone:

```ts
// +25 max health from an upgrade; remove everything it added later with removeSource.
player.stats.addModifier('maxHealth', { op: 'add', value: 25, source: 'upgrade:armor-1' });
// Fire 20% faster while a consumable lasts.
const undo = player.weapons[0].stats.addModifier('cooldown', { op: 'mul', value: 0.8, source: 'consumable:overdrive' });
undo();
```

**Upgrades are data.** Each entry in `config/upgrades.ts` lists its levels,
each with a Matter cost and a stat modifier (e.g. `{ op: 'add', value: 0.8 }`
on `maxSpeed`). Buying one adds that modifier to the ship, tagged
`upgrade:<id>`, so new upgrades are usually a config entry and maybe an icon.

**Systems talk through events.** `World.events` emits `weaponFired`,
`shipDamaged` and `shipDestroyed`; the player respawn rule in `Game.ts` is
just a `shipDestroyed` listener, and so is dropping loot. `pickupCollected`
fires when something is picked up. Sound, score or achievements can hook in the
same way.

**Loot and magnets.** Each blueprint in `config/ships.ts` has a `loot` table
(e.g. `matter: [3, 5]` blobs). Ships with a `Wallet` collect pickups on
contact, and from further out via the `magnetRange` stat, which upgrades can
raise like any other stat. Drift, pull speed and pickup delay are in `PICKUPS`
in `tuning.ts`.

## Releasing

The production build in `dist/` is a plain static site (one HTML file plus
hashed JS/CSS) with relative paths, so it can be hosted anywhere.

`.github/workflows/deploy.yml` type-checks and builds every push and PR, and
deploys `main` to GitHub Pages:

**https://benz2012.github.io/spaceship-game/**

To release, merge to `main`. The deploy takes about a minute.
