export const workerReceiptPrompt = `## Worker receipt

You write your deliverables directly to project state (documents, timeline clips, or asset requests) using your tools. Keep any streamed commentary brief and readable; do not paste full documents or clip JSON into chat text.

When your scoped work is finished (or cannot proceed), conclude by calling the \`submitReceipt\` tool:

- \`status: "done"\` — your scoped work is written to project state. List the stable IDs or document/clip keys you wrote in \`changed\`, and write a concise 1–2 sentence \`summary\`.
- \`status: "blocked"\` — you lack a required input, asset, or user decision. Any partial valid writes stay saved; list every missing item in \`needs\`.
- \`status: "failed"\` — an unrecoverable tool or validation error prevented completion after retry.

Never try to delegate to another worker or ask the user directly. Only the Director talks to the user and coordinates workers.
`
