import { BadRequest, NotFound } from "@/features/error"
import { withProjectMutationLock } from "@/hf-videos/libs/project-lock"
import type {
  HfDocumentAuthor,
  HfDocumentRow,
  HfDocumentSummary,
  HfDocumentType,
  HfDocumentVersionRow,
  HfDocumentVersionSource,
  HfDocumentVersionSummary,
} from "./model"
import * as documentsRepo from "./repository"

async function requireDocument(projectId: string, type: HfDocumentType) {
  const doc = await documentsRepo.getProjectDocument(projectId, type)
  if (!doc) throw new NotFound(`Document "${type}" not found`)
  return doc
}

export async function listDocumentVersions(
  projectId: string,
  type: HfDocumentType,
): Promise<HfDocumentVersionSummary[]> {
  const doc = await requireDocument(projectId, type)
  return documentsRepo.listDocumentVersions(doc.id)
}

export async function getDocumentVersion(
  projectId: string,
  type: HfDocumentType,
  versionId: string,
): Promise<HfDocumentVersionRow> {
  const doc = await requireDocument(projectId, type)
  const version = await documentsRepo.getDocumentVersion(doc.id, versionId)
  if (!version) throw new NotFound("Version not found")
  return version
}

/** Copies a past version on top of history as a new version; nothing is deleted. */
export async function restoreDocumentVersion(
  projectId: string,
  type: HfDocumentType,
  versionId: string,
): Promise<HfDocumentRow> {
  const version = await getDocumentVersion(projectId, type, versionId)
  const result = await writeDocument(projectId, {
    type,
    content: version.content,
    author: "user",
    source: "restore",
  })
  if (result.status !== "written") {
    throw new Error("Restoring a version unexpectedly conflicted")
  }
  return requireDocument(projectId, type)
}

export async function listProjectDocuments(
  projectId: string,
): Promise<HfDocumentSummary[]> {
  return documentsRepo.listProjectDocuments(projectId)
}

export async function getProjectDocument(
  projectId: string,
  type: HfDocumentType,
): Promise<HfDocumentRow | null> {
  return documentsRepo.getProjectDocument(projectId, type)
}

export async function readDocument(projectId: string, type: HfDocumentType) {
  const doc = await documentsRepo.getProjectDocument(projectId, type)
  if (!doc) {
    return { exists: false as const, type, content: null }
  }
  return {
    exists: true as const,
    id: doc.id,
    type: doc.type,
    content: doc.content,
    revision: doc.revision,
    updatedAt: doc.updatedAt,
  }
}

export async function writeDocument(
  projectId: string,
  input: {
    type: HfDocumentType
    content: string
    strategy?: "overwrite" | "append"
    author?: HfDocumentAuthor
    source?: HfDocumentVersionSource
    /** When set, the write is skipped if someone else saved since this revision. */
    baseRevision?: number
  },
) {
  return withProjectMutationLock(projectId, async () => {
    const existing = await documentsRepo.getProjectDocument(
      projectId,
      input.type,
    )
    if (
      input.baseRevision !== undefined &&
      existing &&
      existing.revision !== input.baseRevision
    ) {
      return { status: "conflict" as const, document: existing }
    }

    const nextContent =
      input.strategy === "append" && existing?.content
        ? `${existing.content}\n${input.content}`
        : input.content

    const saved = await documentsRepo.saveProjectDocument({
      projectId,
      type: input.type,
      content: nextContent,
      author: input.author ?? "koli",
      source: input.source,
    })

    return {
      status: "written" as const,
      id: saved.id,
      type: saved.type,
      revision: saved.revision,
      length: saved.content.length,
    }
  })
}

export function replaceDocumentText(
  current: string,
  oldText: string,
  newText: string,
  replaceAll = false,
) {
  if (!current.includes(oldText)) {
    throw new BadRequest("Text to replace was not found")
  }
  if (!replaceAll) {
    const firstIdx = current.indexOf(oldText)
    const secondIdx = current.indexOf(oldText, firstIdx + oldText.length)
    if (secondIdx !== -1) {
      throw new BadRequest(
        "oldText appears multiple times in the document. Provide more surrounding context or set replaceAll: true.",
      )
    }
  }
  return replaceAll
    ? current.replaceAll(oldText, newText)
    : current.replace(oldText, newText)
}

export async function patchDocument(
  projectId: string,
  input: {
    type: HfDocumentType
    oldText: string
    newText: string
    replaceAll?: boolean
  },
) {
  return withProjectMutationLock(projectId, async () => {
    const existing = await documentsRepo.getProjectDocument(
      projectId,
      input.type,
    )
    if (!existing) {
      throw new NotFound(
        `Document of type "${input.type}" does not exist yet. Call writeDocument first.`,
      )
    }

    const nextContent = replaceDocumentText(
      existing.content,
      input.oldText,
      input.newText,
      input.replaceAll,
    )

    const saved = await documentsRepo.saveProjectDocument({
      projectId,
      type: input.type,
      content: nextContent,
      author: "koli",
    })

    return {
      status: "patched" as const,
      id: saved.id,
      type: saved.type,
      revision: saved.revision,
      length: saved.content.length,
    }
  })
}
