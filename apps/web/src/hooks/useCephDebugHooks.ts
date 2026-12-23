import { useEffect } from "react"

import { useCephDataStore } from "@/stores"

declare global {
  interface Window {
    __ceph_getAllPoint?: () => void
    __ceph_setPoint?: (name: string, x: number, y: number) => void
  }
}

const GET_ALL_KEY = "__ceph_getAllPoint"
const SET_POINT_KEY = "__ceph_setPoint"
const isDebugMode = import.meta.env.VITE_MODE === "qa" || import.meta.env.VITE_MODE === "development"

/**
 * Exposes landmark inspection & override helpers on `window` in dev/qa modes only.
 * Unconditionally calls `useEffect` to satisfy React's Rules of Hooks.
 */
export function useCephDebugHooks() {
  useEffect(() => {
    if (!isDebugMode) return

    window[GET_ALL_KEY] = () => {
      const { pointList } = useCephDataStore.getState()
      console.table(
        pointList.map((item) => ({
          name: item.name,
          coordinate: item.gps.join(","),
        })),
      )
    }

    window[SET_POINT_KEY] = (name: string, x: number, y: number) => {
      useCephDataStore.getState().setLandmarkByName(name, x, y)
    }

    return () => {
      delete window[GET_ALL_KEY]
      delete window[SET_POINT_KEY]
    }
  }, [])
}
