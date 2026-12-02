import { captureAnalyticsEvent } from "@sohizi/analytics/browser"
import { cloneElement, isValidElement } from "react"
import { useMutation } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { IconCirclePlusFilled } from "@tabler/icons-react"
import { toast } from "sonner"
import { isAxiosError } from "axios"
import { Button } from "@sohizi/ui/button"
import { Spinner } from "@sohizi/ui/spinner"
import { createProjectMutationOptions } from "../query-mutation"
import { DEFAULT_PROJECT_TITLE, createProjectSchema } from "../schema"
import type { MouseEvent, ReactElement, ReactNode } from "react"

type CreateProjectProps = {
  trigger?: ReactNode
}

export default function CreateProject({ trigger }: CreateProjectProps) {
  const { mutate: createProject, isPending } = useMutation(
    createProjectMutationOptions,
  )
  const navigate = useNavigate()

  const handleCreateProject = () => {
    if (isPending) return

    const output = createProjectSchema.safeParse({
      title: DEFAULT_PROJECT_TITLE,
    })
    if (!output.success) {
      toast.error(output.error.issues[0]?.message ?? "Invalid project name")
      return
    }

    createProject(output.data, {
      onSuccess: async (response) => {
        captureAnalyticsEvent("project_created", {
          project_id: response.id,
          mode: "blank",
        })
        toast.success("Blank project created")
        await navigate({
          to: "/projects/$projectId/editor",
          params: {
            projectId: response.id,
          },
        })
      },
      onError: (createError) => {
        if (
          isAxiosError(createError) &&
          typeof createError.response?.data?.error === "string"
        ) {
          toast.error(createError.response.data.error)
          return
        }
        toast.error(
          createError instanceof Error
            ? createError.message
            : "Failed to create project",
        )
      },
    })
  }

  if (trigger && isValidElement(trigger)) {
    const element = trigger as ReactElement<{
      onClick?: (event: MouseEvent) => void
      disabled?: boolean
    }>
    return cloneElement(element, {
      disabled: isPending || element.props.disabled,
      onClick: (event: MouseEvent) => {
        element.props.onClick?.(event)
        if (!event.defaultPrevented) {
          handleCreateProject()
        }
      },
    })
  }

  return (
    <Button
      type="button"
      onClick={handleCreateProject}
      disabled={isPending}
      className="flex items-center gap-2 rounded-xl px-5 font-semibold"
    >
      {isPending ? <Spinner /> : <IconCirclePlusFilled className="size-5" />}
      {isPending ? "Creating..." : "Start blank project"}
    </Button>
  )
}
