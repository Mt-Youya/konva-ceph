import { create } from "zustand"

export interface CanvasViewState {
  contrast: number
  brightness: number
  scaleX: number
  rotate: number
  named: boolean
  major: boolean
  support: boolean
  outline: boolean
  lateral: boolean
  distance: boolean
  angle: boolean
  imgUrl: string
  isReset: boolean
  loadCount: number
}

export interface CanvasViewActions {
  setContrast: (contrast: number) => void
  setBrightness: (brightness: number) => void
  setScaleX: (scaleX: number) => void
  setRotate: (rotate: number) => void
  setNamed: (named: boolean) => void
  setMajor: (major: boolean) => void
  setSupport: (support: boolean) => void
  setOutline: (outline: boolean) => void
  setLateral: (lateral: boolean) => void
  setDistance: (distance: boolean) => void
  setAngle: (angle: boolean) => void
  setImgUrl: (imgUrl: string) => void
  setReset: (isReset: boolean) => void
  setLoadCount: (loadCount?: number) => void
  resetView: () => void
}

export type CanvasViewStore = CanvasViewState & CanvasViewActions

const defaultViewState = {
  contrast: 0,
  brightness: 0,
  scaleX: 1,
  rotate: 0,
  named: true,
  major: true,
  support: true,
  outline: true,
  lateral: true,
  distance: false,
  angle: false,
}

const initialCanvasViewState: CanvasViewState = {
  ...defaultViewState,
  imgUrl: "",
  isReset: false,
  loadCount: 0,
}

export const useCanvasViewStore = create<CanvasViewStore>((set) => ({
  ...initialCanvasViewState,
  setContrast: (contrast) => set({ contrast }),
  setBrightness: (brightness) => set({ brightness }),
  setScaleX: (scaleX) => set({ scaleX }),
  setRotate: (rotate) => set({ rotate }),
  setNamed: (named) => set({ named }),
  setMajor: (major) => set({ major }),
  setSupport: (support) => set({ support }),
  setOutline: (outline) => set({ outline }),
  setLateral: (lateral) => set({ lateral }),
  setDistance: (distance) => set({ distance }),
  setAngle: (angle) => set({ angle }),
  setImgUrl: (imgUrl) => set({ imgUrl }),
  setReset: (isReset) => set({ isReset }),
  setLoadCount: (loadCount) => set((state) => ({ loadCount: loadCount ?? state.loadCount + 1 })),
  resetView: () => set(defaultViewState),
}))
