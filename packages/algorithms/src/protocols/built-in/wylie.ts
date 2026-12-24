import type { BuiltInProtocolSpec } from "./helpers"
import { metric, norm } from "./helpers"

export const WYLIE_PROTOCOL: BuiltInProtocolSpec = {
  id: "Wylie",
  label: "Wylie分析法",
  exportLabel: "Wylie分析法",
  items: [
    metric(
      "Co-S&mm",
      "skeletal.co_s.euclidean",
      "Co-S(mm)",
      norm(17.4, 2.1, "下颌后部位置靠前", "下颌后部位置正常", "下颌后部位置靠后"),
    ),
    metric(
      "S-Ptm&mm",
      "skeletal.s_ptm",
      "S-Ptm(mm)",
      norm(17.1, 2.3, "上颌后部位置靠后", "上颌后部位置正常", "上颌后部位置靠前"),
    ),
    metric(
      "ANS-Ptm&mm",
      "skeletal.ans_ptm",
      "ANS-Ptm(上颌长度)(mm)",
      norm(49.9, 2.1, "上颌偏短", "上颌长度正常", "上颌偏长"),
    ),
    metric(
      "Ptm-U6&mm",
      "dental.ptm_u6",
      "Ptm-U6(mm)",
      norm(14.6, 3, "上颌第一磨牙位置靠后", "上颌第一磨牙位置正常", "上颌第一磨牙位置靠前"),
    ),
    metric(
      "Co-Pog&mm",
      "skeletal.co_pog",
      "Co-Po(下颌长度)(mm)",
      norm(106.7, 2.9, "下颌偏短", "下颌长度正常", "下颌偏长"),
    ),
    metric(
      "N-Me&mm",
      "skeletal.n_me",
      "N-Me(全面高)(mm)",
      norm(119.7, 4.6, "全面高度偏小", "全面高度正常", "全面高度偏长"),
    ),
    metric(
      "N-ANS&mm",
      "skeletal.n_ans",
      "N-ANS(上面高mm)",
      norm(53.8, 2.8, "上面高度偏小", "上面高度正常", "上面高度偏长"),
    ),
    metric(
      "ANS-Me&mm",
      "skeletal.ans_me",
      "ANS-Me(下面高)(mm)",
      norm(65.8, 4.1, "下面部高度偏小", "下面部高度正常", "下面部高度偏大"),
    ),
    metric(
      "N-ANS/N-Me&rate",
      "skeletal.n_ans_n_me_ratio",
      "N-ANS/N-Me(%)",
      norm(45, 2.1, "上面高偏短", "上面高与全面高比值协调", "上面高偏长"),
    ),
    metric(
      "ANS-Me/N-Me&rate",
      "skeletal.ans_me_n_me_ratio",
      "ANS-Me/N-Me(下前面高比%)",
      norm(55, 2.5, "下面高偏短", "下面高与全面高比值协调", "下面高偏长"),
    ),
  ],
}
