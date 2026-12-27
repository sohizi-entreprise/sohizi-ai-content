import "dotenv/config"
import { sql } from "drizzle-orm"
import { db } from "@/db"

/**
 * One-off cleanup before migration 0075, which requires every project to belong
 * to an organization. Lists the projects without one; deletes them only with
 * `--confirm`. Files already in R2 are left there.
 */
const confirmed = process.argv.includes("--confirm")

const ownerless = await db.execute(sql`
  SELECT p.id, p.title, p.created_at,
    (SELECT count(*)::int FROM hf_assets a WHERE a.project_id = p.id) AS assets,
    (SELECT count(*)::int FROM hf_conversations c WHERE c.project_id = p.id) AS chats
  FROM hf_video_projects p
  WHERE p.organization_id IS NULL
  ORDER BY p.created_at
`)
const rows = [...("rows" in ownerless ? ownerless.rows : ownerless)]
console.table(rows)

if (!confirmed) {
  console.log(
    `${rows.length} project(s) without an organization. Nothing was deleted. Pass --confirm to delete them.`,
  )
} else {
  await db.execute(
    sql`DELETE FROM hf_video_projects WHERE organization_id IS NULL`,
  )
  console.log(`Deleted ${rows.length} project(s).`)
}
process.exit(0)
