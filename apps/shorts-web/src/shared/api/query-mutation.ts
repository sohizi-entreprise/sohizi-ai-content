import {
  infiniteQueryOptions,
  mutationOptions,
  queryOptions,
} from "@tanstack/react-query"
import * as requests from "./requests"
import type {
  CreateProjectInput,
  HfCreateReferenceInput,
  HfDocumentType,
  HfProjectEdit,
  HfStockFilter,
  HfStockType,
} from "./hf-video"

export const hfVideoKeys = {
  projects: () => ["hf-video-projects"] as const,
  project: (projectId: string) => ["hf-video-project", projectId] as const,
  documents: (projectId: string) => ["hf-video-documents", projectId] as const,
  references: (projectId: string) =>
    ["hf-video-references", projectId] as const,
  assets: (projectId: string) => ["hf-video-assets", projectId] as const,
  stock: (type: HfStockType, filter: HfStockFilter | null, query: string) =>
    ["hf-video-stock", type, filter, query] as const,
  fonts: (query: string) => ["hf-video-fonts", query] as const,
  document: (projectId: string, type: HfDocumentType) =>
    ["hf-video-document", projectId, type] as const,
  documentVersions: (projectId: string, type: HfDocumentType) =>
    ["hf-video-document", projectId, type, "versions"] as const,
  documentVersion: (
    projectId: string,
    type: HfDocumentType,
    versionId: string,
  ) => ["hf-video-document", projectId, type, "versions", versionId] as const,
  edits: (projectId: string) => ["hf-video-edits", projectId] as const,
  chats: (projectId: string) => ["hf-video-chats", projectId] as const,
  chatMessages: (projectId: string, conversationId: string) =>
    ["hf-video-chat-messages", projectId, conversationId] as const,
}

export const listProjectsQueryOptions = () =>
  queryOptions({
    queryKey: hfVideoKeys.projects(),
    queryFn: requests.fetchProjects,
  })

export const getProjectBundleQueryOptions = (projectId: string) =>
  queryOptions({
    queryKey: hfVideoKeys.project(projectId),
    queryFn: () => requests.fetchProjectBundle(projectId),
  })

export const listProjectDocumentsQueryOptions = (projectId: string) =>
  queryOptions({
    queryKey: hfVideoKeys.documents(projectId),
    queryFn: () => requests.listProjectDocuments(projectId),
  })

export const listProjectReferencesQueryOptions = (projectId: string) =>
  queryOptions({
    queryKey: hfVideoKeys.references(projectId),
    queryFn: () => requests.listProjectReferences(projectId),
  })

export const getProjectDocumentQueryOptions = (
  projectId: string,
  type: HfDocumentType,
) =>
  queryOptions({
    queryKey: hfVideoKeys.document(projectId, type),
    queryFn: () => requests.getProjectDocument({ projectId, type }),
  })

export const listDocumentVersionsQueryOptions = (
  projectId: string,
  type: HfDocumentType,
) =>
  queryOptions({
    queryKey: hfVideoKeys.documentVersions(projectId, type),
    queryFn: () => requests.listDocumentVersions({ projectId, type }),
  })

export const getDocumentVersionQueryOptions = (
  projectId: string,
  type: HfDocumentType,
  versionId: string,
) =>
  queryOptions({
    queryKey: hfVideoKeys.documentVersion(projectId, type, versionId),
    queryFn: () => requests.getDocumentVersion({ projectId, type, versionId }),
    staleTime: Infinity,
  })

export const restoreDocumentVersionMutationOptions = (
  projectId: string,
  type: HfDocumentType,
) =>
  mutationOptions({
    mutationFn: (versionId: string) =>
      requests.restoreDocumentVersion({ projectId, type, versionId }),
    onSuccess: (_document, _versionId, _onMutateResult, context) => {
      void context.client.invalidateQueries({
        queryKey: hfVideoKeys.documentVersions(projectId, type),
      })
      void context.client.invalidateQueries({
        queryKey: hfVideoKeys.documents(projectId),
      })
    },
  })

export const listProjectChatsQueryOptions = (projectId: string) =>
  queryOptions({
    queryKey: hfVideoKeys.chats(projectId),
    queryFn: () => requests.listProjectChats(projectId),
  })

export const getChatMessagesQueryOptions = (
  projectId: string,
  conversationId: string,
) =>
  queryOptions({
    queryKey: hfVideoKeys.chatMessages(projectId, conversationId),
    queryFn: () => requests.getChatMessages({ projectId, conversationId }),
  })

export const createProjectMutationOptions = () =>
  mutationOptions({
    mutationFn: (input: CreateProjectInput) => requests.createProject(input),
    meta: {
      invalidateQueries: [hfVideoKeys.projects()],
    },
  })

export const deleteProjectClipMutationOptions = (projectId: string) =>
  mutationOptions({
    mutationFn: (clipKey: string) =>
      requests.deleteProjectClip({ projectId, clipKey }),
    onSuccess: (updated, _clipKey, _onMutateResult, context) => {
      context.client.setQueryData(hfVideoKeys.project(projectId), updated)
    },
  })

/**
 * Edits run one at a time, and only the last one in the queue writes the cache:
 * an earlier response would undo edits that are still waiting to be sent.
 */
export const editProjectMutationOptions = (projectId: string) =>
  mutationOptions({
    mutationKey: hfVideoKeys.edits(projectId),
    scope: { id: `hf-video-edits-${projectId}` },
    mutationFn: (edit: HfProjectEdit) => requests.editProject(projectId, edit),
    onSuccess: (updated, _edit, _onMutateResult, context) => {
      const pending = context.client.isMutating({
        mutationKey: hfVideoKeys.edits(projectId),
      })
      if (pending <= 1) {
        context.client.setQueryData(hfVideoKeys.project(projectId), updated)
      }
    },
    onError: (_error, _edit, _onMutateResult, context) => {
      void context.client.invalidateQueries({
        queryKey: hfVideoKeys.project(projectId),
      })
    },
  })

export const recompileProjectMutationOptions = (projectId: string) =>
  mutationOptions({
    mutationFn: () => requests.recompileProject(projectId),
    onSuccess: (updated, _variables, _onMutateResult, context) => {
      context.client.setQueryData(hfVideoKeys.project(projectId), updated)
    },
  })

export const listProjectAssetsQueryOptions = (projectId: string) =>
  queryOptions({
    queryKey: hfVideoKeys.assets(projectId),
    queryFn: () => requests.listProjectAssets(projectId),
  })

/** Providers limit how often we may search, so results are kept for a while. */
const SEARCH_STALE_MS = 10 * 60 * 1000

export const searchStockQueryOptions = (
  type: HfStockType,
  filter: HfStockFilter | null,
  query: string,
) =>
  infiniteQueryOptions({
    queryKey: hfVideoKeys.stock(type, filter, query),
    queryFn: ({ pageParam }) =>
      requests.searchStock({ type, filter, query, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.hasMore ? lastPageParam + 1 : undefined,
    enabled: query.length > 0,
    staleTime: SEARCH_STALE_MS,
    retry: false,
  })

export const searchFontsQueryOptions = (query: string) =>
  infiniteQueryOptions({
    queryKey: hfVideoKeys.fonts(query),
    queryFn: ({ pageParam }) =>
      requests.searchFonts({ query, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.hasMore ? lastPageParam + 1 : undefined,
    staleTime: SEARCH_STALE_MS,
    retry: false,
  })

export const importStockItemMutationOptions = (projectId: string) =>
  mutationOptions({
    mutationFn: (input: { type: HfStockType; id: string }) =>
      requests.importStockItem(projectId, input),
    onSuccess: (_asset, _input, _onMutateResult, context) =>
      context.client.invalidateQueries({
        queryKey: hfVideoKeys.assets(projectId),
      }),
  })

export const addProjectFontMutationOptions = (projectId: string) =>
  mutationOptions({
    mutationFn: (family: string) => requests.addProjectFont(projectId, family),
    onSuccess: (_asset, _family, _onMutateResult, context) => {
      // The video is compiled again when it already uses this font.
      void context.client.invalidateQueries({
        queryKey: hfVideoKeys.project(projectId),
      })
      return context.client.invalidateQueries({
        queryKey: hfVideoKeys.assets(projectId),
      })
    },
  })

export const createProjectReferenceMutationOptions = (projectId: string) =>
  mutationOptions({
    mutationFn: (input: HfCreateReferenceInput) =>
      requests.createProjectReference(projectId, input),
    onSuccess: (_reference, _input, _onMutateResult, context) =>
      context.client.invalidateQueries({
        queryKey: hfVideoKeys.references(projectId),
      }),
  })
