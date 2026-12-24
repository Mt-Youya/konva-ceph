import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

import { EdgeTTS } from "node-edge-tts"
import { createServer } from "vite"

const currentDir = dirname(fileURLToPath(import.meta.url))
const outDir = resolve(currentDir, "../../web/public/audio/voiceover")
const storyboardPath = resolve(currentDir, "../../../packages/explainer/src/storyboard.ts")

const voice = process.env.TTS_VOICE || "zh-CN-YunxiNeural"
const rate = process.env.TTS_RATE || "default"
const pitch = process.env.TTS_PITCH || "default"
const proxy = process.env.TTS_PROXY || process.env.HTTPS_PROXY || process.env.HTTP_PROXY || undefined
const timeout = Number(process.env.TTS_TIMEOUT || 30000)
const force = process.argv.includes("--force")

async function synthesizeWithRetry(tts, text, target, maxAttempts = 3) {
  let lastError
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await tts.ttsPromise(text, target)
      return
    } catch (error) {
      lastError = error
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 800 * attempt))
      }
    }
  }
  throw lastError
}

async function main() {
  mkdirSync(outDir, { recursive: true })

  const tts = new EdgeTTS({
    voice,
    lang: "zh-CN",
    outputFormat: "audio-24khz-48kbitrate-mono-mp3",
    rate,
    pitch,
    proxy,
    timeout,
  })

  const server = await createServer({ logLevel: "silent" })
  try {
    const mod = await server.ssrLoadModule(storyboardPath)
    const cues = mod.SUBTITLE_CUES
    const manifest = []

    for (let i = 0; i < cues.length; i += 1) {
      const cue = cues[i]
      const filename = `${cue.id}.mp3`
      const target = resolve(outDir, filename)

      const alreadyExists = !force && existsSync(target) && statSync(target).size > 0
      if (!alreadyExists) {
        console.log(`[${i + 1}/${cues.length}] Synthesizing ${filename} (${voice})...`)
        await synthesizeWithRetry(tts, cue.text, target)
      } else {
        console.log(`[${i + 1}/${cues.length}] Skipping existing ${filename}`)
      }

      manifest.push({
        id: cue.id,
        chapterId: cue.chapterId,
        startSec: cue.startSec,
        endSec: cue.endSec,
        file: filename,
      })
    }

    writeFileSync(
      resolve(outDir, "manifest.json"),
      `${JSON.stringify({ voice, rate, outputFormat: "audio-24khz-48kbitrate-mono-mp3", clips: manifest }, null, 2)}\n`,
    )
    console.log(`Generated ${manifest.length} ${voice} voiceover clips in ${outDir}`)
  } finally {
    await server.close()
  }
}

await main()
