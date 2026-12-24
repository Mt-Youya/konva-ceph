import rawCatalog from "./catalog.json"

export type LandmarkGroup = "skeletal" | "dental" | "soft-tissue" | "calibration"

export type LandmarkId = keyof typeof rawCatalog

export interface LandmarkMeta {
  readonly id: LandmarkId
  /** Short symbol shown on diagrams (e.g. "Pog'", "N'", "A"). */
  readonly symbol: string
  /** Clinical anatomical display name. */
  readonly name: string
  /** Anatomical definition / localization guide. */
  readonly description: string
  readonly group: LandmarkGroup
  /** Reference coordinates on the 600x600 canonical illustration, null for calibration points. */
  readonly illustrationPos: readonly [number, number] | null
}

const VALID_GROUPS: ReadonlySet<string> = new Set<LandmarkGroup>(["skeletal", "dental", "soft-tissue", "calibration"])

function parseLandmarkGroup(id: string, group: string): LandmarkGroup {
  if (!VALID_GROUPS.has(group)) {
    throw new Error(`Invalid landmark group "${group}" for landmark "${id}"`)
  }
  return group as LandmarkGroup
}

function parseIllustrationPos(id: string, pos: readonly number[] | null): readonly [number, number] | null {
  if (pos === null) return null
  if (pos.length !== 2 || !Number.isFinite(pos[0]) || !Number.isFinite(pos[1])) {
    throw new Error(`Invalid illustrationPos for landmark "${id}"`)
  }
  return [pos[0], pos[1]]
}

function buildLandmarkCatalog() {
  const entries = {} as Record<LandmarkId, LandmarkMeta>
  for (const id of Object.keys(rawCatalog) as LandmarkId[]) {
    const raw = rawCatalog[id]
    entries[id] = {
      id,
      symbol: raw.symbol,
      name: raw.name,
      description: raw.description,
      group: parseLandmarkGroup(id, raw.group),
      illustrationPos: parseIllustrationPos(id, raw.illustrationPos),
    }
  }
  return entries
}

export const LANDMARK_IDS: readonly LandmarkId[] = Object.keys(rawCatalog) as LandmarkId[]

const LANDMARK_ID_SET: ReadonlySet<string> = new Set(LANDMARK_IDS)

export function isLandmarkId(value: string): value is LandmarkId {
  return LANDMARK_ID_SET.has(value)
}

export const LANDMARK_CATALOG: Readonly<Record<LandmarkId, LandmarkMeta>> = buildLandmarkCatalog()
