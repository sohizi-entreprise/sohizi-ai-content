export interface KoliMarkdownSpecimen {
  id: string
  title: string
  markdown: string
}

export interface KoliMarkdownSpecimenGroup {
  id: string
  title: string
  subtitle: string
  items: Array<KoliMarkdownSpecimen>
}

/** Every Koli markdown component, written the way the contract specifies. */
export function createKoliMarkdownSpecimen(
  assetBase = "/design-system/koli-markdown",
): Array<KoliMarkdownSpecimenGroup> {
  const img = (name: string) => `${assetBase}/${name}.jpg`

  return [
    {
      id: "blueprint",
      title: "Frontmatter",
      subtitle:
        "Brief header when front_type is missing or brief; generic card when front_type is generic.",
      items: [
        {
          id: "frontmatter",
          title: "Frontmatter",
          markdown: `---
v: "2.1"
id: great-fire-of-london-1666
title: The Night London Burned (1666)
archetype: historical_doc_short
w: 1920
h: 1080
aspect: "16:9"
fps: 30
dur: 30
look:
  contrast: warm_filmic_medium_high
  sat: muted_period_oil
  shadows: soot_black
  highlights: ember_orange
  texture: 35mm_film_grain
prefs:
  generic_broll: stock_then_ai
  context_broll: ai
  vfx: stock
  graphics: code
  slow_scenes: still_with_motion
  music: stock
style:
  desc: Candlelit 1666 London; oil-painting warmth, soot and ember.
  palette: ["#14110F", "#3A2618", "#D97B29", "#F2C46D"]
  avoid: [modern clothing, electric light, glass skyscrapers]
---`,
        },
        {
          id: "generic-frontmatter",
          title: "Generic frontmatter",
          markdown: `---
front_type: generic
type: script
title: How Apple Started in a Garage
language: en
duration: 30
---`,
        },
      ],
    },
    {
      id: "content",
      title: "Content",
      subtitle: "Media, sources, palettes and layout blocks.",
      items: [
        {
          id: "image",
          title: "Image",
          markdown: `::image[Pudding Lane at night, the bakery glowing]{src="${img("lane-night")}"}`,
        },
        {
          id: "video",
          title: "Video",
          markdown: `::video[The city burning from the river]{src="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"}`,
        },
        {
          id: "audio",
          title: "Audio",
          markdown: `::audio[Crackling fire ambience]{src="https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3"}`,
        },
        {
          id: "youtube",
          title: "YouTube",
          markdown: `::youtube[The Great Fire of London – documentary]{src="https://www.youtube.com/watch?v=pmOKNpwqmZs"}`,
        },
        {
          id: "sources",
          title: "Sources",
          markdown: `:::sources
- [The Great Fire of London](https://www.museumoflondon.org.uk/great-fire) | Museum of London overview
- [Samuel Pepys' diary, September 1666](https://www.pepysdiary.com/diary/1666/09/02/)
:::`,
        },
        {
          id: "palette",
          title: "Palette",
          markdown: `:::palette
- #14110F | Soot
- #3A2618 | Timber
- #D97B29 | Ember
- #F2C46D | Candle
:::`,
        },
        {
          id: "gallery",
          title: "Gallery",
          markdown: `:::gallery{cols="3"}
::image[The river at dusk]{src="${img("river")}"}
::image[The city burning]{src="${img("city-burning")}"}
::video[Ruins at dawn]{src="${img("ruins")}"}
:::`,
        },
        {
          id: "grid",
          title: "Grid",
          markdown: `::::grid{cols="3"}
:::col
::image[Map of the City]{src="${img("map")}"}
:::
:::col{span="2"}
The fire started in Thomas Farriner's bakery on **Pudding Lane** shortly after midnight on Sunday, 2 September 1666.
:::
::::`,
        },
        {
          id: "properties",
          title: "Properties",
          markdown: `:::properties{layout="grid"}
- Duration: 30s
- Aspect ratio: 16:9
- Frame rate: 30 fps
:::

:::properties{layout="list"}
- Started: Pudding Lane bakery
- Duration: Four days
:::

:::properties{layout="inline"}
- Shots: 8
- Beats: 4
- Voices: 2
:::

:::properties{layout="stacked"}
- Why it matters: The fire destroyed most of the medieval City and reshaped how London was rebuilt.
:::`,
        },
        {
          id: "callout",
          title: "Callout",
          markdown: `:::callout{type="note"}
The hook needs to land **before** the first cut.
:::

:::callout{type="tip"}
Keep each layer label objective: subject, action, composition.
:::

:::callout{type="warning"}
No modern clothing or electric light may appear in any shot.
:::`,
        },
        {
          id: "timeline",
          title: "Timeline",
          markdown: `:::timeline
- 0 | The spark on Pudding Lane | b_hook
- 8 | The wind turns
- 20 | The city in flames
:::`,
        },
      ],
    },
    {
      id: "inline",
      title: "Inline",
      subtitle: "Badges, timestamps and references inside a sentence.",
      items: [
        {
          id: "badge",
          title: "Badge",
          markdown: `Status: :badge[Draft]{color="neutral"} :badge[In review]{color="primary"} :badge[Approved]{color="success"} :badge[Needs work]{color="warning"} :badge[Blocked]{color="danger"}`,
        },
        {
          id: "time",
          title: "Time",
          markdown: `The bells ring at :time[28] and the bakery door opens at :time[63.5].`,
        },
        {
          id: "ref",
          title: "Ref",
          markdown: `:ref[Farriner]{slug="char-thomas-farriner"} wakes in :ref[the bakery]{slug="loc-farriner-s-bakery"} as :ref[the opening shot]{slug="s01"} begins. :ref[A missing ref]{slug="char-ghost"} renders as broken.

::ref{slug="char-thomas-farriner"}`,
        },
      ],
    },
    {
      id: "bible",
      title: "Bible",
      subtitle:
        "Entities, voices and fonts defined once and referenced everywhere.",
      items: [
        {
          id: "character",
          title: "Character",
          markdown: `:::character[Thomas Farriner]{id="ent_farriner" age="52" gender="male" build="stocky, broad shoulders" hair="grey, close-cropped" skin_tone="fair, flour-dusted"}
Weathered baker's face with a soot smudge on one cheek; heavy linen apron over a brown wool doublet.

::voice[Thomas Farriner]{id="voice_farriner" entity="ent_farriner" gender="male" age="middle_aged" locale="en-GB" accent="17th-century London" pitch="baritone" timbre="gravelly, weary" wpm="138" cadence="slow_measured"}

::image[Portrait]{src="${img("baker")}"}
::image[At the oven]{src="${img("bakery")}"}
:::`,
        },
        {
          id: "location",
          title: "Location",
          markdown: `:::location[Farriner's Bakery]{id="ent_bakery" setting="interior"}
Low timber-framed room with a brick bread oven, flour sacks and a single tallow candle.

::image[Bakery interior]{src="${img("bakery")}"}
:::`,
        },
        {
          id: "object",
          title: "Object",
          markdown: `:::object[Bread oven]{id="ent_oven" material="soot-blackened brick, iron door" scale="room-sized"}
Domed brick oven with an iron door, embers glowing through the seams.

::image[Oven]{src="${img("bakery")}"}
:::`,
        },
        {
          id: "brand",
          title: "Brand",
          markdown: `:::brand[The London Gazette]{id="ent_gazette" colors="#14110F, #F1E6CF"}
Broadsheet masthead set in a heavy display serif.

::font[Playfair Display]{id="display" size="96" weight="700" width="normal"}
:::`,
        },
        {
          id: "voice",
          title: "Voice",
          markdown: `::voice[Narrator]{id="narrator" gender="male" age="adult" locale="en-GB" accent="Received Pronunciation" pitch="baritone" timbre="warm, grave, measured_authority" wpm="148" cadence="documentary_measured"}`,
        },
        {
          id: "font",
          title: "Font",
          markdown: `::font[Playfair Display]{id="display" size="116" weight="700" width="normal"}`,
        },
      ],
    },
    {
      id: "script",
      title: "Script and shots",
      subtitle:
        "Beats with their cues, shots with their layer stacks, and prompts.",
      items: [
        {
          id: "beat",
          title: "Beat and cue",
          markdown: `:::beat[Hook]{id="b_hook" start="0" dur="6.5" energy="curious_intrigue" intent="A sleeping city and one glowing window." cue="low, grave, slow build"}
::cue[low, close to the mic]{id="vo_01" start="0.2" dur="3.4"}
At one in the morning, London was asleep.

::cue[whispered, urgent]{id="dlg_01" start="3.8" dur="2.4" mode="diegetic_on_screen" room="small_bakery_room"}
:ref[Farriner]{slug="char-thomas-farriner"}: Fire! Wake up, the oven's caught!
:::`,
        },
        {
          id: "shot",
          title: "Shot and layers",
          markdown: `:::shot[Pudding Lane at night]{id="s01" beat="b_hook" start="0" dur="3.2" size="wide" angle="eye_level" eyeline="none" move="slow_push_in" lens_mm="35" dof="deep" light="Warm ember glow from one window, cold moonlight fill" trans_in="fade_black 0.4"}
::image[Preview frame]{src="${img("lane-night")}"}

A narrow lane of timber houses; one bakery window glows orange as the date settles over the scene.

::layer[Narrow timber-framed lane at night, one window glowing.]{id="s01_l1" role="b_roll" kind="video" look="cinematic_stylized" refs="loc-farriner-s-bakery" tags="pudding lane, night, timber houses" motion="active: zoom_2d"}
::layer[Serif date centred low over the room with a soft shadow.]{id="s01_l2" role="title_card" kind="typography" look="typographic" mode="alpha_overlay" in="0.2" out="3" graphic="headline_title" text="2 September 1666" font="display" color="#F4EFE6" accent="#D97B29" pos="bottom_center" sync="word: London" motion="enter: fade_in 0.35; exit: fade_out 0.25"}
:::`,
        },
        {
          id: "prompt",
          title: "Prompt",
          markdown: `:::prompt{for="s01_l1" type="video"}
:ref[Farriner]{slug="char-thomas-farriner"} pulls a tray from the oven inside :ref[the bakery]{slug="loc-farriner-s-bakery"} as sparks catch the flour sacks behind him.
:::`,
        },
      ],
    },
    {
      id: "sound",
      title: "Sound",
      subtitle: "Score beds and sound effects.",
      items: [
        {
          id: "music",
          title: "Music",
          markdown: `:::music[Embers and bells]{id="mus_01" start="0" dur="30" bpm="72" mood="ominous, elegiac" instruments="low_strings, church_bells, frame_drum" specificity="generic"}
A low string drone under the hook, distant bells entering as the fire spreads, resolving to a single bell over the ruins.
:::`,
        },
        {
          id: "sfx",
          title: "SFX",
          markdown: `::sfx[Low crackle of a banked oven, steady and close.]{id="sfx_01" cat="ambience" start="0" dur="6.5" tags="oven crackle, embers"}`,
        },
      ],
    },
  ]
}

export function koliMarkdownSpecimenDocument(
  groups: ReadonlyArray<KoliMarkdownSpecimenGroup>,
): string {
  const isFrontmatter = (item: KoliMarkdownSpecimen) =>
    item.markdown.startsWith("---\n")
  const frontmatter = groups
    .flatMap((group) => group.items)
    .filter(isFrontmatter)
    .slice(0, 1)
    .map((item) => item.markdown)
  const sections = groups
    .map((group) => group.items.filter((item) => !isFrontmatter(item)))
    .map((items, index) =>
      items.length === 0
        ? ""
        : [
            `## ${groups[index].title}`,
            ...items.map((item) => item.markdown),
          ].join("\n\n"),
    )
    .filter(Boolean)
  return [...frontmatter, ...sections].join("\n\n")
}
