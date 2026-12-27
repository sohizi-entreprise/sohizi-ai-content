import puppeteer from "puppeteer-core"

const EXECUTABLE = process.env.CHROMIUM_PATH ?? "/usr/bin/chromium"

let launched = null

/** One browser serves every preview; launching costs more than a frame. */
export async function getBrowser() {
  const current = await launched?.catch(() => null)
  if (current?.connected) return current
  launched = puppeteer.launch({
    executablePath: EXECUTABLE,
    headless: true,
    args: [
      // The container is the sandbox: it runs as root and has no internet.
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      // Without a GPU, layers are joined faster outside the emulated one.
      "--disable-gpu-compositing",
      "--hide-scrollbars",
      "--mute-audio",
      "--autoplay-policy=no-user-gesture-required",
    ],
  })
  return launched
}

/** A page stuck in a script loop cannot be closed, so the browser must go. */
export async function killBrowser() {
  const browser = await launched?.catch(() => null)
  launched = null
  browser?.process()?.kill("SIGKILL")
}
