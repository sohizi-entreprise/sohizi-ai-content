export const documentResearchSkill = `# Research document

The research document holds sourced claims. Only the Researcher writes it. Every research document starts with YAML front matter.

Do not write script lines, scenes, or shots here.

## Front matter

\`\`\`yaml
---
front_type: generic
type: research
title: Apple garage founding claims
checked: "2026-12-21"
---
\`\`\`

- \`front_type\`: always \`generic\`.
- \`type\`: always \`research\`.
- \`title\`: required.
- \`checked\`: the date of this research pass, as \`YYYY-MM-DD\`.

## Claims

Each claim is a heading plus the fields below. Keep claims factual and short.

\`\`\`
## cl_founding_year

Apple was founded in 1976.

- Source: https://example.com/apple-1976
- Date: 2026-12-21
- Used for: opening narration
\`\`\`

- The heading is the claim ID: \`cl_\` + a short name.
- Body: one claim, in plain language.
- \`Source\`: required. Full URL.
- \`Date\`: required. The date the source was checked.
- \`Used for\`: optional. Which beat or scene the claim is meant to support.

Never invent a source. If a page cannot be verified, omit the claim.

## Bibliography

End the document with \`:::sources\` listing every URL used.

\`\`\`
:::sources
- [Apple founding](https://example.com/apple-1976) | Company history
:::
\`\`\`

Captured screenshots, logos, and page images may appear as media components when they are evidence, not decoration.
`
