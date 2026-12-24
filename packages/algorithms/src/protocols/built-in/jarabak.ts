import type { BuiltInProtocolSpec } from "./helpers"
import { metric, norm } from "./helpers"

export const JARABAK_PROTOCOL: BuiltInProtocolSpec = {
  id: "Jarabak",
  label: "Jarabak分析法",
  exportLabel: "Jarabak分析法",
  items: [
    metric(
      "N-S-Ar&deg",
      "skeletal.n_s_ar",
      "N-S-Ar(鞍角)",
      norm(126.2, 4.7, "髁突位置靠近中", "髁突位置正常", "髁突位置靠远中"),
    ),
    metric(
      "S-Ar-Go'&deg",
      "skeletal.s_ar_go2",
      "S-Ar-Go'(关节角)",
      norm(145.7, 5.6, "下颌水平向生长趋势", "下颌位置正常", "下颌垂直向生长趋势"),
    ),
    metric(
      "Ar-Go'-Me&deg",
      "skeletal.ar_go2_me",
      "Ar-Go'-Me(下颌角)",
      norm(123.6, 5.1, "下颌角偏小，下颌逆时针旋转趋势", "下颌角正常", "下颌角偏大，下颌顺时针旋转趋势"),
    ),
    metric(
      "Ar-Go'-N&deg",
      "skeletal.ar_go2_n",
      "Ar-Go'-N(下颌角上份)",
      norm(48, 3.3, "颏部后缩趋势", "下颌升支倾斜度正常", "颏部前突趋势"),
    ),
    metric(
      "N-Go'-Me&deg",
      "skeletal.n_go1_me",
      "N-Go'-Me(下颌角下份)",
      norm(75.7, 4.2, "下颌逆时针旋转趋势", "下颌体倾斜度正常", "下颌顺时针旋转趋势"),
    ),
    metric(
      "S-Ar-Go&deg",
      "skeletal.jarabak_sum",
      "蝶鞍角+关节角+下颌角(S+Ar+Go)",
      norm(
        395.4,
        5.7,
        "逆时针生长型:后面高及面深度较前面高生长明显，下颌向前上旋转",
        "平均生长型：前后面部生长协调，下颌沿生长轴向前下生长",
        "顺时针生长型：前面部生长较后面部明显，下颌向下前及下后方旋转",
      ),
    ),
    metric("Ar-S&mm", "skeletal.ar_s", "Ar-S(后颅底长mm)", norm(33.2, 4.2, "后颅底偏短", "后颅底正常", "后颅底偏长")),
    metric(
      "Ar-Go'&mm",
      "skeletal.ar_go2",
      "Ar-Go'(下颌升支高mm)",
      norm(45.5, 5.6, "下颌支偏短", "下颌支正常", "下颌支偏长"),
    ),
    metric(
      "Go'-Me&mm",
      "skeletal.go1_me",
      "Go'-Me(下颌长mm)",
      norm(68.4, 6.3, "下颌体偏短", "下颌体正常", "下颌体偏长"),
    ),
    metric("N-Me&mm", "skeletal.n_me", "N-Me(mm)", norm(115.6, 10, "前面高偏短", "前面高正常", "前面高偏长")),
    metric(
      "S-Go'&mm",
      "skeletal.s_go.euclidean",
      "S-Go'(后面高mm)",
      norm(75.2, 8.2, "后面高偏小", "后面高正常", "后面高偏大"),
    ),
    metric(
      "S-Ar/Ar-Go'&rate",
      "skeletal.s_ar_ar_go2_ratio",
      "S-Ar/Ar-Go'(后颅底长/下颌升支高)",
      norm(73.4, 8.9, "后面高过高，下颌前突", "垂直骨面型较好", "后面高不足，下颌后缩"),
    ),
    metric(
      "S-N/Go'-Me&rate",
      "skeletal.s_n_go1_me_ratio",
      "S-N/Go'-Me(前颅底长/下颌长)",
      norm(94.4, 5.7, "下颌体偏长或前颅底偏短", "下颌体与前颅底生长协调", "下颌体偏短或前颅底偏长"),
    ),
    metric(
      "S-Go'/N-Me&rate",
      "skeletal.s_go_n_me_ratio.euclidean",
      "S-Go'/N-Me(FHI面高指数：后前面高比%)",
      norm(
        65.2,
        4.9,
        "顺时针生长型：前面部生长较后面部明显，下颌向下前及下后方旋转",
        "平均生长型：前后面部生长协调，下颌沿生长轴向前下生长",
        "逆时针生长型:后面高及面深度较前面高生长明显，下颌向前上旋转",
      ),
    ),
  ],
}
