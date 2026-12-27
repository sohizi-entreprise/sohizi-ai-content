export const documentBriefSkill = `# Brief document

The brief says why the video exists. Only the Director writes it. Every brief starts with YAML front matter.

Do not put beats, shots, layers, or a cast list in the brief.

## Front matter

\`\`\`yaml
---
type: brief
title: How Apple Started in a Garage
format: documentary
duration: 30
aspect: "16:9"
audience: curious adults
---
\`\`\`

- \`type\`: always \`brief\`.
- \`title\`, \`format\`, \`duration\`, \`aspect\`, \`audience\`: required once known.
- \`format\`: ad, documentary, ugc, motion_graphic, or another short format name.
- \`duration\`: seconds. Never above 300.
- \`aspect\`: \`"16:9"\` | \`"9:16"\` | \`"1:1"\` | \`"4:5"\` | \`"4:3"\` | \`"2.39:1"\`.
- Quote any string that contains \`:\` or \`#\`.

## Sections

Write these headings, in this order. Keep each section about one question.

1. **Goal** — what the video must achieve, and for whom it succeeds.
2. **Audience** — who watches, what they already know, and what should change for them.
3. **Format and specs** — format, duration, aspect ratio, and delivery constraints.
4. **Tone** — voice, energy, and what the video must never feel like.
5. **Must-haves** — facts, products, lines, logos, or shots that have to appear.
6. **Constraints** — rights, brand limits, banned imagery, language, and things to avoid.
7. **Budget** — spend ceiling and whether the user must approve paid generation.

## Allowed components

- \`:::properties\` for short labelled specs.
- \`:::palette\` for colour options. 6-digit hex only.
- \`:::callout\` for a warning, tip, or note.
- \`:::timeline\` only as a rough planning outline before beats exist.
- \`:::sources\` when the brief cites a page the user supplied.
- Media components when the user attached a file or URL that the brief must keep.

\`\`\`
:::properties{layout="grid"}
- Duration: 30s
- Aspect ratio: 16:9
:::
\`\`\`

Preferences that outlive this video, such as “never use stock music with vocals”, belong in memory, not in the brief.
`
