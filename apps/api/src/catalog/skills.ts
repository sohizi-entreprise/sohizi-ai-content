import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { asc, eq } from "drizzle-orm"
import { z } from "zod"
import { db } from "@/db"
import { skills as skillsTable } from "@/db/schema"
import { normalizeFileNodeName } from "@/features/file-system/utils"

export type CatalogSkill = {
  id: string
  name: string
  description: string
  instructions: string
  isDefault: boolean
  sortOrder: number
}

const skillSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(50),
  description: z.string().trim().min(1),
  instructions: z.string().trim().min(1),
  isDefault: z.boolean().optional().default(false),
  sortOrder: z.number().int().optional(),
})

const CATALOG_DIR = process.env.CATALOG_DIR ?? import.meta.dir
const SKILLS_DIR = join(CATALOG_DIR, "skills")

let cachedSkills: CatalogSkill[] | null = null
let loadingSkills: Promise<CatalogSkill[]> | null = null

export const loadSkills = async (
  skillsDir = SKILLS_DIR,
): Promise<CatalogSkill[]> => {
  const files = (await readdir(skillsDir))
    .filter((file) => file.endsWith(".yaml"))
    .sort()
  const skills: CatalogSkill[] = []
  const seenIds = new Set<string>()
  const seenNames = new Set<string>()

  for (const [index, file] of files.entries()) {
    const source = `skills/${file}`
    let parsed: unknown
    try {
      parsed = Bun.YAML.parse(await Bun.file(join(skillsDir, file)).text())
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(`${source}: ${message}`)
    }

    const result = skillSchema.safeParse(parsed)
    if (!result.success) {
      throw new Error(`${source}: ${result.error.message}`)
    }

    const normalizedName = normalizeFileNodeName(result.data.name, false)
    if (!normalizedName) {
      throw new Error(`${source}: invalid skill name "${result.data.name}"`)
    }

    if (seenIds.has(result.data.id)) {
      throw new Error(`${source}: duplicate skill id "${result.data.id}"`)
    }
    if (seenNames.has(normalizedName)) {
      throw new Error(`${source}: duplicate skill name "${normalizedName}"`)
    }

    seenIds.add(result.data.id)
    seenNames.add(normalizedName)
    skills.push({
      id: result.data.id,
      name: normalizedName,
      description: result.data.description,
      instructions: result.data.instructions,
      isDefault: result.data.isDefault,
      sortOrder: result.data.sortOrder ?? index,
    })
  }

  return skills.sort(
    (left, right) =>
      left.sortOrder - right.sortOrder || left.name.localeCompare(right.name),
  )
}

export const loadSkillsFromDb = async (): Promise<CatalogSkill[]> => {
  const rows = await db
    .select()
    .from(skillsTable)
    .where(eq(skillsTable.enabled, true))
    .orderBy(asc(skillsTable.sortOrder), asc(skillsTable.name))

  if (rows.length === 0) {
    return loadSkills()
  }

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    instructions: row.instructions,
    isDefault: row.isDefault,
    sortOrder: row.sortOrder,
  }))
}

export const resetSkillCache = () => {
  cachedSkills = null
  loadingSkills = null
}

export const getCatalogSkills = async (
  loader: () => Promise<CatalogSkill[]> = loadSkillsFromDb,
): Promise<CatalogSkill[]> => {
  if (cachedSkills) {
    return cachedSkills
  }
  if (!loadingSkills) {
    loadingSkills = loader()
      .then((skills) => {
        cachedSkills = skills
        return skills
      })
      .finally(() => {
        loadingSkills = null
      })
  }
  return loadingSkills
}

export const getDefaultCatalogSkills = async (
  loader: () => Promise<CatalogSkill[]> = loadSkillsFromDb,
): Promise<CatalogSkill[]> => {
  const skills = await getCatalogSkills(loader)
  return skills.filter((skill) => skill.isDefault)
}
