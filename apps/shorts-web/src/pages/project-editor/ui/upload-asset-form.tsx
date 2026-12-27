import { useEffect, useRef, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button, Icon, ProgressBar, cn } from "@sohizi/ui-v2"
import {
  getUploadAccept,
  getUploadHint,
  getUploadProblem,
  uploadProjectAsset,
} from "../model/asset-upload"
import type { AssetUploadKind } from "../model/asset-upload"
import { hfVideoKeys } from "@/shared/api"

export function UploadAssetForm({
  projectId,
  kind,
  onDone,
}: {
  projectId: string
  kind: AssetUploadKind
  onDone: () => void
}) {
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [progress, setProgress] = useState(0)
  const [problem, setProblem] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const upload = useMutation({
    mutationFn: (file: File) => {
      const controller = new AbortController()
      abortRef.current = controller
      return uploadProjectAsset({
        projectId,
        kind,
        file,
        onProgress: setProgress,
        signal: controller.signal,
      })
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: hfVideoKeys.assets(projectId),
      }),
  })

  // Closing the dialog cancels an upload that is still running.
  useEffect(() => () => abortRef.current?.abort(), [])

  const start = (file: File | undefined) => {
    if (!file || upload.isPending) return
    const found = getUploadProblem(kind, file)
    setProblem(found)
    if (found) return
    setProgress(0)
    // These callbacks don't run once the dialog is closed.
    upload.mutate(file, {
      onSuccess: onDone,
      onError: (error) => {
        if (error.name !== "AbortError") setProblem(error.message)
      },
    })
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        start(event.dataTransfer.files[0])
      }}
      className={cn(
        "flex min-h-70 flex-col items-center justify-center gap-4 rounded-lg border border-dashed bg-surface-2 p-6 text-center",
        dragging ? "border-border-fire" : "border-border-strong",
      )}
    >
      <Icon name="upload" size={24} className="text-text-secondary" />
      {upload.isPending ? (
        <div className="flex w-full max-w-80 flex-col items-center gap-3">
          <p className="w-full truncate text-[0.875rem] leading-5 text-text-primary">
            {progress < 100
              ? `Uploading ${upload.variables.name}, ${Math.round(progress)}%`
              : "Saving to your project"}
          </p>
          <ProgressBar value={progress} className="w-full" />
          <Button
            variant="Ghost"
            size="S"
            label="Cancel"
            onClick={() => abortRef.current?.abort()}
          />
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <p className="text-[0.875rem] leading-5 font-medium text-text-primary">
              Drop a file here, or choose one
            </p>
            <p className="text-[0.8125rem] leading-4.5 text-text-secondary">
              {getUploadHint(kind)}
            </p>
          </div>
          <Button
            variant="Fire"
            label="Choose a file"
            data-autofocus
            onClick={() => inputRef.current?.click()}
          />
        </>
      )}
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={getUploadAccept(kind)}
        onChange={(event) => {
          start(event.target.files?.[0])
          // Lets the same file be picked again after a problem.
          event.target.value = ""
        }}
      />
      {problem ? (
        <p
          role="alert"
          className="text-[0.8125rem] leading-4.5 text-status-danger"
        >
          {problem}
        </p>
      ) : null}
    </div>
  )
}
