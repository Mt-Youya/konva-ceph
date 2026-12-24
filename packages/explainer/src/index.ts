export { ExplainerStage } from "./ExplainerStage"
export type { ExplainerStageProps } from "./ExplainerStage"

export { Chapter1Opening } from "./scenes/Chapter1Opening"
export type { ChapterSceneProps } from "./scenes/Chapter1Opening"
export { Chapter2Calibration } from "./scenes/Chapter2Calibration"
export { Chapter3Planes } from "./scenes/Chapter3Planes"
export { Chapter4Primitives } from "./scenes/Chapter4Primitives"
export { Chapter5DagEngine } from "./scenes/Chapter5DagEngine"
export type { Chapter5DagEngineProps } from "./scenes/Chapter5DagEngine"
export { Chapter6Orientation } from "./scenes/Chapter6Orientation"
export type { Chapter6OrientationProps } from "./scenes/Chapter6Orientation"
export { Chapter7Protocols } from "./scenes/Chapter7Protocols"
export type { Chapter7ProtocolsProps } from "./scenes/Chapter7Protocols"
export { Chapter8Finale } from "./scenes/Chapter8Finale"
export type { Chapter8FinaleProps } from "./scenes/Chapter8Finale"

export { describeAngleArc, mapDisplayPoint, SkullStage } from "./scenes/SkullStage"
export type { SkullStageProps } from "./scenes/SkullStage"

export {
  BASE_SNAPSHOT,
  clamp,
  countLandmarksByGroup,
  DEFAULT_BASELINE_MM_PER_PX,
  demoCephEngine,
  easeInOutCubic,
  easeOutCubic,
  evaluateSandbox,
  getLandmarkCoord,
  getRowByKey,
  INITIAL_SANDBOX_STATE,
  LANDMARK_GROUP_COLORS,
  lerp,
  PIXEL_SNAPSHOT,
  SAMPLE_POINTS,
  segProgress,
  SKULL_CONTOURS,
  TOTAL_CANONICAL_METRICS,
} from "./simulation"
export type { SandboxState } from "./simulation"

export {
  CHAPTERS,
  formatTimecode,
  getChapterAtTime,
  getCueAtTime,
  SUBTITLE_CUES,
  TOTAL_DURATION_SEC,
  TOTAL_FRAMES,
  VIDEO_FPS,
} from "./storyboard"
export type { ChapterId, ChapterMeta, SubtitleCue } from "./storyboard"
