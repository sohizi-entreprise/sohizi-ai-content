export function runStreamKey(runId: string): string {
  return `hf:chat:run:${runId}`
}

export function activeRunsHashKey(userId: string, projectId: string): string {
  return `hf:chat:active:${userId}:${projectId}`
}

export function channelSignalStreamKey(
  userId: string,
  projectId: string,
): string {
  return `hf:chat:signal:${userId}:${projectId}`
}

export const CANCEL_PUBSUB_CHANNEL = "hf:chat:cancel"
