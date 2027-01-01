# Style

**In one line:** chunky vinyl toys in a 1960s heist film, set in a doughnut empire at dusk.

## Colour
Only `P` and `ACCENT` from `src/kit/palette.ts`. Ink `#24142f` is the darkest dark; nothing is pure black, pure grey or pure white. Warm light, cool shadow. Glaze pink is Barnaby Glaze's colour and the colour of the main button. Each job has one accent: Muscle tomato, Safecracker mustard, Driver blue, Lookout teal, Inside Man pink.

## Shape
Big, rounded, slightly wrong. Silhouette first. Everything has a bevel (`rbox`, `drum`, `lathe`, `slab`, `tube`). One oversized feature per object. Mitts, never fingers. Doughnuts (`doughnut()`) are the running motif.

## Light
Light the place before dressing it. The recipe proven in `src/games/muscle/lobby.ts`:
1. `LightRig` with one strong warm key from a low side angle. It is the only real-time shadow. Call `rig.follow` on the action.
2. `Scenery` bakes soft lamps, bounce and corner shade into vertices. Keep ambient low (about 0.4 to 0.5) and lamps modest, so sun patches and pools of light read. If a room looks flat, turn baked light **down** before turning the key up.
3. `sunWall` and `sunRoof` are invisible shadow casters that let sun in only through windows.
4. Practicals you can see (`sconce`, `ceilingLamp`, `s.glow`) explain every pool of light.
5. Haze tinted from the mood, never grey. `lightShaft` for windows.
Values: floor mid, walls a little lighter, heroes lighter or more saturated than either.

## Materials
`worldMaterial` (through `Scenery`): plaster wood tile carpet metal panel brick concrete asphalt fabric paint glazed gold. Textures are near-white; colour comes from the `color` you pass. `toyMaterial()` for anything that moves: one shared material, per-vertex colour and finish (`FIN.vinyl matte skin cloth gloss steel brass rubber glow softGlow`). Build with `part(geo, color, finish, place)` then `join([...])`. Glow above 1.5 blooms; use it for lamps, screens and danger only.

Exception: the Safecracker has its own enamel, velvet, brass and toy variants (`src/games/safecracker/`) that pick up light from the laser. The Driver has its own sky, sign sheet, skid mark, headlight, speed-line and tyre-smoke materials (the smoke leans its shading towards the sky, so overlapping puffs read as one bank), and paints its city light per vertex instead of ray-baking it, to load fast. The Inside Man has small shaders for cooking clocks, steam, lamp beams and oven glow. The Lookout has a phone-glass shader, one point light and a glow sprite for the screen, unlit monitors, and 13 extra pixel colours mixed from the palette (`src/games/lookout/pix.ts`). The finale has its own sky, city, firework, paper, portal, light-beam and steam shaders.

## Outlines
A cream outline (`outlineMaterial`) means "you can touch this". Nothing else gets one.

## Motion
Anticipation, snap, overshoot, settle. Springs (`Spring`, `Actor.boing`) over linear tweens. Nothing starts or stops dead.

**Impact recipe:** wind-up; a visible response within 2 frames of input; `feel.freeze(3..6)`; `feel.kick` or `feel.impact(size, direction)`; the target recoils away from the hit; `fx.burst` leaves something behind (`linger`); the sound starts on the hit frame. `feel.impact(1)` is for the game's one big moment. Small things get a small version.

## Interface
Cut paper: cream or mustard shape, 3px ink edge, hard ink shadow below, slightly uneven corners. Classes `btn`, `btn pink` (main action, one per screen), `btn plain`, `card`, `round`, `toast`, `prompt`. Headlines use `.big` (Futura Condensed ExtraBold, capitals). Body is Avenir Next. Text on the phone is never under 13px. Radio is always top centre, clear of thumbs.

## Sound
Click, body, low end, a little room. Shared recipes in `src/audio/sounds.ts`; a game adds its own with `audio.define(name, layers)` in `mount`. Four takes are rendered automatically. Trigger on the frame of the hit.

## Comedy
Everyone is completely serious. Lines are short and specific. Robots are courteous at all times, especially while losing. Never explain a joke. Failure is the funniest outcome, and gets its own gag.

## Signposting help
At the obstacle: the helper comes on the radio with `ui.sayOne(link.from, 'offer', link.offer)` and `ui.help(link, onDecline)` shows who, what and a button. When help is active: `link.active` lines, a toast, and something large and physical in the scene.
