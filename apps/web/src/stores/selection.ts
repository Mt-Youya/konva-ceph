import { create } from "zustand"

export interface SelectionState {
  selectPointKey: string
}

export interface SelectionActions {
  setSelectPointKey: (selectPointKey: string) => void
}

export type SelectionStore = SelectionState & SelectionActions

export const useSelectionStore = create<SelectionStore>((set) => ({
  selectPointKey: "A",
  setSelectPointKey: (selectPointKey) => set({ selectPointKey }),
}))
