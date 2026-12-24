import { BURSTONE_PROTOCOL } from "./burstone"
import { DOCTOR_LEE_PROTOCOL } from "./doctor-lee"
import { DOWNS_PROTOCOL } from "./downs"
import type { BuiltInProtocolSpec } from "./helpers"
import { HOLDAWAY_PROTOCOL } from "./holdaway"
import { JARABAK_PROTOCOL } from "./jarabak"
import { MCNAMARA_PROTOCOL } from "./mcnamara"
import { PEKING_UNIVERSITY_PROTOCOL } from "./peking-university"
import { RICKETTS_PROTOCOL } from "./ricketts"
import { SH9_HOSPITAL_PROTOCOL } from "./sh9-hospital"
import { STEINER_PROTOCOL } from "./steiner"
import { TWEED_PROTOCOL } from "./tweed"
import { WEST_CHINA_PROTOCOL } from "./west-china"
import { WYLIE_PROTOCOL } from "./wylie"

/**
 * All 13 built-in clinical cephalometric protocols in canonical display order.
 */
export const BUILT_IN_PROTOCOLS: readonly BuiltInProtocolSpec[] = [
  WEST_CHINA_PROTOCOL,
  PEKING_UNIVERSITY_PROTOCOL,
  DOWNS_PROTOCOL,
  MCNAMARA_PROTOCOL,
  STEINER_PROTOCOL,
  RICKETTS_PROTOCOL,
  WYLIE_PROTOCOL,
  HOLDAWAY_PROTOCOL,
  BURSTONE_PROTOCOL,
  JARABAK_PROTOCOL,
  TWEED_PROTOCOL,
  SH9_HOSPITAL_PROTOCOL,
  DOCTOR_LEE_PROTOCOL,
]

export type { BuiltInProtocolSpec }
export {
  BURSTONE_PROTOCOL,
  DOCTOR_LEE_PROTOCOL,
  DOWNS_PROTOCOL,
  HOLDAWAY_PROTOCOL,
  JARABAK_PROTOCOL,
  MCNAMARA_PROTOCOL,
  PEKING_UNIVERSITY_PROTOCOL,
  RICKETTS_PROTOCOL,
  SH9_HOSPITAL_PROTOCOL,
  STEINER_PROTOCOL,
  TWEED_PROTOCOL,
  WEST_CHINA_PROTOCOL,
  WYLIE_PROTOCOL,
}
