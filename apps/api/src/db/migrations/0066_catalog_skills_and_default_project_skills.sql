CREATE TABLE IF NOT EXISTS "skills" (
  "id" varchar(100) PRIMARY KEY NOT NULL,
  "name" varchar(50) NOT NULL,
  "description" text NOT NULL,
  "instructions" text NOT NULL,
  "is_default" boolean DEFAULT false NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "skills_name_unique" ON "skills" USING btree ("name");
--> statement-breakpoint
-- Ensure every existing project with a /root/core folder has a /root/core/skills folder
INSERT INTO "file_nodes" (
  "project_id",
  "name",
  "directory",
  "parent_id",
  "position",
  "editable",
  "content_editable",
  "type",
  "format",
  "path"
)
SELECT
  core."project_id",
  'skills',
  true,
  core."id",
  1000,
  false,
  true,
  'skill',
  NULL,
  text2ltree(core."path"::text || '.skills')
FROM "file_nodes" AS core
WHERE core."directory" = true
  AND core."path" = 'root.core'::ltree
  AND NOT EXISTS (
    SELECT 1
    FROM "file_nodes" AS existing_skills
    WHERE existing_skills."project_id" = core."project_id"
      AND existing_skills."parent_id" = core."id"
      AND existing_skills."name" = 'skills'
  )
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Backfill the 3 default active skills into all existing projects
WITH default_skills ("name", "position", "content") AS (
  VALUES
    (
      'scriptwriting-and-pacing',
      1000,
      $skill_1$---
description: |
  Write and refine spoken scripts, narration, and dialogue timed to video duration. Trigger when the user asks to write, edit, or pace a script or voiceover.
---
## When to Use
- Writing a new script, voiceover, or dialogue from a brief, concept, or plan.
- Revising or tightening an existing script to fit a target duration or tone.

## Workflow
1. **Check Context**: Read the project brief and any active plan or character profiles to match format, tone, audience, and target runtime.
2. **Calculate Spoken Budget**: Size spoken lines to ~2.2 words per second (~130-150 words per minute), leaving brief pauses for visual turns and breathing room.
3. **Structure the Arc**:
   - **Hook (first 3 seconds)**: Open with the core tension, question, or visual surprise immediately.
   - **Body**: Advance one clear point or story turn per beat. Pair every spoken line with a concrete visual action rather than repeating on-screen visuals in words.
   - **Payoff / Close**: End on a decisive resolution, takeaway, or call to action.
4. **Write for the Ear**: Use short, conversational clauses, active verbs, and natural contractions. Read lines against the intended shot timing to confirm they speak cleanly in one breath.
5. **Save Deliverable**: Write or update the script file in the project workspace with per-beat durations, spoken lines, and paired visual direction.

## Rules & Constraints
- Never exceed the word budget for the target runtime.
- Do not write unshootable abstract thoughts; anchor every spoken beat to visible physical action or clear scene context.
- Keep speaker labels and tone consistent from start to finish.$skill_1$
    ),
    (
      'character-and-world-bible',
      2000,
      $skill_2$---
description: |
  Design and lock recurring characters, locations, props, and visual style with multi-angle reference sheets. Trigger when introducing recurring entities, building a world bible, or establishing visual continuity before shot generation.
---
## When to Use
- Creating or updating recurring characters, key locations, or signature props.
- Establishing a project's visual identity, color palette, and reference anchors before generating storyboard or scene shots.

## Workflow
1. **Audit Existing Canon**: Inspect the project brief and existing files so new designs align with established genre, era, aspect ratio, and visual style.
2. **Define Fixed Visual Traits**: Write a concise profile for each recurring entity locking its invariant traits:
   - **Characters**: Age, physique, facial features, hair, signature wardrobe, color accents, and posture.
   - **Locations**: Architecture, layout, time of day, light sources, atmosphere, and surface textures.
   - **Props**: Shape, scale, materials, colors, and distinguishing wear or details.
3. **Generate Clean Reference Sheets**: For each recurring entity missing a visual anchor, generate a single clean multi-angle reference sheet on a neutral background with even lighting (face close-up plus front, side, and full-body views for characters; key angles for locations and props).
4. **Verify and Save Anchors**: Confirm the generated sheet has no text labels or conflicting details, save the asset in the project's assets folder, and link it inside the entity's profile document.

## Rules & Constraints
- Always lock and save reference anchors before generating multi-shot sequences featuring those entities.
- Reuse identical wording for fixed physical and wardrobe traits across downstream prompts.
- When an entity permanently changes appearance (new outfit, aging, damage), create a separate reference anchor for that new state.$skill_2$
    ),
    (
      'voiceover-dialogue-and-lipsync',
      3000,
      $skill_3$---
description: |
  Direct voiceover, spoken dialogue, speech synthesis, and lip-sync across scenes. Trigger when generating voice tracks, syncing character speech to video, or planning dialogue delivery.
---
## When to Use
- Generating narration or character dialogue audio tracks.
- Synchronizing a speaking character's mouth movements to synthesized or recorded speech.
- Deciding between native video sound and dedicated speech synthesis for a scene.

## Workflow
1. **Choose the Speech Path**:
   - **Dedicated Speech Synthesis**: Use for consistent narrator voiceover across cuts and for primary character dialogue.
   - **Lip-Sync**: Apply when a character speaks on camera in a close-up or medium shot and exact mouth alignment is required.
   - **Native Video Audio**: Use for ambient room tone, physical contact foley, or brief background lines where lip-sync is unnecessary.
2. **Match Line Length to Shot Duration**: Break spoken scripts into per-shot or per-scene segments and verify the synthesized audio duration fits within the visual clip's length before assembly.
3. **Prepare Visuals for Lip-Sync**: When lip-syncing a shot, frame the subject with a clear, unobstructed view of the face and mouth, steady lighting, and natural head motion.
4. **Generate and Organize Audio**: Synthesize each voice segment with consistent voice selection and pacing, save the audio files in the project workspace, and align them with their matching visual clips.

## Rules & Constraints
- Keep the same voice identity for each recurring speaker throughout the project.
- Never force a long spoken line into a shorter video clip; trim the line or extend the visual coverage to match the audio duration.
- Exclude burned-in subtitles or on-screen text during video generation; add captions in the timeline editor if needed.$skill_3$
    )
),
skills_folders AS (
  SELECT
    fn."id" AS folder_id,
    fn."project_id",
    fn."path" AS folder_path
  FROM "file_nodes" AS fn
  WHERE fn."directory" = true
    AND fn."type" = 'skill'
    AND fn."path" = 'root.core.skills'::ltree
),
inserted_nodes AS (
  INSERT INTO "file_nodes" (
    "project_id",
    "name",
    "directory",
    "parent_id",
    "position",
    "editable",
    "content_editable",
    "type",
    "format",
    "path",
    "metadata"
  )
  SELECT
    sf."project_id",
    ds."name",
    false,
    sf."folder_id",
    ds."position",
    true,
    true,
    'skill',
    'markdown',
    text2ltree(sf."folder_path"::text || '.' || ds."name"),
    '{"status": "published", "visibility": "private"}'::jsonb
  FROM skills_folders AS sf
  CROSS JOIN default_skills AS ds
  WHERE NOT EXISTS (
    SELECT 1
    FROM "file_nodes" AS existing
    WHERE existing."project_id" = sf."project_id"
      AND existing."parent_id" = sf."folder_id"
      AND existing."name" = ds."name"
  )
  ON CONFLICT DO NOTHING
  RETURNING "id", "project_id", "name"
)
INSERT INTO "file_node_contents" (
  "file_node_id",
  "project_id",
  "content"
)
SELECT
  ins."id",
  ins."project_id",
  ds."content"
FROM inserted_nodes AS ins
INNER JOIN default_skills AS ds ON ds."name" = ins."name"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Ensure any pre-existing default skill files in existing projects are marked active (published)
UPDATE "file_nodes"
SET "metadata" = coalesce("metadata", '{}'::jsonb) || '{"status": "published"}'::jsonb
WHERE "type" = 'skill'
  AND "directory" = false
  AND "name" IN (
    'scriptwriting-and-pacing',
    'character-and-world-bible',
    'voiceover-dialogue-and-lipsync'
  );
