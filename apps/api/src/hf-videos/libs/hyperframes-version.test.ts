import { describe, expect, it } from "bun:test"
import apiPackage from "../../../package.json"
import {
  HYPERFRAMES_RUNTIME_URL,
  HYPERFRAMES_VERSION,
  pinHyperframesRuntime,
} from "./hyperframes-version"

describe("hyperframes version", () => {
  it("matches the installed linter", () => {
    expect(apiPackage.dependencies["@hyperframes/core"]).toBe(
      HYPERFRAMES_VERSION,
    )
  })

  it("pins unversioned and older runtime URLs", () => {
    const path = "dist/hyperframe.runtime.iife.js"
    for (const version of ["", "@0.6.121"]) {
      expect(
        pinHyperframesRuntime(
          `<script src="https://cdn.jsdelivr.net/npm/@hyperframes/core${version}/${path}"></script>`,
        ),
      ).toBe(`<script src="${HYPERFRAMES_RUNTIME_URL}"></script>`)
    }
  })
})
