import type { BuiltInProtocolSpec } from "./helpers"
import { metric } from "./helpers"

export const DOCTOR_LEE_PROTOCOL: BuiltInProtocolSpec = {
  id: "DoctorLee",
  label: "李博分析法",
  exportLabel: "李博分析法",
  items: [
    metric("N-FH&mm", "skeletal.n_fh", "N-FH(mm)"),
    metric("ANS-FH&mm", "skeletal.ans_fh", "ANS-FH(mm)"),
    metric("A-FH&mm", "skeletal.a_fh", "A-FH(mm)"),
    metric("B-N&mm", "skeletal.b_n_fh_vertical", "B-N(mm)"),
    metric("SN-FH&deg", "skeletal.sn_fh", "SN-FH（°）"),
    metric("A-N&mm", "skeletal.a_n_fh_vertical", "A-N（mm）"),
    metric("B-FH&mm", "skeletal.b_fh", "B-FH（mm）"),
    metric("Me-FH&mm", "skeletal.me_fh", "Me-FH（mm）"),
  ],
}
