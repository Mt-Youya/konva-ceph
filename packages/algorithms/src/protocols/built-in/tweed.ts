import type { BuiltInProtocolSpec } from "./helpers"
import { metric, norm } from "./helpers"

export const TWEED_PROTOCOL: BuiltInProtocolSpec = {
  id: "Tweed",
  label: "Tweed分析法",
  exportLabel: "Tweed分析法",
  items: [
    metric(
      "L1-FH&deg",
      "dental.l1_fh",
      "FMIA(L1-FH)",
      norm(54.9, 6.1, "下中切牙唇倾", "下中切牙倾斜度、突度正常", "下中切牙舌倾"),
    ),
    metric(
      "FMA&deg",
      "skeletal.fh_mp.go1_me",
      "FMA(FH-MP)",
      norm(31.3, 5, "水平生长型，下颌体平", "平均生长型，下颌体陡度正常", "垂直生长型，下颌体陡"),
    ),
    metric(
      "L1-MP&deg",
      "dental.l1_mp.deg",
      "IMPA(L1-MP)",
      norm(93.9, 6.2, "下前牙相对下颌平面唇倾", "下前牙相对下颌平面唇倾斜度正常", "下前牙相对下颌平面舌倾"),
    ),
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
      "Wits&mm",
      "skeletal.wits",
      "AO-BO(Witsmm)",
      norm(-1, 2.8, "下颌相对上颌突，骨性III类趋势", "上下颌骨前部的相互关系正常", "上颌相对下颌突，骨性II类趋势"),
    ),
    metric("OP-FH&deg", "dental.op_fh", "OP角(OP-FH)", norm(10, 2, "牙合平面偏平", "牙合平面正常", "牙合平面偏陡")),
    metric(
      "Z-Angle&deg",
      "soft_tissue.z_angle",
      "Z-Angle",
      norm(75, 5, "下颌后缩，唇部前突", "下颌位置及唇突度协调", "下颌前突，唇部后缩"),
    ),
    metric("AFH&mm", "skeletal.tweed_afh", "AFH(前下面高mm)", norm(64, 0, "前下面高度", "前下面高度", "前下面高度")),
    metric("PFH&mm", "skeletal.tweed_pfh", "PFH(后面高mm)", norm(47, 0, "后面高度", "后面高度", "后面高度")),
    metric(
      "PFH/AFH&rate",
      "skeletal.tweed_pfh_afh_ratio",
      "PFH/AFH(面高指数%)",
      norm(70, 5, "垂直生长型", "平均生长型", "水平生长型"),
    ),
  ],
}
