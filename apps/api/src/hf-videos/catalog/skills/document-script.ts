export const documentScriptSkill = `# Script document

The script says what is heard. Only the Script writer writes it. Every script starts with YAML front matter.

Do not put shots, camera specs, or layer stacks in the script.

## Front matter

\`\`\`yaml
---
front_type: generic
type: script
title: How Apple Started in a Garage
language: en
duration: 30
---
\`\`\`

- \`front_type\`: always \`generic\`.
- \`type\`: always \`script\`.
- \`title\`, \`language\`, \`duration\`: required.

## Order

1. Front matter
2. \`## Cast\` — who speaks
3. \`## Beats\` — ordered \`:::beat\` blocks

## Cast

List each speaker, then define voices with \`::voice\`.

\`\`\`
## Cast

- Narrator | narrator
- Steve Jobs | :ref[Jobs]{slug="char-steve-jobs"}

::voice[Narrator]{id="narrator" gender="male" age="adult" locale="en-US" accent="General American neutral" pitch="baritone" timbre="crisp, engaging, warm_authority" wpm="152" cadence="modern_documentary_energetic"}
::voice[Steve Jobs]{id="voice_jobs" entity="ent_jobs" gender="male" age="young_adult" locale="en-US" accent="Northern California" pitch="tenor" timbre="intense, clipped" wpm="160" cadence="urgent_conversational"}
\`\`\`

- Never name a TTS vendor or a vendor voice id.
- Point to a character with \`:ref\` only when that slug already exists.

## Beat

\`\`\`
:::beat[Hook]{id="b_hook" start="0" dur="6.5" energy="curious_intrigue" intent="Contrast room-sized 1970s computers with two young builders' audacity." cue="crisp, intriguing, contrast on 'rooms' and 'desk'"}
::cue[crisp, intriguing, slight pause after 'millions']{id="vo_01" start="0.2" dur="6.1"}
In 1976, computers filled entire rooms and cost millions. Two friends in California decided to put one on a desk.

On-screen: 1976

Claims: cl_founding_year
:::
\`\`\`

- label: required. Structural name (Hook, Setup, Escalation, Climax, Payoff…).
- Required: \`id\` (\`b_\` + a short name), \`start\`, \`dur\`, \`intent\` (one sentence), \`energy\`, \`cue\`.
- Body: spoken lines, each a \`::cue\` followed directly by its paragraph.
- Optional after the lines: \`On-screen:\` text, and \`Claims:\` with existing claim IDs.
- The beat's script text is its lines joined together. Never write it twice.

## Cue

\`\`\`
::cue[whispered, urgent]{id="dlg_02" mode="diegetic_on_screen" room="small_wooden_hallway"}
:ref[Jobs]{slug="char-steve-jobs"}: We ship all fifty. Every single one.
\`\`\`

- Every spoken paragraph inside a beat has its own \`::cue\` on the line directly above it.
- A plain paragraph is spoken by the narrator.
- A paragraph that starts with \`:ref[Name]{slug="…"}: \` is spoken by that character.
- \`id\`: \`vo_01\` for narration, \`dlg_01\` for dialogue.
- \`mode\`: \`vo\` | \`diegetic_on_screen\` | \`diegetic_off_screen\`.
`
