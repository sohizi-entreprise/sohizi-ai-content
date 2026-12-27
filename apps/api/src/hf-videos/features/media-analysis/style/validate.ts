import Ajv2020 from "ajv/dist/2020"
import blueprintSchema from "@/hf-videos/blueprint-schema.json"
import type { StyleBlueprint } from "./types"

const validate = new Ajv2020({
  allErrors: true,
  strict: false,
}).compile<StyleBlueprint>(blueprintSchema)

/** Readable problems, or an empty list when the blueprint fits the schema. */
export function findBlueprintProblems(blueprint: unknown): string[] {
  if (validate(blueprint)) return []
  return (validate.errors ?? []).map(
    (error) => `${error.instancePath || "/"} ${error.message ?? "is invalid"}`,
  )
}
