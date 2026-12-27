import { API_BASE, requestJson } from "./client"
import type {
  CreateProjectInput,
  HfAsset,
  HfChatMessagesResponse,
  HfCompleteUploadInput,
  HfConversation,
  HfCreateReferenceInput,
  HfDocument,
  HfDocumentSummary,
  HfDocumentType,
  HfDocumentVersion,
  HfDocumentVersionSummary,
  HfFontPage,
  HfProjectBundle,
  HfProjectEdit,
  HfProjectListItem,
  HfReference,
  HfSaveDocumentResult,
  HfStockFilter,
  HfStockPage,
  HfStockType,
  StartChatRunResponse,
} from "./hf-video"

export async function fetchProjects(): Promise<Array<HfProjectListItem>> {
  const data = await requestJson<{ projects: Array<HfProjectListItem> }>(
    "/projects",
  )
  return data.projects
}

export async function createProject(
  input: CreateProjectInput,
): Promise<HfProjectBundle> {
  return requestJson<HfProjectBundle>("/projects", {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function fetchProjectBundle(
  projectId: string,
): Promise<HfProjectBundle> {
  return requestJson<HfProjectBundle>(`/projects/${projectId}`)
}

export async function listProjectReferences(
  projectId: string,
): Promise<Array<HfReference>> {
  const data = await requestJson<{ references: Array<HfReference> }>(
    `/projects/${projectId}/references`,
  )
  return data.references
}

export async function listProjectDocuments(
  projectId: string,
): Promise<Array<HfDocumentSummary>> {
  const data = await requestJson<{ documents: Array<HfDocumentSummary> }>(
    `/projects/${projectId}/documents`,
  )
  return data.documents
}

export async function getProjectDocument(input: {
  projectId: string
  type: HfDocumentType
}): Promise<HfDocument> {
  const data = await requestJson<{ document: HfDocument }>(
    `/projects/${input.projectId}/documents/${encodeURIComponent(input.type)}`,
  )
  return data.document
}

export async function saveProjectDocument(input: {
  projectId: string
  type: HfDocumentType
  content: string
  baseRevision?: number
}): Promise<HfSaveDocumentResult> {
  return requestJson<HfSaveDocumentResult>(
    `/projects/${input.projectId}/documents/${encodeURIComponent(input.type)}`,
    {
      method: "PUT",
      body: JSON.stringify({
        content: input.content,
        ...(input.baseRevision !== undefined
          ? { baseRevision: input.baseRevision }
          : {}),
      }),
    },
  )
}

function documentPath(projectId: string, type: HfDocumentType) {
  return `/projects/${projectId}/documents/${encodeURIComponent(type)}`
}

export async function listDocumentVersions(input: {
  projectId: string
  type: HfDocumentType
}): Promise<Array<HfDocumentVersionSummary>> {
  const data = await requestJson<{
    versions: Array<HfDocumentVersionSummary>
  }>(`${documentPath(input.projectId, input.type)}/versions`)
  return data.versions
}

export async function getDocumentVersion(input: {
  projectId: string
  type: HfDocumentType
  versionId: string
}): Promise<HfDocumentVersion> {
  const data = await requestJson<{ version: HfDocumentVersion }>(
    `${documentPath(input.projectId, input.type)}/versions/${encodeURIComponent(input.versionId)}`,
  )
  return data.version
}

export async function restoreDocumentVersion(input: {
  projectId: string
  type: HfDocumentType
  versionId: string
}): Promise<HfDocument> {
  const data = await requestJson<{ document: HfDocument }>(
    `${documentPath(input.projectId, input.type)}/versions/${encodeURIComponent(input.versionId)}/restore`,
    { method: "POST" },
  )
  return data.document
}

export async function listProjectChats(
  projectId: string,
): Promise<Array<HfConversation>> {
  const data = await requestJson<{ chats: Array<HfConversation> }>(
    `/projects/${projectId}/chats`,
  )
  return data.chats
}

export async function getChatMessages(input: {
  projectId: string
  conversationId: string
}): Promise<HfChatMessagesResponse> {
  return requestJson<HfChatMessagesResponse>(
    `/projects/${input.projectId}/chats/${input.conversationId}/messages`,
  )
}

export async function startChatRun(input: {
  projectId: string
  conversationId?: string
  message: string
  modelId?: string
}): Promise<StartChatRunResponse> {
  return requestJson<StartChatRunResponse>(
    `/projects/${input.projectId}/chats`,
    {
      method: "POST",
      body: JSON.stringify({
        message: input.message,
        conversationId: input.conversationId,
        modelId: input.modelId,
      }),
    },
  )
}

export async function cancelChatRun(input: {
  projectId: string
  conversationId: string
}): Promise<{ cancelled: boolean; runId: string | null }> {
  return requestJson<{ cancelled: boolean; runId: string | null }>(
    `/projects/${input.projectId}/chats/${input.conversationId}/cancel`,
    {
      method: "POST",
      body: JSON.stringify({}),
    },
  )
}

export function chatEventsUrl(projectId: string): string {
  return `${API_BASE}/projects/${encodeURIComponent(projectId)}/chats/events`
}

export async function deleteProjectClip(input: {
  projectId: string
  clipKey: string
}): Promise<HfProjectBundle> {
  return requestJson<HfProjectBundle>(
    `/projects/${input.projectId}/clips/${encodeURIComponent(input.clipKey)}`,
    {
      method: "DELETE",
    },
  )
}

export async function editProject(
  projectId: string,
  edit: HfProjectEdit,
): Promise<HfProjectBundle> {
  if (edit.kind === "clip") {
    return requestJson<HfProjectBundle>(
      `/projects/${projectId}/clips/${encodeURIComponent(edit.clipKey)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ specPatch: edit.specPatch }),
      },
    )
  }
  return requestJson<HfProjectBundle>(`/projects/${projectId}`, {
    method: "PATCH",
    body: JSON.stringify(edit.patch),
  })
}

export async function recompileProject(
  projectId: string,
): Promise<HfProjectBundle> {
  return requestJson<HfProjectBundle>(`/projects/${projectId}/compile`, {
    method: "POST",
    body: JSON.stringify({}),
  })
}

export async function createProjectReference(
  projectId: string,
  input: HfCreateReferenceInput,
): Promise<HfReference> {
  const data = await requestJson<{ reference: HfReference }>(
    `/projects/${projectId}/references`,
    { method: "POST", body: JSON.stringify(input) },
  )
  return data.reference
}

export async function listProjectAssets(
  projectId: string,
): Promise<Array<HfAsset>> {
  const data = await requestJson<{ assets: Array<HfAsset> }>(
    `/projects/${projectId}/assets`,
  )
  return data.assets
}

export async function createAssetUploadUrl(
  projectId: string,
  input: { fileName: string; contentType: string; contentLength: number },
  signal?: AbortSignal,
): Promise<{ url: string; storageKey: string }> {
  return requestJson(`/projects/${projectId}/assets/upload-url`, {
    method: "POST",
    body: JSON.stringify(input),
    signal,
  })
}

export async function completeAssetUpload(
  projectId: string,
  input: HfCompleteUploadInput,
  signal?: AbortSignal,
): Promise<HfAsset> {
  const data = await requestJson<{ asset: HfAsset }>(
    `/projects/${projectId}/assets/upload-complete`,
    { method: "POST", body: JSON.stringify(input), signal },
  )
  return data.asset
}

/** Sends the file straight to storage. XHR because fetch can't report upload progress. */
export function putFileToStorage(input: {
  url: string
  file: File
  contentType: string
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const cancelled = () => reject(new DOMException("Cancelled", "AbortError"))
    const failed = () => reject(new Error("The upload didn't finish."))
    if (input.signal?.aborted) {
      cancelled()
      return
    }
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", input.url)
    xhr.setRequestHeader("Content-Type", input.contentType)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        input.onProgress?.((event.loaded / event.total) * 100)
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else failed()
    }
    xhr.onerror = failed
    xhr.onabort = cancelled
    input.signal?.addEventListener("abort", () => xhr.abort(), { once: true })
    xhr.send(input.file)
  })
}

export async function searchStock(input: {
  type: HfStockType
  /** Only for types that have filters. */
  filter: HfStockFilter | null
  query: string
  page: number
}): Promise<HfStockPage> {
  const params = new URLSearchParams({
    type: input.type,
    q: input.query,
    page: String(input.page),
  })
  if (input.filter) params.set("filter", input.filter)
  return requestJson<HfStockPage>(`/stock/search?${params}`)
}

export async function importStockItem(
  projectId: string,
  input: { type: HfStockType; id: string },
): Promise<HfAsset> {
  const data = await requestJson<{ asset: HfAsset }>(
    `/projects/${projectId}/assets/stock`,
    { method: "POST", body: JSON.stringify(input) },
  )
  return data.asset
}

export async function searchFonts(input: {
  query: string
  page: number
}): Promise<HfFontPage> {
  const params = new URLSearchParams({
    q: input.query,
    page: String(input.page),
  })
  return requestJson<HfFontPage>(`/fonts?${params}`)
}

export async function addProjectFont(
  projectId: string,
  family: string,
): Promise<HfAsset> {
  const data = await requestJson<{ asset: HfAsset }>(
    `/projects/${projectId}/assets/fonts`,
    { method: "POST", body: JSON.stringify({ family }) },
  )
  return data.asset
}
