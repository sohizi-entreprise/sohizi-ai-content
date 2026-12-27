import { v4 as uuidv4 } from "uuid"
import { S3Client } from "bun"
import { createHash, createHmac } from "node:crypto"
import { parseBuffer } from "music-metadata"
import type { AssetType } from "@/type"

const S3_SIGNED_URL_EXPIRY_SECONDS = 10 * 60
const S3_SIGNING_SERVICE = "s3"
const S3_SIGNING_TERMINATOR = "aws4_request"
const S3_SIGNING_ALGORITHM = "AWS4-HMAC-SHA256"

let s3Client: S3Client | undefined

type S3Config = {
  endpoint: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
  region: string
}

type SignedUrlMethod = "GET" | "PUT"

function getS3Config(): S3Config {
  const endpoint = process.env.R2_ENDPOINT
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
  const bucket = process.env.R2_BUCKET_NAME

  if (!endpoint) throw new Error("R2_ENDPOINT environment variable is required")
  if (!accessKeyId)
    throw new Error("R2_ACCESS_KEY_ID environment variable is required")
  if (!secretAccessKey)
    throw new Error("R2_SECRET_ACCESS_KEY environment variable is required")
  if (!bucket)
    throw new Error("R2_BUCKET_NAME environment variable is required")

  return {
    endpoint,
    accessKeyId,
    secretAccessKey,
    bucket,
    region: "auto",
  }
}

function getS3Client(): S3Client {
  if (s3Client) return s3Client
  const config = getS3Config()
  s3Client = new S3Client({
    endpoint: config.endpoint,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    bucket: config.bucket,
  })
  return s3Client
}

type AssetFolder = "images" | "videos" | "audios" | "documents" | "htmls"

const EXTENSION_TO_FOLDER: Record<string, AssetFolder> = {
  png: "images",
  jpg: "images",
  jpeg: "images",
  webp: "images",
  gif: "images",
  bmp: "images",
  svg: "images",
  avif: "images",
  mp4: "videos",
  webm: "videos",
  mov: "videos",
  m4v: "videos",
  avi: "videos",
  mkv: "videos",
  mp3: "audios",
  wav: "audios",
  ogg: "audios",
  m4a: "audios",
  aac: "audios",
  flac: "audios",
  weba: "audios",
  html: "htmls",
  htm: "htmls",
}

const FOLDER_TO_ASSET_TYPE: Record<AssetFolder, AssetType> = {
  images: "image",
  videos: "video",
  audios: "audio",
  documents: "document",
  htmls: "html",
}

const FOLDER_DEFAULT_EXT: Record<AssetFolder, string> = {
  images: "png",
  videos: "mp4",
  audios: "mp3",
  documents: "bin",
  htmls: "html",
}

export function classifyContentType(contentType: string): {
  assetType: AssetType
  folder: AssetFolder
} {
  if (contentType.startsWith("image/"))
    return { assetType: "image", folder: "images" }
  if (contentType.startsWith("video/"))
    return { assetType: "video", folder: "videos" }
  if (contentType.startsWith("audio/"))
    return { assetType: "audio", folder: "audios" }
  if (contentType === "text/html" || contentType.startsWith("text/html"))
    return { assetType: "html", folder: "htmls" }
  return { assetType: "document", folder: "documents" }
}

export function getAssetFolder(contentType: string): AssetFolder {
  return classifyContentType(contentType).folder
}

function folderFromUrl(sourceUrl: string): AssetFolder | null {
  if (sourceUrl.startsWith("data:")) {
    const match = /^data:([^;]+)/.exec(sourceUrl)
    return match ? getAssetFolder(match[1]) : null
  }
  try {
    const pathname = new URL(sourceUrl).pathname
    const ext = pathname.split(".").pop()?.toLowerCase()
    if (!ext) return null
    return EXTENSION_TO_FOLDER[ext] ?? null
  } catch {
    return null
  }
}

function resolveAssetFolder(
  contentType: string,
  sourceUrl: string,
): AssetFolder {
  const fromType = getAssetFolder(contentType)
  if (fromType !== "documents") return fromType
  return folderFromUrl(sourceUrl) ?? fromType
}

function fileNameFromSource(sourceUrl: string, folder: AssetFolder): string {
  if (sourceUrl.startsWith("data:")) {
    return `${FOLDER_TO_ASSET_TYPE[folder]}-${uuidv4().slice(0, 8)}.${FOLDER_DEFAULT_EXT[folder]}`
  }
  try {
    const name = decodeURIComponent(
      new URL(sourceUrl).pathname.split("/").pop() ?? "",
    )
    if (name) return name
  } catch {
    // fall through to generated name
  }
  return `${FOLDER_TO_ASSET_TYPE[folder]}-${uuidv4().slice(0, 8)}.${FOLDER_DEFAULT_EXT[folder]}`
}

export const VIDEO_MAX_UPLOAD_BYTES = 250 * 1024 * 1024
export const DEFAULT_MAX_UPLOAD_BYTES = 15 * 1024 * 1024

export function getMaxUploadSizeInBytes(contentType: string): number {
  if (contentType.startsWith("video/")) return VIDEO_MAX_UPLOAD_BYTES
  return DEFAULT_MAX_UPLOAD_BYTES
}

export function sanitizeFileName(fileName: string): string {
  return fileName
    .replace(/[/\\\s]+/g, "-")
    .toLowerCase()
    .trim()
}

function formatAmzDate(date: Date): string {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, "")
}

function getDateStamp(date: Date): string {
  return formatAmzDate(date).slice(0, 8)
}

function hmac(key: string | Buffer, value: string): Buffer {
  return createHmac("sha256", key).update(value).digest()
}

function getSigningKey(
  secretAccessKey: string,
  dateStamp: string,
  region: string,
): Buffer {
  const dateKey = hmac(`AWS4${secretAccessKey}`, dateStamp)
  const regionKey = hmac(dateKey, region)
  const serviceKey = hmac(regionKey, S3_SIGNING_SERVICE)
  return hmac(serviceKey, S3_SIGNING_TERMINATOR)
}

export function buildPublicUrl(storageKey: string): string {
  const baseUrl = process.env.R2_PUBLIC_URL
  if (!baseUrl)
    throw new Error("R2_PUBLIC_URL environment variable is required")

  return `${baseUrl.replace(/\/$/, "")}/${storageKey}`
}

export function buildCanonicalSignedHeaders(
  host: string,
  headers: Record<string, string> = {},
): { signedHeaders: string; canonicalHeaders: string } {
  const entries = Object.entries(headers).map(
    ([name, value]) => [name.toLowerCase().trim(), value.trim()] as const,
  )
  entries.push(["host", host.trim()])
  entries.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))

  return {
    signedHeaders: entries.map(([name]) => name).join(";"),
    canonicalHeaders: entries
      .map(([name, value]) => `${name}:${value}\n`)
      .join(""),
  }
}

function createSignedObjectUrl(
  config: S3Config,
  storageKey: string,
  method: SignedUrlMethod,
  queryParams: Record<string, string> = {},
  headers: Record<string, string> = {},
  now = new Date(),
  expiresSeconds = S3_SIGNED_URL_EXPIRY_SECONDS,
): string {
  const dateStamp = getDateStamp(now)
  const amzDate = formatAmzDate(now)
  const { url, canonicalUri } = buildObjectUploadUrl(
    config.endpoint,
    config.bucket,
    storageKey,
  )
  const credential = [
    config.accessKeyId,
    dateStamp,
    config.region,
    S3_SIGNING_SERVICE,
    S3_SIGNING_TERMINATOR,
  ].join("/")
  const { signedHeaders, canonicalHeaders } = buildCanonicalSignedHeaders(
    url.host,
    headers,
  )

  const signingQueryParams: Record<string, string> = {
    ...queryParams,
    "X-Amz-Algorithm": S3_SIGNING_ALGORITHM,
    "X-Amz-Credential": credential,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expiresSeconds),
    "X-Amz-SignedHeaders": signedHeaders,
  }

  const canonicalQueryString = buildCanonicalQueryString(signingQueryParams)
  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n")
  const credentialScope = [
    dateStamp,
    config.region,
    S3_SIGNING_SERVICE,
    S3_SIGNING_TERMINATOR,
  ].join("/")
  const stringToSign = [
    S3_SIGNING_ALGORITHM,
    amzDate,
    credentialScope,
    createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\n")
  const signingKey = getSigningKey(
    config.secretAccessKey,
    dateStamp,
    config.region,
  )
  const signature = createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex")

  url.search = `${canonicalQueryString}&X-Amz-Signature=${awsEncodeURIComponent(signature)}`
  return url.toString()
}

function createSignedPutUrl(
  config: S3Config,
  storageKey: string,
  contentType: string,
  contentLength: number,
  now = new Date(),
): string {
  return createSignedObjectUrl(
    config,
    storageKey,
    "PUT",
    {},
    {
      "content-length": String(contentLength),
      "content-type": contentType,
    },
    now,
  )
}

export function signPutObjectUrl(input: {
  endpoint: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  storageKey: string
  contentType: string
  contentLength: number
  now: Date
}): string {
  return createSignedPutUrl(
    {
      endpoint: input.endpoint,
      accessKeyId: input.accessKeyId,
      secretAccessKey: input.secretAccessKey,
      bucket: input.bucket,
      region: "auto",
    },
    input.storageKey,
    input.contentType,
    input.contentLength,
    input.now,
  )
}

function createSignedGetUrl(
  config: S3Config,
  storageKey: string,
  fileName: string,
): string {
  return createSignedObjectUrl(config, storageKey, "GET", {
    "response-content-disposition": buildAttachmentDisposition(fileName),
  })
}

function buildObjectUploadUrl(
  endpoint: string,
  bucket: string,
  storageKey: string,
): { url: URL; canonicalUri: string } {
  const url = new URL(endpoint.replace(/\/$/, ""))
  const basePath = normalizePath(url.pathname)
  const encodedStorageKey = encodePathSegments(storageKey)
  const canonicalUri =
    url.hostname.split(".")[0] === bucket
      ? joinPath(basePath, encodedStorageKey)
      : joinPath(basePath, awsEncodeURIComponent(bucket), encodedStorageKey)

  url.pathname = canonicalUri
  return { url, canonicalUri }
}

function buildCanonicalQueryString(params: Record<string, string>): string {
  return Object.entries(params)
    .map(
      ([key, value]) =>
        [awsEncodeURIComponent(key), awsEncodeURIComponent(value)] as const,
    )
    .sort(([aKey, aValue], [bKey, bValue]) => {
      if (aKey !== bKey) return aKey < bKey ? -1 : 1
      if (aValue !== bValue) return aValue < bValue ? -1 : 1
      return 0
    })
    .map(([key, value]) => `${key}=${value}`)
    .join("&")
}

function encodePathSegments(path: string): string {
  return path.split("/").map(awsEncodeURIComponent).join("/")
}

function normalizePath(path: string): string {
  const normalized = path.replace(/\/+$/, "")
  return normalized === "" ? "/" : normalized
}

function joinPath(...parts: string[]): string {
  const path = parts.filter(Boolean).join("/").replace(/\/+/g, "/")

  return path.startsWith("/") ? path : `/${path}`
}

function awsEncodeURIComponent(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

function buildAttachmentDisposition(fileName: string): string {
  const fallbackFileName =
    sanitizeFileName(fileName).replace(/[^\x20-\x7E]|["\r\n;]/g, "") ||
    "download"

  return `attachment; filename="${fallbackFileName}"; filename*=UTF-8''${awsEncodeURIComponent(fileName)}`
}

export async function generateSignedUploadUrl(
  fileName: string,
  contentType: string,
  contentLength: number,
  /** Replaces the default size limit and generated storage key. */
  override: { maxBytes?: number; storageKey?: string } = {},
): Promise<{ url: string; storageKey: string }> {
  if (!Number.isSafeInteger(contentLength) || contentLength < 0) {
    throw new Error("Invalid upload size")
  }
  const maxBytes = override.maxBytes ?? getMaxUploadSizeInBytes(contentType)
  if (contentLength > maxBytes) {
    throw new Error("File exceeds the maximum allowed size")
  }

  const assetFolder = getAssetFolder(contentType)
  const storageKey =
    override.storageKey ?? buildStoragePath(assetFolder, fileName)
  const config = getS3Config()

  return {
    url: createSignedPutUrl(config, storageKey, contentType, contentLength),
    storageKey,
  }
}

export async function generateSignedDownloadUrl(
  storageKey: string,
  fileName: string,
): Promise<{ url: string }> {
  const config = getS3Config()

  return {
    url: createSignedGetUrl(config, storageKey, fileName),
  }
}

type WorkerUploadFromUrlResponse = {
  url: string
  storageKey: string
  size: number
  contentType: string
  type: AssetType
}

async function uploadFromUrlViaWorker(
  sourceUrl: string,
  destinationPath?: string,
): Promise<WorkerUploadFromUrlResponse | null> {
  const workerUrl = process.env.CLOUDFLARE_WORKER_URL
  const token = process.env.CLOUDFLARE_WORKER_TOKEN
  if (!workerUrl || !token) return null

  const response = await fetch(
    `${workerUrl.replace(/\/$/, "")}/v1/upload-r2-from-url`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sourceUrl, destinationPath }),
      signal: AbortSignal.timeout(130_000),
    },
  )

  if (!response.ok) {
    let message = response.statusText || String(response.status)
    try {
      const payload = (await response.json()) as {
        error?: { message?: string }
      }
      if (payload.error?.message) message = payload.error.message
    } catch {
      // ignore non-JSON body
    }
    throw new Error(
      `Failed to upload from ${sourceUrl} via Cloudflare Worker: ${message}`,
    )
  }

  return (await response.json()) as WorkerUploadFromUrlResponse
}

async function streamUrlToR2(
  sourceUrl: string,
  destinationPath?: string,
): Promise<WorkerUploadFromUrlResponse> {
  const viaWorker = await uploadFromUrlViaWorker(sourceUrl, destinationPath)
  if (viaWorker) return viaWorker

  const response = await fetch(sourceUrl)
  if (!response.ok) {
    throw new Error(
      `Failed to download from ${sourceUrl}: ${response.statusText}`,
    )
  }

  const contentType =
    response.headers.get("content-type")?.split(";")[0]?.trim() ||
    "application/octet-stream"
  const folder = resolveAssetFolder(contentType, sourceUrl)
  const storageKey =
    destinationPath ??
    buildStoragePath(folder, fileNameFromSource(sourceUrl, folder))

  const writtenBytes = await getS3Client().write(storageKey, response, {
    type: contentType,
  })
  const contentLengthHeader = response.headers.get("content-length")
  const parsedLength =
    contentLengthHeader !== null && contentLengthHeader.trim() !== ""
      ? Number(contentLengthHeader)
      : Number.NaN
  const size =
    typeof writtenBytes === "number" && writtenBytes > 0
      ? writtenBytes
      : Number.isSafeInteger(parsedLength) && parsedLength >= 0
        ? parsedLength
        : (await getS3Client().stat(storageKey)).size

  return {
    url: buildPublicUrl(storageKey),
    storageKey,
    size,
    contentType,
    type: FOLDER_TO_ASSET_TYPE[folder],
  }
}

export async function uploadFromUrl(
  sourceUrl: string,
  destinationPath: string,
): Promise<{
  url: string
  storageKey: string
  size: number
  contentType: string
}> {
  const uploaded = await streamUrlToR2(sourceUrl, destinationPath)
  return {
    url: uploaded.url,
    storageKey: uploaded.storageKey,
    size: uploaded.size,
    contentType: uploaded.contentType,
  }
}

export async function uploadGeneratedMedia(sourceUrl: string): Promise<{
  url: string
  storageKey: string
  size: number
  type: AssetType
}> {
  if (sourceUrl.startsWith("data:")) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(sourceUrl)
    if (!match) {
      throw new Error("Invalid data URL for media upload")
    }
    const contentType = match[1] || "application/octet-stream"
    const buffer = Buffer.from(match[2], "base64")
    const folder = resolveAssetFolder(contentType, sourceUrl)
    const destPath = buildStoragePath(
      folder,
      fileNameFromSource(sourceUrl, folder),
    )
    const uploaded = await uploadFromBuffer(buffer, destPath, contentType)
    return { ...uploaded, type: FOLDER_TO_ASSET_TYPE[folder] }
  }

  const uploaded = await streamUrlToR2(sourceUrl)
  return {
    url: uploaded.url,
    storageKey: uploaded.storageKey,
    size: uploaded.size,
    type: uploaded.type,
  }
}

export async function uploadFromBuffer(
  buffer: Buffer,
  destinationPath: string,
  contentType: string,
): Promise<{ url: string; storageKey: string; size: number }> {
  await getS3Client().write(destinationPath, buffer, {
    type: contentType,
  })

  return {
    url: buildPublicUrl(destinationPath),
    storageKey: destinationPath,
    size: buffer.length,
  }
}

export function buildStoragePath(
  assetType: "images" | "videos" | "audios" | "documents" | "htmls",
  filename: string,
): string {
  const key = uuidv4()
  return `${assetType}/${key}/${sanitizeFileName(filename)}`
}

export async function fileExists(storageKey: string): Promise<boolean> {
  const client = getS3Client()
  return await client.exists(storageKey)
}

/** Size and type only; unlike `getFileMetadata` it never downloads the file. */
export async function getFileStat(
  storageKey: string,
): Promise<{ contentType: string; size: number }> {
  const stat = await getS3Client().stat(storageKey)
  return { contentType: stat.type, size: stat.size }
}

export type FileMetadataResult = {
  contentType: string
  size: number
  duration?: number
}

export async function getFileMetadata(
  storageKey: string,
): Promise<FileMetadataResult> {
  const client = getS3Client()
  const stat = await client.stat(storageKey)
  const contentType = stat.type

  let duration: number | undefined

  if (contentType.startsWith("audio/")) {
    const buffer = Buffer.from(await client.file(storageKey).arrayBuffer())
    try {
      const metadata = await parseBuffer(buffer, { mimeType: contentType })
      duration = metadata.format.duration
    } catch {
      // duration stays undefined if parsing fails
    }
  }

  return {
    contentType,
    size: stat.size,
    duration,
  }
}

export async function readFileBuffer(storageKey: string): Promise<Buffer> {
  const arrayBuffer = await getS3Client().file(storageKey).arrayBuffer()
  return Buffer.from(arrayBuffer)
}

const DELETE_CONCURRENCY = 10

function isMissingObject(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const record = error as {
    code?: string
    status?: number
    statusCode?: number
    message?: string
  }
  if (record.code === "NoSuchKey" || record.code === "NotFound") return true
  const status = record.status ?? record.statusCode
  if (status === 404) return true
  return /NoSuchKey|Not Found/i.test(record.message ?? "")
}

export async function deleteFile(storageKey: string): Promise<void> {
  try {
    await getS3Client().delete(storageKey)
  } catch (error) {
    if (isMissingObject(error)) return
    throw error
  }
}

export async function deleteFiles(storageKeys: string[]): Promise<void> {
  const keys = [...new Set(storageKeys)]
  if (keys.length === 0) return

  let cursor = 0
  const run = async () => {
    while (cursor < keys.length) {
      const key = keys[cursor]
      cursor += 1
      if (key) await deleteFile(key)
    }
  }
  const workers = Math.min(DELETE_CONCURRENCY, keys.length)
  await Promise.all(Array.from({ length: workers }, () => run()))
}
