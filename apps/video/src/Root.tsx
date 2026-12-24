import { Composition, Folder } from "remotion"

import { CHAPTERS, TOTAL_FRAMES, VIDEO_FPS } from "@ceph/explainer"

import { CephExplainerVideo } from "./CephExplainerVideo"

const CHAPTER_COMPOSITION_IDS: Readonly<Record<string, string>> = {
  opening: "Chapter1-Opening",
  calibration: "Chapter2-Calibration",
  planes: "Chapter3-Planes",
  primitives: "Chapter4-Primitives",
  "dag-engine": "Chapter5-DagEngine",
  orientation: "Chapter6-Orientation",
  protocols: "Chapter7-Protocols",
  finale: "Chapter8-Finale",
}

export function RemotionRoot() {
  return (
    <>
      <Composition
        id="CephAlgorithmsExplainer"
        component={CephExplainerVideo}
        durationInFrames={TOTAL_FRAMES}
        fps={VIDEO_FPS}
        width={1920}
        height={1080}
        defaultProps={{ startOffsetSec: 0, showSubtitle: true }}
      />

      <Folder name="Chapters">
        {CHAPTERS.map((chapter) => (
          <Composition
            key={chapter.id}
            id={CHAPTER_COMPOSITION_IDS[chapter.id] ?? `Chapter-${chapter.index}`}
            component={CephExplainerVideo}
            durationInFrames={chapter.durationSec * VIDEO_FPS}
            fps={VIDEO_FPS}
            width={1920}
            height={1080}
            defaultProps={{ startOffsetSec: chapter.startSec, showSubtitle: true }}
          />
        ))}
      </Folder>
    </>
  )
}
