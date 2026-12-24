import type { BuiltInProtocolSpec } from "./helpers"
import { metric, norm } from "./helpers"

export const RICKETTS_PROTOCOL: BuiltInProtocolSpec = {
  id: "Ricketts",
  label: "Ricketts分析法",
  exportLabel: "Ricketts分析法",
  items: [
    metric(
      "NBa-PtGn&deg",
      "skeletal.nba_ptgn",
      "NBa-PtGn(面轴角)",
      norm(93.2, 3.4, "下颌发育不足，颏部后缩，面高偏大", "下颌生长正常", "下颌发育过度，颏部前突，面高偏小"),
    ),
    metric(
      "FH-NPo&deg",
      "skeletal.fh_n_pog",
      "FH-NPo(面角)",
      norm(88.2, 3.2, "颏部后缩", "颏部前后突度正常", "颏部前突"),
    ),
    metric(
      "FH-MP&deg",
      "skeletal.fh_mp.go1_me",
      "FH-MP(下颌平面角)",
      norm(27.6, 5.7, "水平生长型，下颌体平", "平均生长型，下颌体陡度正常", "垂直生长型，下颌体陡"),
    ),
    metric(
      "MP-NPog&deg",
      "skeletal.mp_n_pog",
      "MP-NPog(颏角)",
      norm(66.3, 5, "凹面型，颏部前突", "直面型", "突面型，颏部后缩"),
    ),
    metric(
      "A-NPog&mm",
      "skeletal.a_n_pog",
      "A-NPog(A点突度mm)",
      norm(3.7, 2.6, "上颌后缩", "上颌突度正常", "上颌前突"),
    ),
    metric(
      "U1-Apo&mm",
      "dental.u1_apo",
      "U1-APog(上中切牙突距mm)",
      norm(7.6, 2, "上中切牙突度过小", "上中切牙突度正常", "上中切牙突度过大"),
    ),
    metric(
      "L1-APog&mm",
      "dental.l1_apo.unsigned",
      "L1-APog(下中切牙突距mm)",
      norm(4.6, 1.9, "下中切牙舌倾", "下中切牙直立", "下中切牙唇倾"),
    ),
    metric(
      "L1-APog&deg",
      "dental.l1_apo.deg",
      "L1-APog(下中切牙倾斜度)",
      norm(24.4, 4.1, "下中切牙舌倾", "下中切牙直立", "下中切牙唇倾"),
    ),
    metric("LL-EP&mm", "soft_tissue.ll_ep", "LL-EP(下唇位置mm)", norm(0.3, 2.1, "下唇缩", "下唇位置正常", "下唇突")),
  ],
}
