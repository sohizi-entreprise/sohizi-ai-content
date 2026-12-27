/** VBP 4.0. `blueprint-schema.json` is the contract; these types follow it. */
export type BlueprintMake =
  "ai_video" | "ai_image" | "stock_video" | "stock_image" | "mograph" | "user"

export type BlueprintCamera = {
  size?: string
  angle?: string
  on?: string | string[]
  move?: string
  lens?: number
  dof?: string
  light?: string
}

export type BlueprintLayer = {
  id?: string
  make?: BlueprintMake
  desc?: string
  tags?: string[]
  text?: string
  font?: string
  color?: string
  rect?: number[]
  blend?: string
  opacity?: number
  in?: number | string
  out?: number | string
  enter?: string
  exit?: string
  move?: string
  conf?: number
}

export type BlueprintEvent = {
  id?: string
  who?: string | string[]
  line?: string
  how?: string
  off?: boolean
  act?: string
  sfx?: string
  tags?: string[]
  wait?: number
  dur?: number
  at?: number | string
  src?: number[]
  conf?: number
}

export type BlueprintShot = {
  id: string
  end?: number | string
  in?: string
  out?: string
  cam?: BlueprintCamera
  shows?: string[]
  make: BlueprintMake
  desc?: string
  tags?: string[]
  still?: string
  over?: BlueprintLayer[]
  src?: { t?: number[]; kf?: number[] }
  conf?: number
}

export type BlueprintScene = {
  id: string
  intent?: string
  at?: string
  time?: string
  look?: Record<string, string>
  amb?: string
  events: BlueprintEvent[]
  shots: BlueprintShot[]
}

export type BlueprintThing = { name?: string; desc?: string; conf?: number }

export type StyleBlueprint = {
  vbp: "4.0"
  meta: {
    id: string
    title?: string
    type?: string
    lang?: string
    canvas: [number, number, number]
    target_dur?: number
  }
  origin: {
    mode: "planned" | "analyzed"
    source?: {
      uri: string
      dur?: number
      rights: "owned" | "licensed" | "reference_only"
    }
    fidelity?: "exact" | "style" | "structure"
    retime?: "fit_audio" | "lock"
  }
  style: {
    look: string
    palette?: string[]
    avoid?: string[]
    fonts?: Record<
      string,
      { family: string; weight?: number; case?: string; track?: number }
    >
    ease?: string
    safe?: number
  }
  chars?: Record<string, BlueprintThing & { voice?: unknown }>
  places?: Record<string, BlueprintThing>
  props?: Record<string, BlueprintThing>
  media?: Record<string, { kind: string; name?: string; desc?: string }>
  scenes: BlueprintScene[]
  graphics?: BlueprintLayer[]
  music?: Array<{
    id: string
    make: "stock" | "ai" | "user"
    desc?: string
    tags?: string[]
    bpm?: number
    meter?: number
    in?: number | string
    out?: number | string
  }>
  unknowns?: Array<{ at: string; q: string }>
}
