const projectMutationLocks = new Map<string, Promise<unknown>>()

export async function withProjectMutationLock<T>(
  projectId: string,
  fn: () => Promise<T>,
): Promise<T> {
  const prev = projectMutationLocks.get(projectId) ?? Promise.resolve()
  const next = prev.catch(() => undefined).then(fn)
  projectMutationLocks.set(projectId, next)
  try {
    return await next
  } finally {
    if (projectMutationLocks.get(projectId) === next) {
      projectMutationLocks.delete(projectId)
    }
  }
}
