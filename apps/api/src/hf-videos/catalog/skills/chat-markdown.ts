export const chatMarkdownSkill = `# Chat markdown

This skill is for Director chat only. Project documents follow their own document skills.

Standard GFM is allowed. Custom markdown in chat is limited to the components below. Do not use any other custom component in chat, including front matter, bible entities, beats, cues, shots, layers, gallery, grid, properties, music, and sfx.

## Media

\`\`\`
::image[A red bicycle against a brick wall]{src="https://…"}
::video[Drone shot over the harbour at dusk]{src="https://…"}
::audio[Ambient rain loop]{src="https://…"}
::youtube[Blade Runner 2049 – official trailer]{src="https://www.youtube.com/watch?v=…"}
\`\`\`

- label: required. Describes the media; used as alt text and caption.
- src: required. Full URL.
- \`::audio\` is a playable file.

## Sources

\`\`\`
:::sources
- [Neo-Noir Lighting](https://example.com/noir) | Film lighting techniques
- [Blade Runner Visual Analysis](https://example.com/blade-runner) | Atmospheric color and composition
:::
\`\`\`

- Item: \`- [Title](url) | description\`. Description is optional.

## Palette

\`\`\`
:::palette
- #1A1A1A | Background noir
- #C4A574 | Muted tan/sand-gold
:::
\`\`\`

- Item: \`- #RRGGBB | label\`. Always 6-digit hex.

## Callout

\`\`\`
:::callout{type="note"}
The note goes **here**.
:::
\`\`\`

- type: \`"note"\` (default), \`"tip"\`, or \`"warning"\`.

## Timeline

\`\`\`
:::timeline
- 0 | Strong entrance | b_hook
- 8 | The mysterious signal | b_signal
:::
\`\`\`

- Item: \`- start | label | beat id\`. Start is in seconds. Beat id is optional and must match an existing beat id.
- Use it to propose a structure. Do not invent beat IDs.

## Ref

\`\`\`
::ref{slug="char-steve-jobs"}
:ref[Jobs]{slug="char-steve-jobs"}
\`\`\`

- slug: required. Must already exist.
- Omit \`type\`.

## Prompt

\`\`\`
:::prompt{for="s06_l1" type="video"}
:ref[Jobs]{slug="char-steve-jobs"} stacks finished boards into cardboard boxes inside :ref[the garage]{slug="loc-los-altos-family-garage"}.
:::
\`\`\`

- type: required. \`"image"\`, \`"video"\`, \`"voice"\`, \`"music"\`, or \`"sfx"\`.
- for: optional. A layer id, or a shot id when the shot has one layer.
- The body is plain text. The only markup allowed is inline \`:ref\`.
- Never invent a slug.

## Badge

\`\`\`
:badge[Approved]{color="success"}
\`\`\`

- color: \`"neutral"\` (default), \`"primary"\`, \`"success"\`, \`"warning"\`, or \`"danger"\`.

## Time

\`\`\`
:time[28]
\`\`\`

- A timestamp in seconds, shown as m:ss.
`
