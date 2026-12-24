import type { BuiltInProtocolSpec } from "./helpers"
import { metric, norm } from "./helpers"

export const MCNAMARA_PROTOCOL: BuiltInProtocolSpec = {
  id: "McNamara",
  label: "McNamara分析法",
  exportLabel: "McNamara分析法",
  items: [
    metric("A-Np&mm", "skeletal.a_np", "A-Np(上颌突度mm)", norm(0.8, 2.1, "上颌后缩", "上颌突度正常", "上颌前突")),
    metric(
      "Pog-Np&mm",
      "skeletal.pog_np",
      "Pog-Np(下颌突度mm)",
      norm(-3.1, 4.9, "下颌后缩", "下颌突度正常", "下颌前突"),
    ),
    metric(
      "Co-A&mm",
      "skeletal.co_a",
      "Co-A(有效上颌长度mm)",
      norm(76, 3.9, "上颌相对下颌后缩，提示上颌发育不足", "上颌长度正常", "上颌相对下颌前突，上颌发育过度"),
    ),
    metric(
      "Co-Gn&mm",
      "skeletal.co_gn",
      "Co-Gn(有效下颌长度mm)",
      norm(103.4, 5.3, "下颌相对上颌后缩，提示下颌发育不足", "下颌长度正常", "下颌相对上颌前突，下颌发育过度"),
    ),
    metric(
      "ANS-Me&mm",
      "skeletal.ans_me",
      "ANS-Me(前下面高mm)",
      norm(61, 3.4, "前下面部高度偏小", "前下面部高度正常", "前下面部高度偏大"),
    ),
    metric(
      "U1-A&mm",
      "dental.u1_a",
      "U1-A(上中切牙突距mm)",
      norm(7, 2.4, "上中切牙后缩", "上中切牙突度正常", "上中切牙前突"),
    ),
    metric(
      "L1-APog&mm",
      "dental.l1_apo.unsigned",
      "L1-APog(下中切牙突距mm)",
      norm(5.3, 2.7, "下中切牙后缩", "下中切牙突度正常", "下中切牙前突"),
    ),
  ],
}
