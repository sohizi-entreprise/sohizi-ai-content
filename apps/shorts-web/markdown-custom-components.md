# Koli markdown contract

These components render in the Tiptap editor and in Koli chat. Standard markdown (GFM: headings, bold, lists, tables, task lists, links, code) is allowed alongside them.

## 1. Rules for every component

- Syntax: name, then [label], then {attributes}, with no spaces between them.
  `::image[A red bicycle]{src="https://…"}`, never `::image [A red bicycle] {src=…}`
- Quote every attribute value, including numbers: `{span="2"}`, never `{span=2}`.
- Block components (`::` leaf, `:::` container) go on their own line, with a blank line before and after.
  A container opens with `:::name` and closes with `:::` on its own line.
  Exception: inside `:::shot`, the `::layer` and `::graphic` lines of the layer stack sit on consecutive lines.
- Inline components (`:`) sit inside a sentence.
- Time attributes are seconds, up to 2 decimals: `start="12.5"`. The renderer displays them as m:ss.
- IDs, attribute names and enum values match the video blueprint schema exactly
  (`b_hook`, `s01`, `s01_l1`, `ent_thomas`, `narrator`, `dur`, `lens_mm`, `medium_cu`).
- List items start with "- ". Fields are separated by " | " (space, pipe, space). Optional fields at the end
  may be left out. A field never contains " | ".
- Comma-separated attribute values use ", " (comma, space): `refs="char-thomas-farriner, loc-farriner-s-bakery"`.
- Use only the components, attributes and values listed here. Never invent them.
- Never invent an ID. Use only IDs that exist in the project blueprint or context. If there is none, write plain text.

## 2. Two forms for blueprint components

beat, shot, layer, graphic, music, sfx and ref each have two forms:

- **ID-only leaf: rendered from the blueprint.** `::shot{id="s01"}`. Use it to show or refer to
  something that already exists. Write nothing else; the app draws the card from project data.
- **Full form: written by hand.** Use it while planning or writing new content. It saves back into the blueprint.

Engineering parameters (position, blend, opacity, effects, motion, gain, pan, ducking, room) are never
written in markdown. Neither is the source of an asset (stock or AI).

---

## 3. Media

::image[A red bicycle against a brick wall]{src="https://…"}
::video[Drone shot over the harbour at dusk]{src="https://…"}
::audio[Ambient rain loop]{src="https://…"}
::youtube[Blade Runner 2049 – official trailer]{src="https://www.youtube.com/watch?v=…"}

- label: required. Describes the media; used as alt text and caption.
- src: required. Full URL.
- `::audio` is a playable file. For planned music or sound design, use `:::music` / `::sfx`.

## 4. Sources — web sources and references

:::sources

- [Neo-Noir Lighting](https://example.com/noir) | Film lighting techniques
- [Blade Runner Visual Analysis](https://example.com/blade-runner) | Atmospheric color and composition
  :::

- Item: - [Title](url) | description. Description is optional.

## 5. Palette

:::palette

- #1A1A1A | Background noir
- #C4A574 | Warm key light
  :::

- Item: - #RRGGBB | label. Always 6-digit hex.

## 6. Gallery — image grid / moodboard

:::gallery{cols="3"}
::image[Wet neon street]{src="https://…"}
::image[Silhouette in doorway]{src="https://…"}
::image[Rain on glass]{src="https://…"}
:::

- cols: "2", "3" (default) or "4".
- Contains only `::image` and `::video` lines.

## 7. Grid — mixed layout (use gallery when it is only images)

::::grid{cols="3"}
:::col
::image[Wet neon street]{src="https://…"}
:::
:::col{span="2"}
Text goes here.
:::
::::

- grid uses four colons; col uses three.
- cols: "1" to "4", default "2". span: "1" up to cols, default "1".
- A col never contains another grid. Grid is the only component that nests containers.

## 8. Properties — labelled values, short or long

:::properties{layout="grid"}

- Duration: 8s
- Aspect ratio: 16:9
- Camera: Wide shot
  :::

:::properties{layout="stacked"}

- Visual style: 1970s neo-noir cinematography with deep shadows, wet pavement and subtle analog film grain.
- Camera movement: Slow, deliberate tracking shots.
  :::

- Item: - Label: value. One item per line, with no line breaks inside a value. Split at the first ": ".
- layout: "grid" (default), "list", "inline" or "stacked".
  - Every value is a few words → "grid" ("list" for a vertical list, "inline" for one row).
  - Any value is a full sentence → "stacked".
- Use it for project settings (aspect, fps, dur) and the master look (contrast, sat, shadows, highlights, texture).

## 9. Callout

:::callout{type="note"}
The note goes **here**.
:::

:::callout{type="avoid"}

- Modern street lighting
- Visible zips or plastics
  :::

- type: "note" (default), "tip", "warning" or "avoid".
- "avoid" holds a list of things that must never appear (blueprint `style.avoid`).

## 10. Timeline

Full multi-track timeline rendered from the blueprint (beats, shots, speech, music, sfx):

::timeline

Planning list, before a blueprint exists:

:::timeline

- 0 | Strong entrance | b_hook
- 8 | The mysterious signal | b_signal
- 12 | Entering the abandoned city | b_city
  :::

- Item: - start | label | beat id. Start is in seconds. Beat id is optional and must match a beat id.
- A beat ends where the next one starts.

## 11. Beat — narrative unit and its script

:::beat[Hook]{id="b_hook" start="0" dur="6.5" energy="low_tense" intent="Pull the viewer in with an unlikely cause"}
::cue[quiet, close to the mic]

In 1666, one London bakery burned down a city.

::cue[harder, faster]
:ref[Thomas]{slug="char-thomas-farriner"}: I banked the oven myself. I swear it.
:::

- label: required, the structural name (Hook, Setup, Escalation, Climax, Payoff…).
- id: required. start, dur: required, in seconds. energy, intent: optional.
- Body: one paragraph per spoken line.
  - A plain paragraph is spoken by the narrator.
  - A paragraph that starts with `:ref[Name]{slug="…"}: ` is dialogue, spoken by the voice linked to that entity.
- A `::cue` applies to the lines after it, until the next cue. The first cue is also the beat's default cue.
- Leaf form: `::beat{id="b_hook"}`

## 12. Cue — delivery direction

::cue[fast pace, calm]

- Short comma-separated phrases describing how lines are performed.
- Goes on its own line inside a beat, before the lines it applies to.

## 13. Shot — one visual cut

:::shot[Oven at night]{id="s01" beat="b_hook" start="0" dur="3.5" size="cu" angle="low" move="slow_push_in" lens_mm="50" trans="fade_black"}
::image[Glowing oven door in a dark bakery]{src="https://…"}

Embers pulse behind a cast-iron door; flour dust drifts through a single shaft of moonlight.

::layer[Cast-iron oven door at night, embers pulsing behind the grate]{id="s01_l1" role="b_roll" kind="video" look="cinematic_stylized" refs="loc-farriner-s-bakery"}
::layer[Drifting embers and flour dust]{id="s01_l2" role="atmosphere" kind="video" look="isolated_vfx_element" mode="blended_overlay"}
::graphic[London, 2 September 1666]{id="s01_l3" type="headline_title" in="0.8" font="display"}
:::

- label: required. id, beat, start, dur: required.
- size: required. extreme_cu | cu | medium_cu | medium | medium_wide | wide | aerial_wide
- angle: required. eye_level | low | high | top_down | dutch | ots
- move: required. e.g. static, slow_push_in, slow_pull_out, pan_left, pan_right, tilt_up, handheld, orbit
- lens_mm: required. 35mm-equivalent focal length, e.g. "24", "35", "50", "85".
- Optional: eyeline (none | center | frame_left | frame_right | off_camera), dof (shallow | medium | deep),
  light (short text).
- trans: optional incoming transition: fade_black | fade_white | dissolve | whip_pan | luma_wipe | match_cut | flash.
  Leave it out for a hard cut.
- Body, in this order:
  1. Optional `::image` or `::video` preview frame.
  2. A description of the whole shot (one paragraph).
  3. The layer stack: `::layer` and `::graphic` lines, bottom to top. Line order is the z-order.
- Shots never sit inside beats; the `beat` attribute links them.
- Leaf form: `::shot{id="s01"}`

## 14. Layer — one visual element in a shot

::layer[Cast-iron oven door at night, embers pulsing behind the grate]{id="s01_l1" role="b_roll" kind="video" look="cinematic_stylized" refs="loc-farriner-s-bakery"}

- Only inside `:::shot`, one per line, bottom to top.
- label: required. An objective visual description of subject, action and composition.
- id: required, the shot id + "_l" + number: s01_l1, s01_l2…
- role: required. a_roll | b_roll | explainer | title_card | callout | caption | atmosphere | background
- kind: required. video | image | vector_motion | typography | screen_capture | procedural
- look: required. photorealistic_live | cinematic_stylized | archival_vintage | 3d_cgi_render | 2d_illustrated |
  flat_vector_graphic | typographic | digital_screen_ui | isolated_vfx_element
- Optional:
  - mode: full_frame (default) | framed_pip | alpha_cutout | alpha_overlay | blended_overlay | track_matte
  - in, out: seconds from the start of the shot (defaults: "0" and the end of the shot).
  - refs: comma-separated reference slugs that appear in the layer, e.g. "char-thomas-farriner, loc-farriner-s-bakery".
  - specificity: generic | contextual | bespoke. Default: "bespoke" when refs is set, otherwise "generic".
- For on-screen text and motion graphics use `::graphic`, not `::layer`.
- Leaf form outside a shot: `::layer{id="s01_l1"}`

## 15. Graphic — on-screen text and motion graphics (a layer)

::graphic[Thomas Farriner — Baker to King Charles II]{id="s03_l3" type="lower_third" in="1.2" font="label"}
::graphic[13,200 houses destroyed]{id="s07_l2" type="metric_counter"}

- Only inside `:::shot`, in the layer stack like `::layer`.
- label: required. The exact text shown on screen, spelled exactly as it should appear.
- id: required, a layer id (s03_l3).
- type: required. headline_title | lower_third | callout_badge | metric_counter | geospatial_map |
  chart_diagram | kinetic_caption | ui_mockup | custom_vector
- Optional: in, out (seconds from the start of the shot), font (a font token id from the bible,
  e.g. display, label, body, caption).
- Leaf form outside a shot: `::graphic{id="s03_l3"}`

## 16. Prompt — generation prompt the user can edit and run

:::prompt{for="s01_l1" type="video"}
Low-angle close-up of :ref[the bakery]{slug="loc-farriner-s-bakery"} oven at night, embers pulsing behind the door, flour dust in a shaft of moonlight, 50mm, shallow depth of field, subtle 35mm grain.
:::

:::prompt{for="s04_l1" type="image"}
:ref[Thomas]{slug="char-thomas-farriner"} stands in the doorway of :ref[the bakery]{slug="loc-farriner-s-bakery"}, lit by the orange glow of the fire behind him, medium shot, eye level.
:::

- type: required. "image", "video", "voice", "music" or "sfx".
- for: optional. A layer id (s01_l1), or a shot id when the shot has one layer.
- The body is plain text. The only markup allowed is inline `:ref`.
- `:ref` attaches that entity's reference images to the generation and reads as its label in the
  prompt text. Use it for every character, location, object or brand that must stay consistent.
  The label is the words as they should read in the sentence ("Thomas", "the bakery").
- Use `:ref` only for entities that appear in the result. Never invent an id; if there is none, describe it in plain words.

## 17. Music — score and music beds

:::music[Smouldering tension bed]{id="m01" start="0" dur="32" bpm="70" mood="tense, ominous" instruments="cello, low drums"}
Low cello drone with a slow heartbeat pulse, building to a dissonant swell at the climax.
:::

- label, id, start, dur: required.
- bpm: optional; leave it out for free-time or ambient music. mood, instruments: optional, comma-separated.
- Body: the arrangement and emotional arc.
- Leaf form: `::music{id="m01"}`

## 18. SFX — ambience, foley, punctuation, UI sounds

::sfx[Crackling embers]{id="sfx_01" cat="ambience" start="0" dur="6"}
::sfx[Heavy wooden door slam]{id="sfx_04" cat="foley" start="12.4"}

- label: required, the sound's description. id, cat, start: required. dur: optional.
- cat: ambience | foley | punctuation | ui
- Leaf form: `::sfx{id="sfx_01"}`

## 19. Ref — anything in the continuity bible

Block card:

::ref{slug="char-thomas-farriner"}
::ref{slug="voice-narrator"}

Inline chip:

:ref[Thomas]{slug="char-thomas-farriner"}

- slug: required. The project reference slug, e.g. `char-thomas-farriner` or `voice-narrator`.
  The prefix already names the type, so `type` is omitted.
- Inline label: the display text, usually the canonical name.
- At the start of a paragraph inside `:::beat`, `:ref[Name]{slug="…"}: ` marks a dialogue line (see Beat).
- Inside `:::prompt`, `:ref` attaches the entity's reference images to the generation (see Prompt).
- Never invent a slug. If none exists, write plain text.

## 20. Badge

:badge[Approved]{color="success"}

- color: "neutral" (default), "primary", "success", "warning" or "danger".

## 21. Time

:time[28]

- A timestamp in seconds, shown as m:ss (0:28). Clicking it seeks the preview.

---

## Blueprint mapping

| Component                | Blueprint                                                          |
| ------------------------ | ------------------------------------------------------------------ |
| :::properties            | project, project.look                                              |
| :::palette               | bible.style.palette                                                |
| :::callout{type="avoid"} | bible.style.avoid                                                  |
| ::ref / :ref             | bible.entities, bible.voices                                       |
| :::beat                  | beats[] (+ its audio.speech clips)                                 |
| beat paragraph           | audio.speech[] (one clip per paragraph)                            |
| ::cue                    | Beat.cue (first cue), SpeechClip.cue                               |
| :::shot                  | shots[], Shot.cam, Shot.trans_in, Shot.desc                        |
| ::layer                  | Shot.layers[] (z from line order)                                  |
| ::graphic                | Shot.layers[] with Layer.graphic (kind typography / vector_motion) |
| :::prompt                | generation request for a layer; :ref → reference images            |
| :::music                 | audio.music[]                                                      |
| ::sfx                    | audio.sfx[]                                                        |
| ::timeline               | the full blueprint timeline                                        |

Derived by the app, never written in markdown: Layer.lip_sync (characters in a layer's refs who speak during the shot),
Layer.sync, Layer.z, SpeechClip.id / voice / start / dur, Shot.trans_out (the next shot's trans).
