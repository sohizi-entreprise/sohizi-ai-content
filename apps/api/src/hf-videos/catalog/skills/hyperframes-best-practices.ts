export const hyperframesBestPracticesSkill = `# HyperFrames Core Determinism & Schema Best Practices

## 1. How the Deterministic Compiler Works

You do NOT write raw boilerplate HTML documents from scratch. Instead, you call \`updateProjectSettings\` and \`upsertClips\` with structured JSON specs, and the backend compiler deterministically generates the HyperFrames \`index.html\`, runs \`lintHyperframeHtml\`, and validates the static contract.

## 2. Non-Negotiable Determinism Rules

HyperFrames renders videos by seeking frame-by-frame (\`t = frame / fps\`) in arbitrary order across parallel workers.

- **No Wall-Clock APIs**: Never use \`requestAnimationFrame\`, \`Date.now()\`, \`new Date()\`, \`performance.now()\`, or \`setInterval\` in \`customFragment.timelineJs\` or \`customThreeJs\`.
- **No Unseeded Randomness**: Never call \`Math.random()\` or \`crypto.getRandomValues()\`. In \`customFragment.timelineJs\` or \`customThreeJs\`, always use the provided \`random()\` function (which is a seeded \`mulberry32\` PRNG).
- **No Infinite GSAP Repeats**: Never set \`repeat: -1\` in \`gsapTweens\` or \`timelineJs\`. Always compute a finite repeat count: \`Math.floor(clipDuration / cycleDuration) - 1\`.
- **Always Prefer \`fromTo\` over \`from\`**: \`gsap.from({ opacity: 0 })\` on an element that already has \`opacity: 0\` animates \`0 -> 0\` and stays invisible (\`gsap_from_opacity_noop\`). The compiler handles declarative \`elements\` with \`tl.fromTo\` automatically; when writing \`gsapTweens\` or \`timelineJs\`, always use \`fromTo\` with explicit start and end states.
- **Never Animate \`.clip\` Visibility**: The HyperFrames runtime owns \`.clip\` visibility via \`data-start\` and \`data-duration\`. Never animate \`visibility\` or \`display\` on the outer clip container.

## 3. Coordinate System & Sizing

- For \`16:9\` (\`1920x1080\`), center is \`(960, 540)\`. Safe title margins are \`x: [140..1780]\`, \`y: [110..970]\`.
- For \`9:16\` (\`1080x1920\`), center is \`(540, 960)\`. Safe vertical margins are \`x: [80..1000]\`, \`y: [180..1740]\`.
- For \`1:1\` (\`1080x1080\`), center is \`(540, 540)\`.
- Every declarative \`element\` uses \`anchor: "center"\` by default (so \`x, y\` places the center of the element). Use \`anchor: "top-left"\` when aligning left-justified cards or grids.
`
