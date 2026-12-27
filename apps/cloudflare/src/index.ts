import { handleAudioTrim } from "./audio/handler"
import { handleHfRequest } from "./hf/routes"
import { errorResponse, json } from "./http"
import { handleUploadFromUrl } from "./r2/handler"
import { handlePlayer, handleYoutubeScreenshot } from "./youtube/handler"
import type { WorkerEnv } from "./env"

export { ContainerProxy } from "@cloudflare/containers"
export { HfAnalysisContainer, HfPreviewContainer } from "./hf/containers"
export { YoutubeBrowserPool } from "./youtube/browser-pool"

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url)

    try {
      if (url.pathname === "/v1/health") {
        return json({ ok: true })
      }

      if (url.pathname === "/v1/youtube-screenshots/player") {
        return handlePlayer(request)
      }

      if (url.pathname === "/v1/youtube-screenshots") {
        return await handleYoutubeScreenshot(request, env)
      }

      if (url.pathname === "/v1/upload-r2-from-url") {
        return await handleUploadFromUrl(request, env)
      }

      if (url.pathname === "/v1/trim-audio") {
        return await handleAudioTrim(request, env)
      }

      if (url.pathname.startsWith("/v1/hf/")) {
        return await handleHfRequest(request, env)
      }

      return new Response("Not found", { status: 404 })
    } catch (error) {
      return errorResponse(error)
    }
  },
}
