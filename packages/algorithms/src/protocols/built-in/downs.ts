import type { BuiltInProtocolSpec } from "./helpers"
import { metric, norm } from "./helpers"

export const DOWNS_PROTOCOL: BuiltInProtocolSpec = {
  id: "Downs",
  label: "Downs分析法",
  exportLabel: "Downs分析法",
  items: [
    metric(
      "FH-NPo&deg",
      "skeletal.fh_n_pog",
      "FH-NPo(面角)",
      norm(
        85.5,
        3,
        "下颌向前生长不足，颏部后缩，面高较大",
        "下颌骨矢状向关系正常",
        "下颌向前生长过度，颏部突，面高偏小",
      ),
    ),
    metric(
      "NA-APo&deg",
      "skeletal.na_apo.signed",
      "NA-APo(颌凸角)",
      norm(6.5, 4.5, "上颌相对面部后缩", "上颌相对面部正常", "上颌相对面部前突"),
    ),
    metric(
      "AB-NPo&deg",
      "skeletal.ab_n_pog",
      "AB-NPo(上下齿槽座角)",
      norm(-5.4, 2.3, "骨性II类趋势", "颌骨位置正常", "骨性III类趋势"),
    ),
    metric(
      "FH-MP&deg",
      "skeletal.fh_mp.go1_me",
      "FH-MP(下颌平面角)",
      norm(27.9, 4.4, "水平生长型，下颌体平", "平均生长型，下颌体陡度正常", "垂直生长型，下颌体陡"),
    ),
    metric("SGn-FH&deg", "skeletal.sgn_fh", "SGn-FH(Y轴角)", norm(63.5, 3.2, "颏部前突", "颏部发育正常", "颏部后缩")),
    metric(
      "OP-FH&deg",
      "dental.op_fh",
      "OP-FH(牙合平面角)",
      norm(14, 3.8, "牙合平面偏平", "牙合平面正常", "牙合平面偏陡"),
    ),
    metric(
      "U1-L1&deg",
      "dental.u1_l1",
      "U1-L1(上下中切牙角)",
      norm(126.9, 8.5, "上下中切牙的相对突度大", "上下中切牙的相对突度正常", "上下中切牙的相对突度小"),
    ),
    metric(
      "L1-OP&deg",
      "dental.l1_op",
      "L1-OP(下中切牙-牙合平面角)",
      norm(109, 5.6, "下中切牙相对牙合平面舌倾", "下中切牙相对牙合平面正常", "下中切牙相对牙合平面唇倾"),
    ),
    metric(
      "U1-Apo&mm",
      "dental.u1_apo",
      "U1-Apo(mm)",
      norm(6.7, 2, "上中切牙突度过小", "上中切牙突度正常", "上中切牙突度过大"),
    ),
    metric(
      "L1-MP&deg",
      "dental.l1_mp.deg",
      "L1-MP(下中切牙-下颌平面角)",
      norm(95, 6.5, "下前牙相对下颌平面唇倾", "下前牙相对下颌平面唇倾斜度正常", "下前牙相对下颌平面舌倾"),
    ),
  ],
}
