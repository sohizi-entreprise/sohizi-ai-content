import type {
  CreateTemplateInput,
  CreateTemplateResponse,
  DirectoryChildrenPage,
  FileNode,
  ModelPreferenceEstimateResponse,
  ModelPreferenceKey,
  ModelPreferenceParameters,
  PaginatedResponse,
  ProjectAssetFile,
  ProjectGenerationTarget,
  ProjectListItem,
  ProjectModelPreference,
  ProjectOptions,
  ProjectResponse,
} from "./type"
import type { createProjectSchema, renameProjectSchema } from "./schema"
import type { z } from "zod"
import api from "@/lib/axios"
import { throwApiError } from "@/lib/errors"
import { parseSseStream } from "@/lib/sse"

export const listProjects = async (
  cursor?: string,
  limit?: number,
): Promise<PaginatedResponse<ProjectListItem>> => {
  const response = await api.get("/projects", { params: { cursor, limit } })
  return response.data
}

export const getProject = async (
  id: string,
): Promise<{
  project: Omit<ProjectResponse, "format" | "genre">
  rootFolderId: string
  rootFiles: Array<FileNode>
}> => {
  try {
    const response = await api.get(`/projects/${id}`)
    return response.data
  } catch (error) {
    throwApiError(error, "Failed to get project", {
      notFound: "Project not found",
    })
  }
}

export const deleteProject = async (id: string, title: string) => {
  const response = await api.delete(`/projects/${id}`, {
    params: { title },
  })
  return response.data
}

export const updateProject = async (
  id: string,
  data: z.infer<typeof renameProjectSchema>,
) => {
  const response = await api.put(`/projects/${id}`, data)
  return response.data
}

export const createProject = async (
  data: z.infer<typeof createProjectSchema>,
): Promise<ProjectResponse> => {
  const response = await api.post("/projects", data)
  return response.data
}

export const getProjectOptions = async (
  generationTarget?: ProjectGenerationTarget,
): Promise<ProjectOptions> => {
  const response = await api.get("/projects/options", {
    params: generationTarget ? { generationTarget } : undefined,
  })
  return response.data
}

export type StreamProjectIdeaParams = {
  format?: string
  presets?: Array<{ id: string; value: string }>
  signal?: AbortSignal
  onChunk: (text: string) => void
}

export const streamProjectIdea = async ({
  format,
  presets = [],
  signal,
  onChunk,
}: StreamProjectIdeaParams): Promise<void> => {
  const response = await fetch("/api/projects/generate-idea", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      ...(format ? { format } : {}),
      presets,
    }),
    signal,
  })

  if (!response.ok) {
    let errorMessage = "Failed to generate idea"
    try {
      const data = (await response.json()) as {
        error?: string
        message?: string
      }
      if (typeof data.error === "string" && data.error) {
        errorMessage = data.error
      } else if (typeof data.message === "string" && data.message) {
        errorMessage = data.message
      }
    } catch {
      // ignore JSON parse error
    }
    throw new Error(errorMessage)
  }

  if (!response.body) {
    throw new Error("Empty response stream")
  }

  for await (const message of parseSseStream(response.body)) {
    if (!message.data) continue
    let parsed: { text?: string; error?: string; event?: string }
    try {
      parsed = JSON.parse(message.data) as {
        text?: string
        error?: string
        event?: string
      }
    } catch {
      continue
    }

    const eventType = message.event || parsed.event
    if (eventType === "delta" && typeof parsed.text === "string") {
      onChunk(parsed.text)
    } else if (eventType === "error") {
      throw new Error(parsed.error || "Failed to generate idea")
    } else if (eventType === "done") {
      break
    }
  }
}

export const listFileTreePerDirectory = async (
  projectId: string,
  parentId: string,
): Promise<Array<FileNode>> => {
  const response = await api.get(`/projects/${projectId}/files`, {
    params: { parentId },
  })
  return response.data
}

export const listDirectoryChildren = async (
  projectId: string,
  parentId: string,
  options?: { cursor?: string; limit?: number; signal?: AbortSignal },
): Promise<DirectoryChildrenPage> => {
  const response = await api.get(`/projects/${projectId}/files/children`, {
    params: {
      parentId,
      cursor: options?.cursor,
      limit: options?.limit,
    },
    signal: options?.signal,
  })
  return response.data
}

type SearchFilesByNameOptions = {
  signal?: AbortSignal
  directory?: boolean
  type?: string
  format?: string
}

export const getFileNodeByPath = async (
  projectId: string,
  path: string,
): Promise<FileNode> => {
  const response = await api.get(`/projects/${projectId}/files/by-path`, {
    params: { path },
  })
  return response.data
}

export const getFileNodeById = async (
  projectId: string,
  fileId: string,
): Promise<FileNode> => {
  const response = await api.get(`/projects/${projectId}/files/${fileId}/node`)
  return response.data
}

export const searchFilesByName = async (
  projectId: string,
  name: string,
  limit?: number,
  options?: SearchFilesByNameOptions,
): Promise<Array<FileNode>> => {
  const response = await api.get(`/projects/${projectId}/files/search`, {
    params: {
      name,
      limit,
      directory: options?.directory,
      type: options?.type,
      format: options?.format,
    },
    signal: options?.signal,
  })
  return response.data
}

export const listFilesByType = async (
  projectId: string,
  type: string,
  limit = 100,
  options?: { signal?: AbortSignal },
): Promise<Array<FileNode>> => {
  const response = await api.get(`/projects/${projectId}/files/by-type`, {
    params: { type, limit },
    signal: options?.signal,
  })
  return response.data
}

export type ListProjectAssetsOptions = {
  name?: string
  type?: "image" | "video" | "audio"
  limit?: number
  signal?: AbortSignal
}

export const listProjectAssets = async (
  projectId: string,
  options?: ListProjectAssetsOptions,
): Promise<Array<ProjectAssetFile>> => {
  const response = await api.get(`/projects/${projectId}/files/assets`, {
    params: {
      name: options?.name,
      type: options?.type,
      limit: options?.limit,
    },
    signal: options?.signal,
  })
  return response.data
}

export type FolderMediaFile = {
  id: string
  name: string
  url: string
  type: "image" | "video" | "audio"
}

export const listFolderMedia = async (
  projectId: string,
  folderId: string,
  options?: {
    type?: "image" | "video" | "audio"
    limit?: number
    signal?: AbortSignal
  },
): Promise<Array<FolderMediaFile>> => {
  const response = await api.get(
    `/projects/${projectId}/files/${folderId}/media`,
    {
      params: {
        type: options?.type,
        limit: options?.limit,
      },
      signal: options?.signal,
    },
  )
  return response.data
}

export const createFileNode = async (
  projectId: string,
  data: {
    name: string
    directory: boolean
    parentId: string
    position: number
    type: string | null
    format: string | null
  },
): Promise<FileNode> => {
  const response = await api.post(`/projects/${projectId}/files`, {
    ...data,
    projectId,
  })
  return response.data
}

export const renameFileNode = async (
  projectId: string,
  fileId: string,
  name: string,
): Promise<FileNode> => {
  const response = await api.put(
    `/projects/${projectId}/files/${fileId}/rename`,
    { name },
  )
  return response.data
}

export const moveFileNode = async (
  projectId: string,
  fileId: string,
  data: {
    parentId?: string | null
    anchorId?: string | null
    position: "start" | "end" | "before" | "after"
  },
): Promise<FileNode> => {
  const response = await api.put(
    `/projects/${projectId}/files/${fileId}/move`,
    data,
  )
  return response.data
}

export const deleteFileNode = async (
  projectId: string,
  fileId: string,
): Promise<{ ok: boolean }> => {
  const response = await api.delete(`/projects/${projectId}/files/${fileId}`)
  return response.data
}

export const createTemplate = async (
  data: CreateTemplateInput,
): Promise<CreateTemplateResponse> => {
  const response = await api.post("/projects/templates", data)
  return response.data
}

export const getProjectModelPreferences = async (
  projectId: string,
): Promise<Array<ProjectModelPreference>> => {
  const response = await api.get(`/projects/${projectId}/model-preferences`)
  return response.data.preferences
}

export const estimateProjectModelPreference = async (
  projectId: string,
  data: {
    key: ModelPreferenceKey
    modelId: string
    parameters?: ModelPreferenceParameters
  },
): Promise<ModelPreferenceEstimateResponse> => {
  const response = await api.post(
    `/projects/${projectId}/model-preferences/estimate`,
    data,
  )
  return response.data
}

export const updateProjectModelPreference = async (
  projectId: string,
  data: {
    key: ModelPreferenceKey
    modelId: string
    parameters?: ModelPreferenceParameters
  },
): Promise<ProjectModelPreference> => {
  const response = await api.patch(
    `/projects/${projectId}/model-preferences`,
    data,
  )
  return response.data.preference
}
