export const documentReviewSkill = `# Review document

The review document holds structured QA notes comparing the cut and production documents against the brief and plan. Only the Reviewer writes it. Every review document starts with YAML front matter.

Do not rewrite script lines, scenes, or timeline clips inside the review document.

## Front matter

\`\`\`yaml
---
front_type: generic
type: review
title: Cut QA pass 1
verdict: needs_changes
checked: "2026-12-24"
---
\`\`\`

- \`front_type\`: always \`generic\`.
- \`type\`: always \`review\`.
- \`title\`: required.
- \`verdict\`: \`pass\` or \`needs_changes\`.
- \`checked\`: date of this review pass as \`YYYY-MM-DD\`.

## Review notes

Each finding is a level-2 heading using a stable note ID (\`rv_\` + short slug), naming the target scene, beat, or clip ID, severity, status, and concrete fix:

\`\`\`markdown
## rv_hook_gap

- Target: \`sc_01\` / \`intro-title\`
- Severity: \`major\`
- Status: \`open\`
- Owner: \`video-editor\`

There is a 1.2s empty gap between \`intro-title\` ending at 2.8s and \`main-body\` starting at 4.0s. Trim or shift \`main-body\` to 2.8s.
\`\`\`

- Severity values: \`blocker\`, \`major\`, \`minor\`.
- Status values: \`open\`, \`resolved\`.
- Owner values: \`script-writer\`, \`planner\`, \`storyboarder\`, \`asset-manager\`, \`motion-designer\`, \`video-editor\`.

When a picture makes the problem clearer, add the preview frame that shows it below the text, using the URL that came with the image. A preview of one or two times gives one image per frame; more times share one contact sheet.

\`\`\`markdown
::image[Title runs past the right edge at 2.5s]{src="https://…"}
\`\`\`

Keep notes factual, tied to exact IDs and timestamps, and limited to issues observable in documents, timeline state, preview frames, and HyperFrames lint diagnostics.
`
