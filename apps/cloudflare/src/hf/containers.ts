import { Container } from "@cloudflare/containers"
import { MEDIA_GATEWAY_HOST, serveMediaFromR2 } from "./media-gateway"
import type { WorkerEnv } from "../env"

type ContainerState = ConstructorParameters<typeof Container>[0]

function mediaEnv(env: WorkerEnv) {
  return {
    ALLOWED_MEDIA_HOSTS: new URL(env.R2_PUBLIC_URL).hostname,
    MEDIA_GATEWAY: `http://${MEDIA_GATEWAY_HOST}`,
  }
}

/** Draws compositions. One per project, so repeat previews find warm media. */
export class HfPreviewContainer extends Container<WorkerEnv> {
  defaultPort = 8080
  sleepAfter = "3m"
  enableInternet = false

  constructor(ctx: ContainerState, env: WorkerEnv) {
    super(ctx, env)
    this.envVars = mediaEnv(env)
  }
}

/** Measures audio and video. One per job, so parts of a video run in parallel. */
export class HfAnalysisContainer extends Container<WorkerEnv> {
  defaultPort = 8080
  sleepAfter = "3m"
  enableInternet = false

  constructor(ctx: ContainerState, env: WorkerEnv) {
    super(ctx, env)
    this.envVars = mediaEnv(env)
  }
}

HfPreviewContainer.outboundByHost = { [MEDIA_GATEWAY_HOST]: serveMediaFromR2 }
HfAnalysisContainer.outboundByHost = { [MEDIA_GATEWAY_HOST]: serveMediaFromR2 }
