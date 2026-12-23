import { create } from "zustand"

import { computeRulerScaling, evaluateAllMethods, evaluateByLandmark } from "@ceph/algorithms"

import type { AlgorithmEvaluationMap, IAlgorithmWay, IPointItem } from "./types"

export const DEFAULT_ALGORITHM_WAY: IAlgorithmWay = {
  label: "华西分析法",
  key: "WestChina",
}

export interface CephDataState {
  pointList: IPointItem[]
  lineList: number[][]
  rulerScaling: number
  unitLength: number
  algorithmWay: IAlgorithmWay
  calcAlgorithmsMap: AlgorithmEvaluationMap | null
  cachePoints: IPointItem[]
  cacheRulerScaling: number
  cacheAlgorithmsMap: AlgorithmEvaluationMap | null
}

export interface CephDataActions {
  setPointList: (pointList: IPointItem[]) => void
  setLineList: (lineList: number[][]) => void
  setRulerScaling: (rulerScaling: number) => void
  setUnitLength: (unitLength: number) => void
  setAlgorithmWay: (algorithmWay: IAlgorithmWay) => void
  initializeAnalysis: (points: IPointItem[], rulerScaling: number) => void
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
  rulerScaling: 1,
  unitLength: 1,
  algorithmWay: DEFAULT_ALGORITHM_WAY,
  calcAlgorithmsMap: null,
  cachePoints: [],
  cacheRulerScaling: 1,
  cacheAlgorithmsMap: null,
}

export const useCephDataStore = create<CephDataStore>((set, get) => ({
  ...initialCephDataState,
  setPointList: (pointList) => set({ pointList }),
  setLineList: (lineList) => set({ lineList }),
  setRulerScaling: (rulerScaling) => set({ rulerScaling }),
  setUnitLength: (unitLength) => set({ unitLength }),
  setAlgorithmWay: (algorithmWay) => set({ algorithmWay }),

  initializeAnalysis: (points, rawRulerScaling) => {
    const absScaling = Math.abs(rawRulerScaling)
    const floorPoints: IPointItem[] = points.map(({ name, gps }) => ({
      name,
      gps: [Math.floor(gps[0]), Math.floor(gps[1])],
    }))
    const evaluated = evaluateAllMethods(floorPoints, absScaling)
    set({
      pointList: floorPoints,
      rulerScaling: absScaling,
      unitLength: 1,
      algorithmWay: DEFAULT_ALGORITHM_WAY,
      calcAlgorithmsMap: evaluated,
      cachePoints: floorPoints,
      cacheRulerScaling: absScaling,
      cacheAlgorithmsMap: evaluated,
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
    const { pointList, unitLength, rulerScaling, calcAlgorithmsMap } = get()
    const nextRulerScaling =
      name === "ruler1" || name === "ruler2" ? computeRulerScaling(pointList, unitLength) : rulerScaling
    const nextMap = evaluateByLandmark(pointList, name, nextRulerScaling, calcAlgorithmsMap)
    set({
      rulerScaling: nextRulerScaling,
      calcAlgorithmsMap: nextMap,
    })
  },

  setLandmarkByName: (name, x, y) => {
    const { pointList } = get()
    const index = pointList.findIndex((item) => item.name === name)
    if (index === -1) return
    get().updateLandmark(index, x, y)
    get().commitLandmarkDrag(name)
  },

  restoreSnapshot: () => {
    const { cachePoints, cacheRulerScaling, cacheAlgorithmsMap } = get()
    set({
      pointList: cachePoints,
      rulerScaling: cacheRulerScaling,
      unitLength: 1,
      calcAlgorithmsMap: cacheAlgorithmsMap,
      algorithmWay: DEFAULT_ALGORITHM_WAY,
    })
  },

  resetData: () => set(initialCephDataState),
}))
