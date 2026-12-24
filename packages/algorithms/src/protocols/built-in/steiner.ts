import type { BuiltInProtocolSpec } from "./helpers"
import { metric, norm } from "./helpers"

export const STEINER_PROTOCOL: BuiltInProtocolSpec = {
  id: "Steiner",
  label: "Steiner分析法",
  exportLabel: "Steiner分析法",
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
      norm(80, 3.9, "下颌骨相对前颅底平面后缩", "下颌骨相对前颅底平面的位置正常", "下颌骨相对前颅底平面前突"),
    ),
    metric("ANB&deg", "skeletal.anb", "ANB", norm(2.7, 2, "骨性III类趋势", "颌骨位置正常", "骨性II类趋势")),
    metric("SND&deg", "skeletal.snd", "SND", norm(77.3, 3.8, "下颌后缩趋势", "下颌突度正常", "下颌前突趋势")),
    metric("Po-NB&mm", "skeletal.po_nb.unsigned", "Po-NB(mm)", norm(1, 1.5, "颏部后缩", "颏部发育正常", "颏部前突")),
    metric(
      "OP-SN&deg",
      "dental.op_sn",
      "OP-SN",
      norm(16.1, 5, "牙合平面倾斜度偏小", "牙合平面斜度正常", "牙合平面倾斜度偏大"),
    ),
    metric(
      "GoGn-SN&deg",
      "skeletal.go_gn_sn",
      "GoGn-SN",
      norm(32.5, 5.2, "下颌平面平", "下颌平面陡度正常", "下颌平面陡"),
    ),
    metric(
      "SE&mm",
      "skeletal.se",
      "SE(mm)",
      norm(20.2, 2.6, "髁突相对颅底位置靠前", "髁突相对颅底的位置关系正常", "髁突相对颅底位置靠后"),
    ),
    metric(
      "SL&mm",
      "skeletal.sl",
      "SL(mm)",
      norm(52.1, 5.4, "颏部相对颅底后缩", "颏部相对颅底的位置关系正常", "颏部相对颅底前突"),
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
      "U1-L1&deg",
      "dental.u1_l1",
      "U1-L1(上下中切牙角)",
      norm(124, 8.2, "上下中切牙的相对突度大", "上下中切牙的相对突度正常", "上下中切牙的相对突度小"),
    ),
  ],
}
