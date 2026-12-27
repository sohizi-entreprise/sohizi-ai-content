import { eq } from "drizzle-orm"
import { db } from "@/db"
import { hfVideoProjects } from "@/db/schema"
import { NotFound } from "@/features/error"
import { assertOrgMember } from "@/lib/authorize"

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export async function assertHfProjectAccess(
  userId: string,
  projectId: string,
): Promise<void> {
  const [project] = UUID.test(projectId)
    ? await db
        .select({ organizationId: hfVideoProjects.organizationId })
        .from(hfVideoProjects)
        .where(eq(hfVideoProjects.id, projectId))
        .limit(1)
    : []
  if (!project) throw new NotFound("Project not found")
  await assertOrgMember(userId, project.organizationId)
}
