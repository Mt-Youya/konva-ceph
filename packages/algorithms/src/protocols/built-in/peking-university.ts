import type { BuiltInProtocolSpec } from "./helpers"
import { metric, norm } from "./helpers"

export const PEKING_UNIVERSITY_PROTOCOL: BuiltInProtocolSpec = {
  id: "PerkingUniversity",
  label: "北大分析法",
  exportLabel: "北大分析法",
  items: [
    metric(
      "SNA&deg",
      "skeletal.sna",
      "SNA",
      norm(82.8, 4, "上颌骨相对前颅底平面后缩", "上颌骨相对前颅底平面的位置正常", "上颌骨相对前颅底平面前突"),
    ),
    metric(
      "SNB&deg",
      "skeletal.snb",
      "SNB",
      norm(80.1, 3.9, "下颌骨相对前颅底平面后缩", "下颌骨相对前颅底平面的位置正常", "下颌骨相对前颅底平面前突"),
    ),
    metric("ANB&deg", "skeletal.anb", "ANB", norm(2.7, 2, "骨性III类趋势", "颌骨位置正常", "骨性II类趋势")),
    metric(
      "FH-NPo&deg",
      "skeletal.fh_n_pog",
      "FH-NPo(面角)",
      norm(
        85.4,
        3.7,
        "下颌向前生长不足，颏部后缩，面高较大",
        "下颌骨矢状向关系正常",
        "下颌向前生长过度，颏部突，面高偏小",
      ),
    ),
    metric(
      "NA-APo&deg",
      "skeletal.na_apo.signed",
      "NA-APo(颌凸角)",
      norm(6, 4.4, "上颌相对面部后缩", "上颌相对面部正常", "上颌相对面部前突"),
    ),
    metric("MP-SN&deg", "skeletal.mp_sn", "MP-SN", norm(32.5, 5.2, "下颌体平", "下颌体陡度正常", "下颌体陡")),
    metric(
      "FH-MP&deg",
      "skeletal.fh_mp.go1_me",
      "FH-MP(下颌平面角)",
      norm(31.1, 5.6, "水平生长型，下颌体平", "平均生长型，下颌体陡度正常", "垂直生长型，下颌体陡"),
    ),
    metric("SGn-FH&deg", "skeletal.sgn_fh", "SGn-FH(Y轴角)", norm(66.3, 7.1, "颏部前突", "颏部发育正常", "颏部后缩")),
    metric("Po-NB&mm", "skeletal.po_nb.signed", "Po-NB(mm)", norm(1, 1.5, "颏部后缩", "颏部发育正常", "颏部前突")),
    metric(
      "U1-L1&deg",
      "dental.u1_l1",
      "U1-L1(上下中切牙角)",
      norm(125.4, 7.9, "上下中切牙的相对突度大", "上下中切牙的相对突度正常", "上下中切牙的相对突度小"),
    ),
    metric(
      "U1-SN&deg",
      "dental.u1_sn",
      "U1-SN",
      norm(105.7, 6.3, "上中切牙相对前颅底平面舌倾", "上中切牙的相对颅底平面倾斜度正常", "上中切牙相对前颅底平面唇倾"),
    ),
    metric(
      "U1-NA&mm",
      "dental.u1_na.mm",
      "U1-NA(mm)",
      norm(5.1, 2.4, "上中切牙突度小", "上中切牙突度正常", "上中切牙突度大"),
    ),
    metric(
      "U1-NA&deg",
      "dental.u1_na.deg",
      "U1-NA",
      norm(22.8, 5.7, "上中切牙舌倾", "上中切牙倾斜度正常", "上中切牙唇倾"),
    ),
    metric(
      "L1-NB&mm",
      "dental.l1_nb.mm",
      "L1-NB(mm)",
      norm(6.7, 2.1, "下中切牙突度小", "下中切牙突度正常", "下中切牙突度大"),
    ),
    metric(
      "L1-NB&deg",
      "dental.l1_nb.deg",
      "L1-NB",
      norm(30.3, 5.8, "下中切牙舌倾", "下中切牙突度正常", "下中切牙唇倾"),
    ),
    metric(
      "L1-MP&deg",
      "dental.l1_mp.deg",
      "IMPA(L1-MP)(°)",
      norm(92.6, 7, "下前牙相对下颌平面唇倾", "下前牙相对下颌平面唇倾斜度正常", "下前牙相对下颌平面舌倾"),
    ),
  ],
}
