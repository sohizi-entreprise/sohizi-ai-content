import { db } from "@/db"
import { hfDocumentVersions, hfDocuments } from "@/db/schema"
import { and, asc, desc, eq, notInArray, sql } from "drizzle-orm"
import { MAX_DOCUMENT_VERSIONS, VERSION_COALESCE_WINDOW_MS } from "./model"
import type {
  HfDocumentAuthor,
  HfDocumentRow,
  HfDocumentSummary,
  HfDocumentType,
  HfDocumentVersionRow,
  HfDocumentVersionSource,
  HfDocumentVersionSummary,
} from "./model"

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

const versionSummaryColumns = {
  id: hfDocumentVersions.id,
  documentId: hfDocumentVersions.documentId,
  revision: hfDocumentVersions.revision,
  author: hfDocumentVersions.author,
  source: hfDocumentVersions.source,
  createdAt: hfDocumentVersions.createdAt,
  updatedAt: hfDocumentVersions.updatedAt,
}

export async function listProjectDocuments(
  projectId: string,
): Promise<HfDocumentSummary[]> {
  return db
    .select({
      id: hfDocuments.id,
      projectId: hfDocuments.projectId,
      type: hfDocuments.type,
      revision: hfDocuments.revision,
      createdAt: hfDocuments.createdAt,
      updatedAt: hfDocuments.updatedAt,
    })
    .from(hfDocuments)
    .where(eq(hfDocuments.projectId, projectId))
    .orderBy(asc(hfDocuments.createdAt))
}

export async function listProjectDocumentRows(
  projectId: string,
): Promise<HfDocumentRow[]> {
  return db
    .select()
    .from(hfDocuments)
    .where(eq(hfDocuments.projectId, projectId))
    .orderBy(asc(hfDocuments.createdAt))
}

export async function getProjectDocument(
  projectId: string,
  type: HfDocumentType,
): Promise<HfDocumentRow | null> {
  const [document] = await db
    .select()
    .from(hfDocuments)
    .where(
      and(eq(hfDocuments.projectId, projectId), eq(hfDocuments.type, type)),
    )
    .limit(1)
  return document ?? null
}

/**
 * Upserts the document and records the change in its version history, keeping
 * at most MAX_DOCUMENT_VERSIONS versions per document.
 */
export async function saveProjectDocument(input: {
  projectId: string
  type: HfDocumentType
  content: string
  author: HfDocumentAuthor
  source?: HfDocumentVersionSource
}): Promise<HfDocumentRow> {
  return db.transaction(async (tx) => {
    const [document] = await tx
      .insert(hfDocuments)
      .values({
        projectId: input.projectId,
        type: input.type,
        content: input.content,
      })
      .onConflictDoUpdate({
        target: [hfDocuments.projectId, hfDocuments.type],
        set: {
          content: input.content,
          revision: sql`${hfDocuments.revision} + 1`,
          updatedAt: new Date(),
        },
      })
      .returning()
    if (!document) throw new Error("Failed to upsert document")

    await recordDocumentVersion(tx, {
      document,
      author: input.author,
      source: input.source ?? "edit",
    })
    return document
  })
}

export async function recordDocumentVersion(
  tx: Tx,
  input: {
    document: HfDocumentRow
    author: HfDocumentAuthor
    source: HfDocumentVersionSource
  },
): Promise<void> {
  const { document, author, source } = input
  const now = new Date()

  const [latest] = await tx
    .select(versionSummaryColumns)
    .from(hfDocumentVersions)
    .where(eq(hfDocumentVersions.documentId, document.id))
    .orderBy(desc(hfDocumentVersions.updatedAt))
    .limit(1)

  const canCoalesce =
    latest !== undefined &&
    source === "edit" &&
    latest.source === "edit" &&
    latest.author === author &&
    now.getTime() - latest.updatedAt.getTime() <
      VERSION_COALESCE_WINDOW_MS[author]

  if (canCoalesce) {
    await tx
      .update(hfDocumentVersions)
      .set({
        revision: document.revision,
        content: document.content,
        updatedAt: now,
      })
      .where(eq(hfDocumentVersions.id, latest.id))
  } else {
    await tx.insert(hfDocumentVersions).values({
      documentId: document.id,
      revision: document.revision,
      content: document.content,
      author,
      source,
      createdAt: now,
      updatedAt: now,
    })
  }

  const kept = tx
    .select({ id: hfDocumentVersions.id })
    .from(hfDocumentVersions)
    .where(eq(hfDocumentVersions.documentId, document.id))
    .orderBy(desc(hfDocumentVersions.updatedAt))
    .limit(MAX_DOCUMENT_VERSIONS)
  await tx
    .delete(hfDocumentVersions)
    .where(
      and(
        eq(hfDocumentVersions.documentId, document.id),
        notInArray(hfDocumentVersions.id, kept),
      ),
    )
}

export async function listDocumentVersions(
  documentId: string,
): Promise<HfDocumentVersionSummary[]> {
  return db
    .select(versionSummaryColumns)
    .from(hfDocumentVersions)
    .where(eq(hfDocumentVersions.documentId, documentId))
    .orderBy(desc(hfDocumentVersions.updatedAt))
    .limit(MAX_DOCUMENT_VERSIONS)
}

export async function getDocumentVersion(
  documentId: string,
  versionId: string,
): Promise<HfDocumentVersionRow | null> {
  const [version] = await db
    .select()
    .from(hfDocumentVersions)
    .where(
      and(
        eq(hfDocumentVersions.documentId, documentId),
        eq(hfDocumentVersions.id, versionId),
      ),
    )
    .limit(1)
  return version ?? null
}
