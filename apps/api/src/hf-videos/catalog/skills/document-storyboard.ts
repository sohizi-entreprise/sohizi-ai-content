export const documentStoryboardSkill = `# Storyboard document

The storyboard says what is seen. Only the Storyboarder writes it. Every storyboard starts with YAML front matter.

The structure is fixed: front matter, then one group of shots per scene. Do not add scenes, rewrite script lines, or invent a new shot component.

## Front matter

\`\`\`yaml
---
front_type: generic
type: storyboard
title: How Apple Started in a Garage
---
\`\`\`

- \`front_type\`: always \`generic\`.
- \`type\`: always \`storyboard\`.
- \`title\`: required.

## Fixed structure

\`\`\`
---
front_type: generic
type: storyboard
title: How Apple Started in a Garage
---

## sc_01 Opening

:::shot[Mainframe room]{id="s01" beat="b_hook" start="0" dur="3.2" size="wide" angle="eye_level" eyeline="none" move="slow_push_in" lens_mm="28" dof="deep" light="Cool sterile overhead fluorescent lab lighting" trans_in="fade_black 0.4"}
A towering 1970s mainframe room; the year and its price slam onto the screen.

::layer[1970s mainframe room filled with towering magnetic tape cabinets, spinning reels and blinking bulbs.]{id="s01_l1" role="b_roll" kind="video" look="archival_vintage" tags="1970s mainframe, tape reels"}
:::

:::prompt{for="s01_l1" type="video"}
A 1970s mainframe room with tape cabinets and blinking bulbs.
:::

## sc_02 Garage

…
\`\`\`

Rules:

- One \`## sc_XX\` heading per scene, in plan order.
- Under each heading, only the \`:::shot\` blocks for that scene, plus optional \`:::prompt\` blocks that belong to those shots.
- Cover every beat in the assigned scenes.
- Write only the scenes in scope. Leave other scene groups unchanged.

## Shot

- label: required, a short name.
- Required: \`id\` (\`s\` + 2 digits), \`beat\`, \`start\`, \`dur\`.
- Camera, all required: \`size\`, \`angle\`, \`eyeline\`, \`move\`, \`lens_mm\`, \`dof\`, \`light\`.
  - size: extreme_cu | cu | medium_cu | medium | medium_wide | wide | aerial_wide
  - angle: eye_level | low | high | top_down | dutch | ots
  - eyeline: none | center | frame_left | frame_right | off_camera
  - dof: shallow | medium | deep
- Transitions, optional: \`trans_in\` / \`trans_out\` as \`type seconds\`.
  - type: fade_black | fade_white | dissolve | whip_pan | luma_wipe | match_cut | flash
- Body, in this order:
  1. Optional \`::image\` or \`::video\` preview frame.
  2. Required: a one-paragraph description of the whole shot.
  3. The layer stack: \`::layer\` lines, bottom to top, on consecutive lines.

Shots never sit inside beats. The \`beat\` attribute links them.

## Layer

Only inside \`:::shot\`.

- Required: \`id\` (\`s01_l1\`), \`role\`, \`kind\`, \`look\`.
- role: a_roll | b_roll | explainer | title_card | callout | caption | atmosphere | background
- kind: video | image | vector_motion | typography | screen_capture | procedural
- look: photorealistic_live | cinematic_stylized | archival_vintage | 3d_cgi_render | 2d_illustrated | flat_vector_graphic | typographic | digital_screen_ui | isolated_vfx_element
- Optional: \`mode\`, \`in\`, \`out\`, \`refs\`, \`tags\`, \`pos\`, \`motion\`, \`sync\`, and graphic fields (\`graphic\`, \`text\`, \`font\`, \`color\`, \`accent\`, \`params\`).

## Prompt

A \`:::prompt\` sits after the shot it belongs to.

- \`type\`: image, video, voice, music, or sfx.
- \`for\`: a layer id, or a shot id when the shot has one layer.
- Body: plain text. The only markup allowed is inline \`:ref\` for entities that appear in the result.
`
