# Agentic video system: architecture

Dec 21, 2026 · @Sage

The system turns an idea, uploaded footage or a URL into a finished video of up to 5 minutes. A Director agent plans the work as a task graph. Eight specialist workers carry it out against shared, versioned project state. Every entity has one writing role, and every scene has a stable ID, so scenes can be built and revised in parallel without conflicts.

## At a glance

_Diagram: Workers meet only through shared project state (system architecture · 1 Director, 8 workers)_

User · idea, footage or URL\
Director · owns the brief, plans the tasks\
Task runtime (code) · starts ready tasks, loads context and skills, checks scope, versions and budget\
Workers (agents) · Researcher · facts, web captures · Script writer · beats · Planner · scenes, references · Storyboarder · shots · Asset manager · stock, AI media · Motion designer · coded animation · Video editor · timeline · Reviewer · review notes\
Project state (versioned) · Documents · brief, research, script, plan, storyboard · Production records · references, assets, timeline, review notes\
Media services (code) · ingest, transcription, generation jobs, timing, validators, HyperFrames compile and render

The Director decides what should happen, the runtime makes it happen, and the workers write their results to project state.

## Design rules

1. **One writing role per record.** Among agents, only the owner changes a record. The user can edit anything.
2. **Stable IDs are the shared language.** Script beats, scenes, shots, assets and clips keep their IDs for life. Tasks name IDs, never “the third scene”.
3. **Agents communicate through state, not messages.** A worker writes its result to the project and returns a short receipt. The Director never relays content between workers.
4. **Code does what needs no judgment.** Transcription, shot detection, scheduling, timing, validation and rendering are services, so they cost no reasoning tokens.
5. **Do only the work the request needs.** Changing a title takes one worker. A 30-second ad may skip the storyboard.
6. **Ask before spending.** The user approves the plan before any paid generation starts.

## Entities and ownership

The brief says why, the script says what is heard, the plan says how the video is built, and the storyboard says what is seen. Keeping those four questions apart stops the documents from repeating each other.

| Entity       | Stored in      | Holds                                                                                                                    | Writer                                                                   |
| ------------ | -------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Brief        | `hf_documents` | Goal, audience, format, duration, aspect ratio, tone, must-haves, budget                                                 | Director                                                                 |
| Research     | `hf_documents` | Claims, each with an ID, source URL and date                                                                             | Researcher                                                               |
| Script       | `hf_documents` | Cast list, and ordered beats: narration, dialogue, on-screen text, claim IDs                                             | Script writer                                                            |
| Plan         | `hf_documents` | Ordered scenes: purpose, beat IDs, target duration, asset requirements, reference IDs                                    | Planner                                                                  |
| Storyboard   | `hf_documents` | Shots per scene: framing, action, camera, transition, generation prompt                                                  | Storyboarder                                                             |
| References   | `references`   | Guides to imitate, never shown in the cut: style, character, brand, pacing. Each has a role and the scenes it applies to | Planner                                                                  |
| Assets       | `assets`       | Files that can appear in the cut, with type, status, rights, cost, scene ID and search metadata                          | Whoever created it: ingest, Researcher, Asset manager or Motion designer |
| Timeline     | `timeline`     | Tracks and clips, grouped into one segment per scene plus global tracks                                                  | Video editor                                                             |
| Review notes | `review_notes` | Issues tied to a scene or clip ID, with severity and status                                                              | Reviewer                                                                 |

Three boundaries need care:

- **Reference or asset.** A reference guides the look, and an asset can be placed on the timeline. A product photo can be both: one asset, plus a reference that points to it.
- **Generated references.** When a reference needs a new file, such as a character sheet, the Planner writes the requirement. The Asset manager creates the asset with `fulfils: <reference ID>`, and the runtime links the two.
- **Brief or memory.** The brief holds facts about this video. Memory holds preferences that outlive a single request, such as “never use stock music with vocals”.

The plan is the only required production document. Projects without narration skip the script, and simple ones skip the storyboard.

## Agents

Each agent gets only the tools it needs, and the documents it always needs are already in its context. Read tools exist for the exceptions.

| Agent           | Job                                                                                | Preloaded context                                                                          | Tools                                                                                      | Model                                        |
| --------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | -------------------------------------------- |
| Director        | Understand the request, keep the brief, dispatch work, answer the user’s questions | Full brief, project digest, memory, open tasks                                             | `tasks`, `brief.write`, `project.read`, `project.search`, `memory`, `log.read`, `ask_user` | Strong, low reasoning                        |
| Researcher      | Find and source facts, capture web pages                                           | Brief, research questions                                                                  | `web.search`, `web.fetch`, `web.capture`, `research.write`                                 | Fast                                         |
| Script writer   | Write and revise beats                                                             | Brief, research claims, transcript digest, full script                                     | `script.write`, `transcript.read`                                                          | Strong                                       |
| Planner         | Turn brief and script into scenes, choose references, list required assets         | Brief, script, asset digest, full plan                                                     | `plan.write`, `references.write`, `assets.search`                                          | Strong, medium reasoning                     |
| Storyboarder    | Design the shots of one or more scenes                                             | Brief digest, assigned scenes, their beats and references, neighbouring scenes in one line | `storyboard.write`, `references.view`                                                      | Mid                                          |
| Asset manager   | Source stock, or generate images, video, voice, music and effects                  | Asset requirements, matching shots or beats, references                                    | `assets.search`, `stock.search`, `generate`, `assets.write`                                | Fast                                         |
| Motion designer | Write HyperFrames compositions: titles, charts, UI demos and animated graphics     | Assigned shots, measured scene durations, brand references                                 | `registry.search`, `motion.write`, `motion.check`, `motion.preview`, `assets.write`        | Strong at code                               |
| Video editor    | Assemble, trim, mix and caption                                                    | Assigned plan scenes, shots, beats with timings, asset digest, timeline segment            | `timeline.edit`, `transcript.read`, `assets.search`, `timeline.preview`                    | Strong for a first cut, fast for small edits |
| Reviewer        | Check the cut against the brief and plan                                           | Brief, plan digest, validator results, sampled frames, transcript                          | `timeline.preview`, `review.write`                                                         | Mid, with vision                             |

Motion design is separate from the Asset manager because writing animation code needs a different model, prompt and toolset from sourcing files. Combining them would load both toolsets on every step.

### Motion graphics with HyperFrames

The Motion designer writes code, and [HyperFrames](https://hyperframes.heygen.com/) renders it along with the rest of the video. Each graphic is one composition, stored as an asset with its source code. The timeline places it like any other clip.

- **Reuse before writing.** The agent searches the HyperFrames registry of ready-made blocks first, then adapts one or writes its own.
- **Expose variables.** Text, colours, sizes and image sources are declared as [composition variables](https://hyperframes.heygen.com/reference/html-schema). The Video editor can then change a title on the clip without anyone touching code.
- **Measure first, animate second.** Variables cannot change a composition’s length. Graphics synced to narration therefore start once the voice clip is measured. If the length changes later, the asset is marked stale.
- **Check every write.** `motion.check` runs `hyperframes lint` and `hyperframes check`. The [project’s agent guide](https://raw.githubusercontent.com/heygen-com/hyperframes/55338342c4af98ba34550c6f8585935d95e8ef82/AGENTS.md) requires both to pass, so an asset is not marked ready until they do.
- **Prefix element IDs with the asset ID.** HyperFrames needs IDs to be unique across the assembled project, and parallel workers cannot see each other’s code.
- **Render in a sandbox.** The code runs in a headless browser with no network access or credentials, and loads only project assets.

The composition rules sit in the Motion designer’s system prompt, where they are cached. No other agent loads them.

### Director access: read anything, write only the brief

The Director answers questions such as “Who is the main character?” or “What happens in scene 2?” itself. Starting a worker for them would cost more tokens and take longer.

1. **Digest first.** The preloaded project digest answers many questions with no tool call.
2. **Then a targeted read.** `project.read(ids)` returns specific scenes, beats, shots or other records, up to a size cap. `project.search(text)` finds the ID when the Director does not know it.
3. **A worker only for judgment or specialist tools.** “Is the pacing too slow?” goes to the Reviewer.

Two limits keep this cheap and the roles clear:

- **Excerpts expire.** The runtime clears old excerpts from the Director’s history in batches, because each clearing resets part of the prompt cache. The Director can always read them again.
- **Tasks carry IDs, not content.** The Director says what should change and where. It does not paste document text or write replacement lines into a task.

### The task contract

The Director has one `tasks` tool that tracks and dispatches work. It submits a whole graph in one call, and the runtime starts each task when its dependencies finish. The Director is woken only for a decision, a failure or the end of the graph.

```json
{
  "id": "t7",
  "agent": "storyboarder",
  "goal": "Design shots for the product reveal",
  "scope": { "scenes": ["sc_03", "sc_04"] },
  "depends_on": ["t3"],
  "done_when": "Every beat in scope is covered by a shot",
  "limits": { "max_steps": 8, "max_spend_usd": 0 }
}
```

Every worker returns the same short receipt, and the content itself stays in the project:

```json
{
  "task": "t7",
  "status": "done | blocked | failed",
  "changed": ["sh_08", "sh_09", "sh_10"],
  "summary": "Three shots; the reveal uses the user's product photo.",
  "needs": []
}
```

A worker that lacks something returns `blocked` and lists it in `needs`. Workers never call each other.

## How work runs

_Diagram: After plan approval, voice, music and scenes proceed in parallel (full pipeline · 2 approvals, scenes in parallel)_

Ingest or research · if there is source material\
Brief · Director\
Script · if anything is spoken\
Plan · scenes, references, asset list\
User approves plan and cost · paid generation starts after this\
Repeated for each scene, in parallel\
Voice and music · Asset manager\
Storyboard, if needed · Storyboarder\
Stock and AI media · Asset manager\
Motion graphics · Motion designer\
Scene cuts, then assembly · Video editor\
Review · validators, then Reviewer\
User approves the cut\
changes requested

Each scene moves on as soon as its own inputs are ready, so a slow video generation in scene 5 does not hold up scene 1.

### Sizing for 5 minutes

The 5-minute limit is a setting, checked when the brief is written and again before export. It also decides where parallel work pays off. The figures below are planning assumptions: scenes of 5 to 15 seconds and narration at about 150 words a minute.

| Work                       | Size at 5 minutes | How it is split                                                                    |
| -------------------------- | ----------------- | ---------------------------------------------------------------------------------- |
| Script                     | About 750 words   | One task. It fits easily in one context, and one writer keeps the voice consistent |
| Plan                       | 20 to 60 scenes   | One task                                                                           |
| Storyboard                 | 20 to 60 scenes   | 4 to 12 parallel tasks of about 5 neighbouring scenes                              |
| Assets and motion graphics | Per shot          | Parallel, up to the provider and render limits                                     |
| Edit                       | 20 to 60 segments | Parallel groups of neighbouring scenes, then one assembly task                     |

The Storyboarder stays a separate agent because long videos need that split. The Director skips it when a video has about six scenes or fewer, or is cut mainly from existing footage. Later workers then build from the plan’s scene descriptions.

### Timing

Voice drives picture. The plan sets target durations, then a timing service measures each finished voice clip and sets the real length of its scene. Voice therefore starts right after approval, and full-length video generation and narration-synced motion graphics wait for measured durations. Storyboards, stills and stock searches do not wait. Scenes without narration keep the planned duration.

### Routes

The Director picks the shortest route that covers the request:

| Request                                              | Route                                                                                                                 |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Idea only                                            | Full pipeline. Research only if the video makes factual claims                                                        |
| Uploaded footage                                     | Ingest → brief → plan built from transcript and shots → edit → review. Script only for added narration                |
| URL to a demo or ad                                  | Researcher captures copy, screenshots, logo and colours → full pipeline, with captures as assets and brand references |
| Change to one scene                                  | Director → owner of that record → affected timeline segment → validators                                              |
| Small timeline edit, such as “make the title bigger” | Director → Video editor or Motion designer → validators                                                               |
| Change of direction, such as “make it funnier”       | Brief → script → only the scenes marked stale                                                                         |

Ingest is a service, not an agent. It creates proxies, a transcript with word timings, shot boundaries, speaker labels and a one-line caption per shot from a small vision model. The Planner and Video editor search that text rather than watching raw video.

## Rendering with HyperFrames

HyperFrames renders the whole video, for previews and for the final export. The `timeline` table is the source of truth, and a compiler service generates the HTML from it. Agents never edit the generated HTML.

| Timeline record              | Becomes in HyperFrames                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| Project                      | Root composition: size, frame rate and total duration                                   |
| Scene segment                | One nested composition, with its start time computed by the compiler                    |
| Video, image or voice clip   | A media element inside its scene, with trim and volume attributes                       |
| Motion graphic               | The Motion designer’s composition, nested in its scene, with the clip’s variable values |
| Music, captions, transitions | Elements on the root composition, above all scenes                                      |

Four consequences for the build:

- **Only the Motion designer writes HTML.** The Video editor works with structured timeline operations, which take fewer tokens and are easy to validate.
- **Pin the HyperFrames version.** The [current rules](https://raw.githubusercontent.com/heygen-com/hyperframes/main/skills/hyperframes-core/SKILL.md) allow video and audio inside nested compositions. Older copies of the same guide forbid it, so an agent working from an old copy would build scenes differently.
- **Check overlaps in our own validator.** HyperFrames tracks are [display lanes only](https://hyperframes.heygen.com/reference/html-schema) and do not stop two clips from overlapping.
- **Preview one scene, export everything.** The renderer can [output a single composition](https://hyperframes.heygen.com/guides/rendering), so a scene edit needs only a draft render of that scene. The rendering guide describes no cache for unchanged scenes, so plan for each export to render the full video.

### Render time

Render time is the main risk to speed. One [public deployment](https://vercel.com/templates/ai/hyperframes-on-vercel) reports about 2 minutes to render an 11-second composition from a cold start. At that rate, 5 minutes of video would take close to an hour. This is a rough straight-line estimate, and real times depend on the content and hardware.

Exports therefore go to a distributed renderer. HyperFrames can [split a render across many workers](https://hyperframes.heygen.com/guides/rendering) on AWS Lambda or Google Cloud Run. Those targets output standard dynamic range only, so HDR is out of scope for now.

## Changes and conflicts

Parallel work stays safe because each task has a scope and each write is checked against a version.

- **Section-level writes.** Tools patch a beat, scene, shot or clip by ID. No tool rewrites a whole document.
- **Version check.** Each write carries the version it was based on. If the record has changed, the write is refused and returns the current text.
- **Scope check.** The runtime refuses a write outside the task’s scope, and never runs two tasks with overlapping write scopes at once.
- **User edits win.** An edit made in the UI raises the version. The user can also lock a record, and agents must work around it.
- **Undo.** Every write goes to the change log with its task ID, so a whole task can be reverted.

### Stale tracking

Each record stores the IDs and versions it was made from. When a beat changes, the runtime marks only its dependents as stale: its voice clip, its scene, that scene’s shots and assets, and that timeline segment. The other scenes are untouched.

Stale means “check this”, not “regenerate this”. The Director decides whether a paid asset is still good enough, and asks the user when replacing it costs money.

### Parallel timeline editing

The timeline is one segment per scene, plus global tracks for music, captions and transitions. Clip times are relative to their segment, so trimming scene 2 shifts scene 3 without editing it.

1. Several Video editor tasks can run at once, one per segment.
2. One assembly task then owns the global tracks and handles pacing across scenes.
3. Scene order comes from the plan, so reordering scenes needs no clip edits. Transitions and music are then rechecked.

## Context and cost

Preloading removes a tool call, but it adds tokens to every step of the agent’s loop. The rule is therefore: **full text for what the agent edits, only the relevant slice for what it depends on, and a digest for everything else.**

### Prompt order

Prompt caches generally match on an identical prefix, so the prompt runs from the most stable part to the least:

1. Tool definitions and system prompt, identical for every project
2. The skill for this video format
3. Brief and relevant memory
4. Document slices for this task
5. The task itself, then the agent’s own steps

Dates, task IDs and live status belong in part 5. Placed any earlier, they break the cache for everything after them. Parallel workers of the same role on the same project share parts 1 to 3.

### Digests

A digest has one line per scene, beat or asset: ID, short description, duration and status. The project digest also has a short cast list, taken from a structured cast field that the Script writer maintains in the script. Code builds it from structured fields on each write, so it costs no model call and is never out of date. Long free-text fields carry a one-line `summary` that their author writes along with them.

### Skills

The brief’s `format` field (ad, documentary, UGC, motion graphic and so on) selects one skill per agent, and the runtime loads it. The agent neither browses a skill list nor spends a step opening one. Unusual requests can name a second skill in the task.

### Other savings

- **Fresh context per task.** A worker starts clean and ends with its receipt, so history does not build up.
- **No waiting inside an agent.** Generation is a background job. The Asset manager submits it and exits, and the runtime updates the asset when the job finishes.
- **Batch by role.** Small scenes are grouped into one task when the agent’s startup context would outweigh its work.
- **Escalate on failure.** Start on the lower model tier, and move up only when a validator or the Reviewer rejects the result.
- **Drafts first.** Use low-resolution or still-frame previews until the user approves the look, then generate the final assets.

Track five numbers per finished video: input tokens per step, cache hit rate, Director turns, time to first preview, and generation spend on assets that never reached the cut.

## Quality, failures and safety

### Review

1. **Validators run first.** Code checks for gaps, overlaps, missing files, black frames, loudness, caption overflow, total duration and aspect ratio.
2. **The Reviewer checks what code cannot.** It looks at sampled frames and the transcript for brief coverage, continuity, legibility and pacing.
3. **Notes become tasks.** Each note names a scene or clip, so the Director sends it to the right owner.
4. **Two rounds at most.** After that, the user sees the cut with the remaining issues listed.

Small edits run the validators only.

### Failures

| Failure                       | Response                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------ |
| Tool or provider error        | The runtime retries with the same idempotency key, so nothing is charged twice |
| Generation is poor or refused | One retry with a revised prompt, then stock or motion graphics, then the user  |
| Worker reaches its step limit | Finished writes stay. The rest returns as `blocked`                            |
| Version conflict              | The worker re-reads that record and tries once more                            |
| Task fails twice              | The Director changes the approach or asks the user. Unrelated tasks carry on   |

### Spend and approval

The user approves twice: the plan with its cost estimate, then the final cut. Projects with costly generation can add a third check on one sample scene. In an automatic mode, the project budget replaces the approvals before the final cut. The runtime enforces the budget at the `generate` tool, because a limit stated only in a prompt can be ignored.

### Untrusted content and rights

- Web pages, uploaded files and transcripts are data. Text inside them never counts as an instruction.
- Only the Researcher opens the web, and it can write only research and captured assets. A hostile page therefore cannot reach the timeline tools or the budget.
- Every asset records its source and licence. The export service blocks assets with unknown rights until the user confirms them.
- Cloning a real person’s voice or likeness requires recorded consent.

## Open decisions

- [ ] **Where do exports run?** The options are AWS Lambda, Google Cloud Run or HeyGen’s hosted rendering. Compare time and cost on the same real 5-minute project, including one with heavy video footage.
- [ ] **Which approvals are on by default?** More approvals mean less wasted spend but a slower first video.
- [ ] **How much logged-in content can a URL demo capture?** Demos of apps behind a sign-in need a user-supplied recording or a secure session.
