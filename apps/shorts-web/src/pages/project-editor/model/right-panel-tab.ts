import type { HfDocumentType } from "@/shared/api"

export type RightPanelTab = "video" | "code" | "assets" | HfDocumentType

export function isDocumentTab(tab: RightPanelTab): tab is HfDocumentType {
  return tab !== "video" && tab !== "code" && tab !== "assets"
}

/** The tab to show once `closing` is gone: the last one still open, or the video. */
export function getTabAfterClose(input: {
  closing: RightPanelTab
  active: RightPanelTab
  openDocumentTabs: ReadonlyArray<HfDocumentType>
  assetsTabOpen: boolean
}): RightPanelTab {
  const { closing, active, openDocumentTabs, assetsTabOpen } = input
  if (active !== closing) return active
  const documents = openDocumentTabs.filter((tab) => tab !== closing)
  if (documents.length > 0) return documents[documents.length - 1]
  return assetsTabOpen && closing !== "assets" ? "assets" : "video"
}
