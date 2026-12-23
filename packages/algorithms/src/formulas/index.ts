import type { FormulaFn, FormulaId } from "../types"
import { ANGLE_FORMULAS } from "./angle"
import { DISTANCE_FORMULAS } from "./distance"
import { RATE_FORMULAS } from "./rate"

export { ANGLE_FORMULAS } from "./angle"
export { DISTANCE_FORMULAS } from "./distance"
export { RATE_FORMULAS } from "./rate"

export const FORMULAS: Readonly<Record<FormulaId, FormulaFn>> = {
  ...ANGLE_FORMULAS,
  ...DISTANCE_FORMULAS,
  ...RATE_FORMULAS,
}
