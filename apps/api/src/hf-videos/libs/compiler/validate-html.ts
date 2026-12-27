import { lintHyperframeHtml } from "@hyperframes/core/lint"
import { validateHyperframeHtmlContract } from "@hyperframes/core/compiler"
import type {
  HfLintFinding,
  HfLintSummary,
} from "@/hf-videos/libs/composition-spec"

/**
 * Validates compiled HyperFrames HTML against both `@hyperframes/core/lint`
 * and `@hyperframes/core/compiler` static guards.
 */
export async function validateCompiledHyperframeHtml(
  html: string,
): Promise<HfLintSummary> {
  const [lintResult, staticGuard] = await Promise.all([
    lintHyperframeHtml(html),
    validateHyperframeHtmlContract(html),
  ])

  const findings: HfLintFinding[] = lintResult.findings
    // Filter out `gsap_studio_edit_blocked` informational warning which fires on any
    // composition that uses GSAP tweens on ID selectors in a registered timeline
    .filter((f) => f.code !== "gsap_studio_edit_blocked")
    .map((f) => ({
      code: f.code,
      severity: f.severity,
      message: f.message,
      fixHint: f.fixHint,
      selector: f.selector,
      elementId: f.elementId,
    }))

  if (!staticGuard.isValid) {
    for (const missing of staticGuard.missingKeys) {
      findings.push({
        code: "static_contract_violation",
        severity: "error",
        message: `Static contract check failed: ${missing}`,
      })
    }
  }

  const errorCount = findings.filter((f) => f.severity === "error").length
  const warningCount = findings.filter((f) => f.severity === "warning").length
  const infoCount = findings.filter((f) => f.severity === "info").length

  return {
    ok: errorCount === 0,
    errorCount,
    warningCount,
    infoCount,
    findings,
  }
}
