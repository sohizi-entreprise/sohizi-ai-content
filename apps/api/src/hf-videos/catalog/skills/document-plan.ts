export const documentPlanSkill = `# Plan document

The plan says how the video is built. Only the Planner writes it. Every plan starts with YAML front matter.

Do not put shot camera specs, layer stacks, or generation prompts in the plan. Those belong on the storyboard.

## Front matter

\`\`\`yaml
---
front_type: generic
type: plan
title: How Apple Started in a Garage
duration: 30
aspect: "16:9"
---
\`\`\`

- \`front_type\`: always \`generic\`.
- \`type\`: always \`plan\`.
- \`title\`, \`duration\`, \`aspect\`: required.

## Sections

Write these headings, in this order.

1. **Overview** — how the video is built, in a few sentences. \`:::timeline\` may appear here only as a planning outline before scenes are stable.
2. **Scenes** — ordered scene blocks. This is the body of the plan.
3. **References** — guides to imitate, never shown in the cut. Each has a role and the scenes it applies to.
4. **Asset requirements** — files the cut will need, each tied to a scene ID.
5. **Sound** — planned music and effects. Use \`:::music\` and \`::sfx\` when those items are defined here.

## Scene

Each scene is a heading with a stable ID, then labelled fields. Do not invent a \`:::scene\` component.

\`\`\`
## sc_03 Product reveal

- Purpose: Show the finished board in the user's hands.
- Beats: b_reveal
- Duration: 8
- References: obj-apple-i-computer, loc-los-altos-family-garage
- Assets: hero still of the board; room tone
- Summary: Hands turn the board toward camera.
\`\`\`

- Heading: \`sc_\` + two digits, then a short name.
- \`Purpose\`: why this scene exists.
- \`Beats\`: beat IDs this scene covers. Empty only when the project has no script.
- \`Duration\`: target seconds.
- \`References\`: existing reference slugs.
- \`Assets\`: required files, in plain language. Do not mark stock or AI.
- \`Summary\`: one line for the digest.

Keep scene IDs for life. Never say “the third scene”.

## References

\`\`\`
- obj-apple-i-computer | object | sc_03, sc_04 | Match the user's product photo
\`\`\`

- Fields: slug | role | scene IDs | note.
- Role: style, character, brand, pacing, location, or object.
- When a reference needs a new file, add an asset requirement that names the reference ID.

## Asset requirements

\`\`\`
- sc_03 | image | hero still of the finished board | fulfils obj-apple-i-computer
- sc_03 | voice | narration for b_reveal
\`\`\`

- Fields: scene ID | type | requirement | optional \`fulfils\` reference ID.
- Type: image, video, voice, music, sfx, or motion.
`
