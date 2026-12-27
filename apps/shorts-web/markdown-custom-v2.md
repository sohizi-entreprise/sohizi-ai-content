# Koli markdown contract

These components render in the Tiptap editor and in Koli chat. Standard markdown (GFM: headings, bold, lists, tables, task lists, links, code) is allowed alongside them.

## 1. Rules for every component

- Syntax: name, then [label], then {attributes}, with no spaces between them.
  `::image[A red bicycle]{src="https://…"}`, never `::image [A red bicycle] {src=…}`
- Quote every attribute value, including numbers: `{span="2"}`, never `{span=2}`.
  If a value contains a double quote, wrap it in single quotes: `text='He said "go"'`.
  Write a line break inside a value as `\n`.
- Block components (`::` leaf, `:::` container) go on their own line, with a blank line before and after.
  A container opens with `:::name` and closes with `:::` on its own line.
  Exceptions: the `::layer` lines inside a shot sit on consecutive lines, and a `::cue` sits directly above its line.
- Inline components (`:`) sit inside a sentence.
- Times are seconds, up to 2 decimals: `start="12.5"`. The renderer displays them as m:ss.
- IDs, attribute names and enum values match the video blueprint schema exactly
  (`b_hook`, `s01`, `s01_l1`, `vo_01`, `ent_jobs`, `narrator`, `dur`, `lens_mm`, `medium_cu`).
- List items start with "- ". Fields are separated by " | " (space, pipe, space). Optional fields at the end
  may be left out. A field never contains " | ".
- Shared mini-syntaxes inside attribute values:
  - List: ", " (comma, space): `refs="char-steve-jobs, loc-los-altos-family-garage"`.
  - Key-value: "key: value; key: value": `params="from_val: 0; to_val: 25000"`. A value never contains ";".
  - Type and duration: "type seconds": `trans_in="dissolve 0.35"`, `motion="enter: fade_in 0.35"`.
- Use only the components, attributes and values listed here. Never invent them.
- Never invent an ID. Use only IDs that exist in the project blueprint or that are defined earlier in the
  same document. If there is none, write plain text.

## 2. Define with a component, point with ref

- **Define** an item with its own component: `:::character`, `:::beat`, `:::shot`, `::layer`, `::sfx`…
  Definitions save into the blueprint. Each id is defined once.
- **Point** to an item that already exists with `ref`, passing its slug:
  - `::ref{slug="char-steve-jobs"}` renders the item's card from project data.
  - `:ref[the opening shot]{slug="s01"}` mentions it inline.
    The app looks the slug up in the project. Reference slugs already carry the type
    prefix (`char-`, `loc-`, `obj-`, `brand-`, `voice-`, `font-`), so `type` is omitted.

Engineering parameters (exact position and size, blend, opacity, effects, motion amounts and easing, gain,
pan, fades, ducking) are never written in markdown. Neither is an asset's source (stock or AI).

---

## 3. Blueprint header — frontmatter

A blueprint document starts with YAML frontmatter holding the project, its look, its fulfilment
preferences and its global style. Only in blueprint documents, never in chat.

---

v: "2.1"
id: story-of-apple-1976
title: How Apple Started in a Garage (1976)
archetype: historical_doc_short
w: 1920
h: 1080
aspect: "16:9"
fps: 30
dur: 30
look:
contrast: warm_filmic_medium_high
sat: rich_70s_kodachrome
shadows: warm_umber
highlights: golden_tungsten
texture: 16mm_kodachrome_grain
prefs:
generic_broll: stock_then_ai
context_broll: ai
vfx: stock
graphics: code
slow_scenes: still_with_motion
music: stock
style:
desc: Mid-1970s Silicon Valley documentary aesthetic; warm Kodachrome sunlight, tungsten desk lamps.
palette: ["#14110F", "#3A2618", "#D97B29"]
avoid: [modern MacBooks, LCD flatscreens, smartphones]
---

- All keys are required and use the schema's names and enum values.
- aspect: "16:9" | "9:16" | "1:1" | "4:5" | "4:3" | "2.39:1". fps: 24 | 25 | 30 | 60.
- prefs.generic_broll: stock_then_ai | stock_only | ai_only. prefs.context_broll: ai | stock_then_ai.
  prefs.vfx: stock | procedural | ai. prefs.graphics: code | ai_image.
  prefs.slow_scenes: still_with_motion | full_video. prefs.music: stock | ai.
- Quote any string that contains ":" or "#" (aspect ratios, hex colors).
- palette: 6-digit hex only. avoid: things that must never appear.

## 4. Media

::image[A red bicycle against a brick wall]{src="https://…"}
::video[Drone shot over the harbour at dusk]{src="https://…"}
::audio[Ambient rain loop]{src="https://…"}
::youtube[Blade Runner 2049 – official trailer]{src="https://www.youtube.com/watch?v=…"}

- label: required. Describes the media; used as alt text and caption.
- src: required. Full URL.
- `::audio` is a playable file. For planned music or sound design, use `:::music` / `::sfx`.

## 5. Sources — web sources and references

:::sources

- [Neo-Noir Lighting](https://example.com/noir) | Film lighting techniques
- [Blade Runner Visual Analysis](https://example.com/blade-runner) | Atmospheric color and composition
  :::

- Item: - [Title](url) | description. Description is optional.

## 6. Palette

:::palette

- #1A1A1A | Background noir
- #C4A574 | Muted tan/sand-gold
  :::

- Item: - #RRGGBB | label. Always 6-digit hex.
- For moodboards and options. The project palette lives in frontmatter (`style.palette`).

## 7. Gallery — image grid / moodboard

:::gallery{cols="3"}
::image[Wet neon street]{src="https://…"}
::image[Silhouette in doorway]{src="https://…"}
::image[Rain on glass]{src="https://…"}
:::

- cols: "2", "3" (default) or "4".
- Contains only `::image` and `::video` lines.

## 8. Grid — mixed layout (use gallery when it is only images)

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

## 9. Properties — labelled values, short or long

:::properties{layout="grid"}

- Duration: 8s
- Aspect ratio: 16:9
  :::

- Item: - Label: value. One item per line, with no line breaks inside a value. Split at the first ": ".
- layout: "grid" (default), "list", "inline" or "stacked".
  - Every value is a few words → "grid" ("list" for a vertical list, "inline" for one row).
  - Any value is a full sentence → "stacked".
- General-purpose; it doesn't map to the blueprint. Project settings go in frontmatter.

## 10. Callout

:::callout{type="note"}
The note goes **here**.
:::

- type: "note" (default), "tip" or "warning".

## 11. Timeline — planning outline

:::timeline

- 0 | Strong entrance | b_hook
- 8 | The mysterious signal | b_signal
  :::

- Item: - start | label | beat id. Start is in seconds. Beat id is optional and must match a beat id.
- Use it only to propose a structure before beats exist. Never use it in a blueprint document:
  there, the beats are the timeline.

---

## Bible — entities, voices and fonts

Shared rules for character, location, object and brand:

- label: required, the canonical name.
- id: required, "ent_" + a short name: ent_jobs, ent_garage.
- Body: required. A visual description of everything the attributes don't cover, written so that
  independent shots match. Then optional reference images as `::image` lines.
- Attributes are the details that must never drift between shots. Keep them short and concrete.

## 12. Character

:::character[Steve Jobs]{id="ent_jobs" age="21" gender="male" build="lean" hair="shoulder-length dark brown, light beard and mustache" skin_tone="dark"}
Calm, intense stare; often leans on the workbench with crossed arms.
Wears faded denim jeans, unbuttoned plaid flannel shirt over white tee

::image[Reference portrait]{src="https://…"}
:::

- Required attributes: id, age (a number or a range like "40s"), gender (male | female | neutral), build, hair, skin_tone.
- The body describe features features (face and distinguishing marks, e.g. "round wire glasses, scar over left eyebrow") and Wardrobe,
- Optional: refence image (if present) and voice (::voice)

## 13. Location

:::location[Los Altos Family Garage]{id="ent_garage" setting="interior"}
Cluttered wooden workbenches, pegboards with hand tools, cardboard parts boxes, a tungsten overhead bulb and daylight from the open garage door.

::image[Reference image]{src="https://…"}
:::

- Required: id, setting (interior | exterior | mixed).
- Optional: image.

## 14. Object

:::object[Apple I Computer]{id="ent_apple_one" material="green fiberglass PCB, wooden enclosure" scale="desktop"}
Bare circuit board covered in black DIP microchips with hand-soldered wiring, attached to a small monochrome CRT monitor.
::image[Reference image]{src="https://…"}
:::

- Required: id, material.
- Optional: image

## 15. Brand

:::brand[Apple Computer Co.]{id="ent_apple_brand"}
1976 logo era: Newton under the apple tree, in a hand-drawn engraving style.

::image[Logo]{src="https://…"}
:::

- Required: id, colors (hex list).
- Can include: font, image, color palette and other markdown elements.

## 16. Voice

::voice[Narrator]{id="narrator" gender="male" age="adult" locale="en-US" accent="General American neutral" pitch="baritone" timbre="crisp, engaging, warm_authority" wpm="152" cadence="modern_documentary_energetic"}
::voice[Steve Jobs]{id="voice_jobs" entity="ent_jobs" gender="male" age="young_adult" locale="en-US" accent="Northern California" pitch="tenor" timbre="intense, clipped" wpm="160" cadence="urgent_conversational"}

- label: required, display name.
- Required:
  - id: "narrator", or "voice_" + a short name.
  - gender: male | female | neutral
  - age: child | young_adult | adult | middle_aged | elderly
  - locale: BCP-47, e.g. en-US, en-GB.
  - accent: regional or dialect description.
  - pitch: bass | baritone | tenor | alto | mezzo | soprano | mid
  - timbre: a list of traits.
  - wpm: words per minute (typically 130–165).
  - cadence: rhythm and phrasing style.
- entity: the character id this voice belongs to. Leave it out for a narrator.
- Never name a TTS vendor or a vendor voice id.

## 17. Font

::font[Playfair Display]{id="display" size="116" weight="700" width="normal"}

- label: required, the exact font family name.
- Required: id (e.g. display, label, body, caption, mono), size (px at canvas resolution),
  weight (100–900 in steps of 100), width (condensed | normal | expanded).

---

## 18. Ref — point to anything with a slug

Card:

::ref{slug="char-steve-jobs"}
::ref{slug="s03"}

Inline mention:

:ref[Jobs]{slug="char-steve-jobs"}
:ref[the opening shot]{slug="s01"}

- slug: required. For project references this is the reference slug, e.g. `char-steve-jobs`.
  For blueprint items it is the item id (`s01`, `b_hook`, `s01_l1`, `mus_01`, `sfx_02`).
- type: omit it. The slug prefix already names the reference type:
  `char` character, `loc` location, `obj` object, `brand` brand, `voice` voice, `font` font.
- Inline label: the words as they read in the sentence.
- Special uses:
  - At the start of a paragraph inside `:::beat`, `:ref[Name]{slug="…"}: ` marks a dialogue line (see Cue).
  - Inside `:::prompt`, a character, location, object or brand ref attaches that entity's
    reference images to the generation (see Prompt).
- The slug must already exist. Never invent one; if none exists, write plain text.

## 19. Beat — narrative unit

:::beat[Hook]{id="b_hook" start="0" dur="6.5" energy="curious_intrigue" intent="Contrast room-sized 1970s computers with two young builders' audacity." cue="crisp, intriguing, contrast on 'rooms' and 'desk'"}
::cue[crisp, intriguing, slight pause after 'millions']{id="vo_01" start="0.2" dur="6.1"}
In 1976, computers filled entire rooms and cost millions. Two friends in California decided to put one on a desk.
:::

- label: required, the structural name (Hook, Setup, Escalation, Climax, Payoff…).
- Required: id ("b_" + a short name), start, dur, intent (one sentence),
  energy (e.g. low_tense, rising_urgent, high_climax), cue (the default delivery for the whole beat).
- Body: the spoken lines, each one a `::cue` followed directly by its paragraph (see Cue).
- The beat's script text is its lines joined together; never write it twice.

## 20. Cue — one spoken line

::cue[warm, inspiring resolve, gentle slowdown on final phrase]{id="vo_04" start="23.7" dur="5.5"}
No investors, no factory—just two Steves, fifty circuit boards, and the spark that started personal computing.

::cue[whispered, urgent]{id="dlg_02" mode="diegetic_on_screen" room="small_wooden_hallway"}
:ref[Jobs]{slug="char-steve-jobs"}: We ship all fifty. Every single one.

- Every spoken paragraph inside a beat has its own `::cue` on the line directly above it.
- label: required. The delivery direction for this line, as short comma-separated phrases.
- Speaker:
  - A plain paragraph is spoken by the narrator voice.
  - A paragraph that starts with `:ref[Name]{slug="…"}: ` is spoken by the voice whose
    entity is that character.
  - voice (optional): a voice id. Use it only when there is more than one narrator.
- Optional:
  - id: vo_01, vo_02… for narration; dlg_01, dlg_02… for dialogue.
  - start: absolute seconds. dur: seconds.
  - mode: vo | diegetic_on_screen | diegetic_off_screen. Default: vo for the narrator,
    diegetic_on_screen for characters.
  - room: acoustic space for diegetic speech, e.g. small_wooden_hallway, open_street.

## 21. Shot — one visual cut

:::shot[Mainframe room]{id="s01" beat="b_hook" start="0" dur="3.2" size="wide" angle="eye_level" eyeline="none" move="slow_push_in" lens_mm="28" dof="deep" light="Cool sterile overhead fluorescent lab lighting" trans_in="fade_black 0.4"}
::image[Preview frame]{src="https://…"}

A towering 1970s mainframe room; the year and its price slam onto the screen.

::layer[1970s mainframe room filled with towering magnetic tape cabinets, spinning reels and blinking bulbs.]{id="s01_l1" role="b_roll" kind="video" look="archival_vintage" tags="1970s mainframe, tape reels" motion="active: scale"}
::layer[Bold serif year numeral centered over the room with a clean shadow.]{id="s01_l2" role="title_card" kind="typography" look="typographic" mode="alpha_overlay" in="0.2" out="3" graphic="headline_title" text="1976" font="display" color="#F4EFE6" accent="#E8B968" pos="center" sync="word: 1976" motion="enter: fade_in 0.35; exit: fade_out 0.25"}
:::

- label: required, a short name for the shot. Required: id ("s" + 2 digits), beat, start, dur.
- Camera, all required:
  - size: extreme_cu | cu | medium_cu | medium | medium_wide | wide | aerial_wide
  - angle: eye_level | low | high | top_down | dutch | ots
  - eyeline: none | center | frame_left | frame_right | off_camera
  - move: e.g. static, slow_push_in, slow_pull_out, pan_left, pan_right, tilt_up, handheld, orbit
  - lens_mm: 35mm-equivalent focal length, e.g. "24", "35", "50", "85".
  - dof: shallow | medium | deep
  - light: short text (key and fill direction, motivation, colour).
- Transitions, optional: "type seconds".
  - type: fade_black | fade_white | dissolve | whip_pan | luma_wipe | match_cut | flash.
  - trans_in: incoming. Leave it out for a hard cut.
  - trans_out: only on the last shot, or when different from the next shot's trans_in.
- Body, in this order:
  1. Optional `::image` or `::video` preview frame.
  2. Required: a one-paragraph description of the whole shot.
  3. The layer stack: `::layer` lines, bottom to top. Line order is the z-order.
- Shots never sit inside beats; the `beat` attribute links them.

## 22. Layer — one visual element in a shot (footage, image, graphic, text, UI)

::layer[Close-up of Steve Wozniak soldering a chip onto the green Apple I board as rosin smoke rises.]{id="s03_l1" role="b_roll" kind="video" look="cinematic_stylized" refs="char-steve-wozniak, obj-apple-i-computer, loc-los-altos-family-garage"}
::layer[Animated purchase-order ledger: a counter climbs to $25,000 beside a 30 DAYS deadline stamp.]{id="s05_l1" role="explainer" kind="vector_motion" look="flat_vector_graphic" graphic="metric_counter" text="$25,000" font="mono" params="from_val: 0; to_val: 25000; units: 50 APPLE I BOARDS; deadline: 30 DAYS" sync="word: twenty-five; offset: -0.4"}

- Only inside `:::shot`, one per line, bottom to top.
- label: required. An objective visual description of subject, action, composition or graphic behaviour.
- Required:
  - id: shot id + "_l" + number: s01_l1, s01_l2…
  - role: a_roll | b_roll | explainer | title_card | callout | caption | atmosphere | background
  - kind: video | image | vector_motion | typography | screen_capture | procedural
  - look: photorealistic_live | cinematic_stylized | archival_vintage | 3d_cgi_render | 2d_illustrated |
    flat_vector_graphic | typographic | digital_screen_ui | isolated_vfx_element
- Optional:
  - mode: full_frame (default) | framed_pip | alpha_cutout | alpha_overlay | blended_overlay | track_matte
  - in, out: seconds from the start of the shot (defaults: 0 and the end of the shot).
  - refs: slugs of the characters, locations, objects and brands visible in this layer. Only what is actually seen.
  - specificity: generic | contextual | bespoke. Default: bespoke when refs or graphic is set, otherwise generic.
  - tags: 2–5 search keywords.
  - pos: center | top_left | top_right | bottom_left | bottom_right | bottom_center | top_center.
  - motion: "enter: type seconds; active: type; exit: type seconds".
    Types: fade_in, fade_out, slide_up, scale, zoom_2d, parallax_2_5d… Amounts and easing are set in the app.
  - sync: what the layer's in-point snaps to.
    - "word: phrase": the target word, written last, with words before it if needed so the phrase
      occurs exactly once in the script.
    - "shot: s04".
    - Add "; offset: seconds" to shift it (negative = earlier).
- Graphic payload, when the layer shows designed text or data:
  - graphic: headline_title | lower_third | callout_badge | metric_counter | geospatial_map | chart_diagram |
    kinetic_caption | ui_mockup | custom_vector
  - text: required with graphic. The exact on-screen text, spelled exactly as it should appear; `\n` for line breaks.
  - Optional: font (a font id), color and accent (hex, from the palette),
    params (key-value, e.g. "subtext: LOS ALTOS, CALIFORNIA" or "lat: 51.5; lng: -0.12").
  - The label still describes the graphic's look and behaviour; text is what it says.

## 23. Prompt — generation prompt the user can edit and run

:::prompt{for="s06_l1" type="video"}
:ref[Jobs]{slug="char-steve-jobs"} stacks finished boards into cardboard boxes inside :ref[the garage]{slug="loc-los-altos-family-garage"} while :ref[Woz]{slug="char-steve-wozniak"} tests a board on a small CRT behind him.
:::

- type: required. "image", "video", "voice", "music" or "sfx".
- for: optional. A layer id (s01_l1), or a shot id when the shot has one layer.
- The body is plain text. The only markup allowed is inline `:ref`.
- A `:ref` whose slug is a character, location, object or brand attaches that entity's reference images to the
  generation and reads as its label in the prompt text. Use it for every entity that must stay consistent.
- Use `:ref` only for entities that appear in the result. Never invent a slug.

## 24. Music — score and music beds

:::music[Retro synth build]{id="mus_01" start="0" dur="30" bpm="112" mood="inspiring, retro_analog" instruments="analog_synth_arpeggiator, acoustic_guitar" specificity="generic"}
Uplifting 1970s-inspired analog synth arpeggio with warm acoustic guitar, building from curiosity to triumph.
:::

- label, id ("mus_" + 2 digits), start, dur: required. Body: required, the arrangement and emotional arc.
- Optional:
  - bpm: leave it out for free-time or ambient music.
  - mood, instruments: lists.
  - specificity: generic (default) | contextual | bespoke.

## 25. SFX — ambience, foley, punctuation, UI sounds

::sfx[Brief sizzle of a hot soldering iron touching rosin flux.]{id="sfx_02" cat="foley" start="7.2" dur="1.4" tags="soldering iron sizzle" sync="shot: s03; offset: 0.7"}

- label: required, the sound's texture and envelope. Required: id ("sfx_" + 2 digits), cat, start, dur.
- cat: ambience | foley | punctuation | ui
- Optional: specificity (generic default | contextual | bespoke), tags (list),
  sync (same syntax as layer sync).

## 26. Badge

:badge[Approved]{color="success"}

- color: "neutral" (default), "primary", "success", "warning" or "danger".

## 27. Time

:time[28]

- A timestamp in seconds, shown as m:ss (0:28). Clicking it seeks the preview.

---

## Blueprint document order

1. Frontmatter
2. `## Bible`: characters, locations, objects, brands, then voices, then fonts
3. `## Script and shots`: each `:::beat` followed by its `:::shot`s, in timeline order
4. `## Sound`: `:::music`, then `::sfx` in start order

Everything is defined before anything references it.

## Blueprint mapping

| Markdown                                          | Blueprint                                                                                     |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| frontmatter                                       | v, project (+ look), prefs, bible.style                                                       |
| :::character / :::location / :::object / :::brand | bible.entities (type from the component; attributes + body)                                   |
| ::voice                                           | bible.voices                                                                                  |
| ::font                                            | bible.fonts                                                                                   |
| :::beat                                           | beats[] (text = its lines joined)                                                             |
| ::cue + paragraph                                 | audio.speech[] (cue, text, voice, mode, room, start, dur)                                     |
| :::shot                                           | shots[], Shot.cam, Shot.trans_in / trans_out, Shot.label, Shot.desc                           |
| ::layer                                           | Shot.layers[] (z from line order); graphic, text, font, color, accent, params → Layer.graphic |
| pos                                               | Layer.box.anchor                                                                              |
| sync                                              | Layer.sync / SfxClip.sync (clip = the line containing the phrase, word = its last word)       |
| :::prompt                                         | generation request for a layer; :ref → reference images                                       |
| :::music                                          | audio.music[]                                                                                 |
| ::sfx                                             | audio.sfx[]                                                                                   |
| ::ref / :ref                                      | no data of its own; points to the item with that slug                                         |

Derived by the app, never written: Layer.z, Layer.lip_sync (characters in refs who speak during the shot),
SpeechClip.beat, SpeechClip.voice (narrator, or the voice whose entity is the speaker), Beat.text,
Shot.trans_out (the next shot's trans_in), VoiceProfile.role (character when entity is set).
Set in the app's panels, never written: box x/y/w/h/rot, blend, op, fx, motion amounts and easing,
db, pan, fade_in, fade_out, duck.
