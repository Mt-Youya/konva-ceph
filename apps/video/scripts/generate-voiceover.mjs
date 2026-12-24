import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

import { createServer } from "vite"

const currentDir = dirname(fileURLToPath(import.meta.url))
const outDir = resolve(currentDir, "../out/voiceover")
const storyboardPath = resolve(currentDir, "../../../packages/explainer/src/storyboard.ts")

function assertMacOsSay() {
  try {
    execFileSync("which", ["say"], { stdio: "ignore" })
  } catch {
    throw new Error("macOS `say` command not found. Use browser Web Speech API or a TTS provider on non-macOS hosts.")
  }
}

async function main() {
  assertMacOsSay()
  mkdirSync(outDir, { recursive: true })

  const server = await createServer({ logLevel: "silent" })
  try {
    const mod = await server.ssrLoadModule(storyboardPath)
    const cues = mod.SUBTITLE_CUES
    const manifest = []

    for (const cue of cues) {
      const filename = `${cue.id}.aiff`
      const target = resolve(outDir, filename)
      execFileSync("say", ["-v", "Tingting", "-r", "195", "-o", target, cue.text])
      manifest.push({
        id: cue.id,
        chapterId: cue.chapterId,
        startSec: cue.startSec,
        endSec: cue.endSec,
        file: filename,
      })
    }

    writeFileSync(resolve(outDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`)
    console.log(`Generated ${manifest.length} Chinese voiceover clips in ${outDir}`)
  } finally {
    await server.close()
  }
}

await main()
