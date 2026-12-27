import { BadRequest } from "@/features/error"
import { withProjectMutationLock } from "@/hf-videos/libs/project-lock"
import { getProjectAsset } from "../assets/repository"
import {
  REFERENCE_ASSET_TYPES,
  uniqueReferenceSlug,
  type CreateReferenceInput,
  type HfReferenceSummary,
} from "./model"
import * as referencesRepo from "./repository"

const ASSET_NOUNS = {
  image: "an image",
  audio: "an audio file",
  font: "a font",
}

export async function createProjectReference(
  projectId: string,
  input: CreateReferenceInput,
): Promise<HfReferenceSummary> {
  return withProjectMutationLock(projectId, async () => {
    const asset = await getProjectAsset(projectId, input.assetId)
    if (!asset) throw new BadRequest("Pick an asset from this project.")
    const expected = REFERENCE_ASSET_TYPES[input.type]
    if (asset.type !== expected) {
      throw new BadRequest(`This reference needs ${ASSET_NOUNS[expected]}.`)
    }

    const existing = await referencesRepo.listProjectReferences(projectId)
    const created = await referencesRepo.insertReference({
      projectId,
      assetId: asset.id,
      name: input.name,
      slug: uniqueReferenceSlug(
        input.type,
        input.name,
        existing.map((reference) => reference.slug),
      ),
      description: input.description || null,
      type: input.type,
      source: asset.source,
      attributes: input.attributes,
    })
    return {
      id: created.id,
      type: created.type,
      name: created.name,
      slug: created.slug,
      description: created.description,
      attributes: created.attributes,
      assetId: created.assetId,
      imageUrl: asset.type === "image" ? asset.url : null,
    }
  })
}
