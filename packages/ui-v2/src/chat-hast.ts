import * as React from "react"

export interface HastNode {
  type?: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: Array<HastNode>
}

export function extractHastText(node: HastNode | undefined): string {
  if (!node) return ""
  if (node.type === "text" && typeof node.value === "string") {
    return node.value
  }
  if (!Array.isArray(node.children)) return ""
  return node.children.map((child) => extractHastText(child)).join("")
}

export function extractReactText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return ""
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node)
  }
  if (Array.isArray(node)) {
    return node.map((child) => extractReactText(child)).join("")
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractReactText(node.props.children)
  }
  return ""
}
