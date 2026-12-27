import { handleMediaGeneration } from "@/features/media-engine/inngest"
import { handleHtmlVideoGeneration } from "@/features/media-engine/html-video-inngest"
import { handleVideoExportPoll } from "@/features/video-editor/inngest"
import { recoverStuckJobs } from "@/features/capacity/recovery"
import {
  sweepBillingReservations,
  sweepBillingWallets,
  reconcileStripeBilling,
} from "@/features/billing/inngest"
import { sweepExpiredArtifacts } from "@/agent/harness/film-studio/artifact-expiration"
import { sweepExpiredAssets } from "@/features/media-engine/asset-expiration"
import {
  handleHfAudioMap,
  handleHfStyleBlueprint,
  handleHfTranscript,
} from "@/hf-videos/features/media-analysis/inngest"

export { inngest } from "./client"

export const functions = [
  handleHtmlVideoGeneration,
  handleMediaGeneration,
  handleVideoExportPoll,
  recoverStuckJobs,
  sweepBillingReservations,
  sweepBillingWallets,
  reconcileStripeBilling,
  sweepExpiredArtifacts,
  sweepExpiredAssets,
  handleHfAudioMap,
  handleHfStyleBlueprint,
  handleHfTranscript,
]
