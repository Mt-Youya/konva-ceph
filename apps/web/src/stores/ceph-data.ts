import { create } from "zustand"

import { calibrationFromBaseline, DEFAULT_REFERENCE_MM, defaultCephEngine } from "@ceph/algorithms"
import type { AnalysisSnapshot } from "@ceph/algorithms"

import type { IAlgorithmWay, IPointItem } from "./types"

export const DEFAULT_ALGORITHM_WAY: IAlgorithmWay = {
  label: "华西分析法",
  key: "WestChina",
}

export interface CephDataState {
  pointList: IPointItem[]
  lineList: number[][]
  referenceMm: number
  algorithmWay: IAlgorithmWay
  snapshot: AnalysisSnapshot | null
  cachePoints: IPointItem[]
  cacheSnapshot: AnalysisSnapshot | null
}

export interface CephDataActions {
  setPointList: (pointList: IPointItem[]) => void
  setLineList: (lineList: number[][]) => void
  setReferenceMm: (referenceMm: number) => void
  setAlgorithmWay: (algorithmWay: IAlgorithmWay) => void
  initializeAnalysis: (points: IPointItem[], rawRulerScaling: number) => void
  updateLandmark: (index: number, x: number, y: number) => void
  commitLandmarkDrag: (name: string) => void
  setLandmarkByName: (name: string, x: number, y: number) => void
  restoreSnapshot: () => void
  resetData: () => void
}

export type CephDataStore = CephDataState & CephDataActions

const initialCephDataState: CephDataState = {
  pointList: [],
  lineList: [],
  referenceMm: DEFAULT_REFERENCE_MM,
  algorithmWay: DEFAULT_ALGORITHM_WAY,
  snapshot: null,
  cachePoints: [],
  cacheSnapshot: null,
}

export const useCephDataStore = create<CephDataStore>((set, get) => ({
  ...initialCephDataState,
  setPointList: (pointList) => set({ pointList }),
  setLineList: (lineList) => set({ lineList }),
  setAlgorithmWay: (algorithmWay) => set({ algorithmWay }),

  setReferenceMm: (referenceMm) => {
    const { snapshot } = get()
    if (!snapshot) {
      set({ referenceMm })
      return
    }
    const nextSnapshot = defaultCephEngine.updateCalibration(snapshot, {
      ...snapshot.calibrationSpec,
      referenceMm,
    })
    set({
      referenceMm: nextSnapshot.calibration.referenceMm,
      snapshot: nextSnapshot,
    })
  },

  initializeAnalysis: (points, rawRulerScaling) => {
    const floorPoints: IPointItem[] = points.map(({ name, gps }) => ({
      name,
      gps: [Math.floor(gps[0]), Math.floor(gps[1])],
    }))
    const snapshot = defaultCephEngine.evaluate({
      points: floorPoints,
      calibration: calibrationFromBaseline(Math.abs(rawRulerScaling), DEFAULT_REFERENCE_MM),
    })
    set({
      pointList: floorPoints,
      referenceMm: DEFAULT_REFERENCE_MM,
      algorithmWay: DEFAULT_ALGORITHM_WAY,
      snapshot,
      cachePoints: floorPoints,
      cacheSnapshot: snapshot,
    })
  },

  updateLandmark: (index, x, y) => {
    const { pointList } = get()
    if (index < 0 || index >= pointList.length) return
    const nextPoints = [...pointList]
    nextPoints[index] = {
      name: pointList[index].name,
      gps: [Math.floor(x), Math.floor(y)],
    }
    set({ pointList: nextPoints })
  },

  commitLandmarkDrag: (name) => {
    const { pointList, snapshot } = get()
    if (!snapshot) return
    const target = pointList.find((item) => item.name === name)
    if (!target) return
    const nextSnapshot = defaultCephEngine.updateLandmark(snapshot, name, {
      x: target.gps[0],
      y: target.gps[1],
    })
    set({ snapshot: nextSnapshot })
  },

  setLandmarkByName: (name, x, y) => {
    const { pointList } = get()
    const index = pointList.findIndex((item) => item.name === name)
    if (index === -1) return
    get().updateLandmark(index, x, y)
    get().commitLandmarkDrag(name)
  },

  restoreSnapshot: () => {
    const { cachePoints, cacheSnapshot } = get()
    set({
      pointList: cachePoints,
      snapshot: cacheSnapshot,
      referenceMm: cacheSnapshot?.calibration.referenceMm ?? DEFAULT_REFERENCE_MM,
      algorithmWay: DEFAULT_ALGORITHM_WAY,
    })
  },

  resetData: () => set(initialCephDataState),
}))
