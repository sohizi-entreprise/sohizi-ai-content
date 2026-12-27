export const koliMarkdownSkill = `# Koli markdown

Use this grammar whenever you read or write project documents or chat that contains custom components. Standard markdown (GFM: headings, bold, lists, tables, task lists, links, code) is allowed alongside these components.

## Syntax

- Name, then \`[label]\`, then \`{attributes}\`, with no spaces between them.
  \`::image[A red bicycle]{src="https://…"}\`, never \`::image [A red bicycle] {src=…}\`
- Quote every attribute value, including numbers: \`{span="2"}\`, never \`{span=2}\`.
  If a value contains a double quote, wrap it in single quotes: \`text='He said "go"'\`.
  Write a line break inside a value as \`\\n\`.
- Block components (\`::\` leaf, \`:::\` container) go on their own line, with a blank line before and after.
  A container opens with \`:::name\` and closes with \`:::\` on its own line.
  Exceptions: the \`::layer\` lines inside a shot sit on consecutive lines, and a \`::cue\` sits directly above its line.
- Inline components (\`:\`) sit inside a sentence.
- Times are seconds, up to 2 decimals: \`start="12.5"\`.
- List items start with \`- \`. Fields are separated by \` | \` (space, pipe, space). Optional fields at the end may be left out. A field never contains \` | \`.
- Shared mini-syntaxes inside attribute values:
  - List: \`, \` (comma, space): \`refs="char-steve-jobs, loc-los-altos-family-garage"\`.
  - Key-value: \`key: value; key: value\`: \`params="from_val: 0; to_val: 25000"\`. A value never contains \`;\`.
  - Type and duration: \`type seconds\`: \`trans_in="dissolve 0.35"\`.

Use only the components, attributes, and values named in the skill for the surface you are writing. Never invent them.

## Define with a component, point with ref

- **Define** an item with its own component: \`:::character\`, \`:::beat\`, \`:::shot\`, \`::layer\`, \`::sfx\`.
  Each id is defined once.
- **Point** to an item that already exists with \`ref\`, passing its slug:
  - \`::ref{slug="char-steve-jobs"}\` renders the item's card.
  - \`:ref[the opening shot]{slug="s01"}\` mentions it inline.
  Reference slugs already carry the type prefix (\`char-\`, \`loc-\`, \`obj-\`, \`brand-\`, \`voice-\`, \`font-\`), so \`type\` is omitted.

Never invent an ID. Use only IDs that exist in the project or that are defined earlier in the same document. If there is none, write plain text.

Engineering parameters (exact position and size, blend, opacity, effects, motion amounts and easing, gain, pan, fades, ducking) are never written in markdown. Neither is an asset's source (stock or AI).

## IDs

- Beats: \`b_\` + a short name (\`b_hook\`)
- Scenes: \`sc_\` + two digits (\`sc_03\`)
- Shots: \`s\` + two digits (\`s01\`)
- Layers: shot id + \`_l\` + number (\`s01_l1\`)
- Claims: \`cl_\` + a short name (\`cl_founding_year\`)
- Voices: \`narrator\`, or \`voice_\` + a short name
- Music: \`mus_\` + two digits
- SFX: \`sfx_\` + two digits
- Bible entities: \`ent_\` + a short name

Keep an ID for life. Never renumber a surviving beat, scene, shot, or clip.
`
