# Cinematography, Camera Choreography & The Density Contract

## 1. The Dwell-and-Sweep Camera Contract

Amateur motion graphics feel like a static slide deck where centered text fades in, sits still, and fades out. Studio-grade HyperFrames videos use **Dwell-and-Sweep** choreography via `cameraRig.waypoints`:

- **Sweep**: Move the 2D stage camera (`focusX`, `focusY`, `scale`, `rotation`) smoothly between focal regions using `ease: "power3.inOut"` or `"expo.inOut"`.
- **Dwell (`dwellSeconds: 1.2` to `2.5`)**: Bring the camera to a genuine rest while the main point lands (the counter finishing its tick, the hero badge stamping in, or kinetic words settling).
- **World Resolves During Dwell**: While the camera rests, secondary motion inside the clip (`idle: { preset: "float" | "breathe" }`, counters, or 3D object rotation) keeps the frame alive so the video never freezes.

## 2. The 3-Role Density Contract

Every major scene clip (`motion-graphic` or `three-scene`) should fulfill three visual roles:

1. **One Focal Element at Display Scale**:
   - Large headline (`fontSize: 84` to `140` on 1080p, ~8-12% of frame width), a hero metric `counter`, or a centerpiece 3D object.
2. **At Least Two Supporting Elements on Staggered Cues**:
   - Eyebrow `badge` (`delay: 0.05`), subtitle or spec `card` (`delay: 0.18`), accent `line` (`preset: "draw-line"`, `delay: 0.28`), or callout pills.
   - Never land all elements at `delay: 0` — stagger entrances by `0.08s–0.16s` so the viewer's eye is guided through the hierarchy.
3. **Depth & Atmosphere**:
   - Use `background.gridPattern: true` and 1–2 subtle `background.glowOrbs` (`opacity: 0.18` to `0.28`, `size: 480` to `760`) to create atmospheric depth behind frosted-glass `card` and `badge` elements.

## 3. Scene-to-Scene Transitions

- Use hard cuts or camera sweeps for normal beat changes.
- Reserve `transitions` (`flash-through-white`, `light-leak`, `whip-pan`, `glitch`, `cinematic-zoom`, `domain-warp`) for 1 or 2 high-impact structural turns (such as transitioning from a problem statement into a 3D product reveal).
