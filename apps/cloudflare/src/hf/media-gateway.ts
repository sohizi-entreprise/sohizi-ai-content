/** Host the containers use for media. Plain HTTP, answered inside the Worker. */
export const MEDIA_GATEWAY_HOST = "r2.internal"

/**
 * Containers have no internet access and no credentials. This is the only
 * thing they can reach: read-only objects from our own bucket.
 */
export async function serveMediaFromR2(
  request: Request,
  env: { R2_BUCKET: R2Bucket },
): Promise<Response> {
  if (request.method !== "GET") {
    return new Response("Method not allowed", { status: 405 })
  }
  let key: string
  try {
    key = decodeURIComponent(new URL(request.url).pathname.slice(1))
  } catch {
    return new Response("Bad key", { status: 400 })
  }
  const object = key ? await env.R2_BUCKET.get(key) : null
  if (!object) return new Response("Not found", { status: 404 })
  return new Response(object.body, {
    headers: {
      "Content-Type":
        object.httpMetadata?.contentType ?? "application/octet-stream",
      "Content-Length": String(object.size),
    },
  })
}
