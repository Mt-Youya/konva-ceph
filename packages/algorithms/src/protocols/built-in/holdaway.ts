import type { BuiltInProtocolSpec } from "./helpers"
import { metric, norm } from "./helpers"

export const HOLDAWAY_PROTOCOL: BuiltInProtocolSpec = {
  id: "Holdaway",
  label: "Holdaway分析法",
  exportLabel: "Holdaway分析法",
  items: [
    metric(
      "A-Npog&mm",
      "skeletal.a_n_pog",
      "A-Npog(A点突度mm)",
      norm(2.4, 2.2, "骨侧面后缩", "骨侧面突度正常", "骨侧面前突"),
    ),
    metric(
      "FH-N'Pog'-Holdaway&deg",
      "soft_tissue.fh_n_pog_prime.holdaway",
      "FH-N'Pog'-Holdaway(软组织面角)",
      norm(89.3, 3, "软组织颏部后缩", "软组织颏部突度正常", "软组织颏部前突"),
    ),
    metric(
      "Prn-Sn&mm",
      "soft_tissue.prn_sn",
      "Prn-Sn(鼻突度mm)",
      norm(12.3, 1.4, "鼻突度偏小", "鼻突度正常", "鼻突度偏大"),
    ),
    metric(
      "Ss-Ls&mm",
      "soft_tissue.ss_ls",
      "Ss-Ls(上唇沟深度mm)",
      norm(4.6, 1.2, "上唇沟浅", "上唇沟深度正常", "上唇沟深"),
    ),
    metric(
      "Sn-H&mm",
      "soft_tissue.sn_h",
      "Sn-H(鼻底点至H线距mm)",
      norm(8.5, 1.8, "鼻唇形态不调", "鼻唇形态正常", "鼻唇形态不调"),
    ),
    metric(
      "H-N'Pm'&deg",
      "soft_tissue.h_angle",
      "H-N'Pm'(H角)",
      norm(15.3, 3.3, "上唇相对后缩", "上唇突度正常", "上唇相对前突"),
    ),
    metric(
      "Li-H&mm",
      "soft_tissue.li_h",
      "Li-H(下唇突点至H线距mm)",
      norm(1, 1.7, "下唇后缩", "下唇突度正常", "下唇前突"),
    ),
    metric(
      "Si-H&mm",
      "soft_tissue.si_h",
      "Si-H(颏唇沟深度mm)",
      norm(3.6, 1.6, "颏唇沟浅", "颏唇沟深度正常", "颏唇沟深"),
    ),
    metric(
      "Pm-Pm'&mm",
      "soft_tissue.pog_pog_prime",
      "Pm-Pm'(软组织颏部厚度mm)",
      norm(11.8, 1.8, "软组织颏部偏薄", "软组织颏部厚度正常", "软组织颏部偏厚"),
    ),
    metric(
      "U1-Ls&mm",
      "soft_tissue.u1_ls_holdaway",
      "FA(U1)-Ls(上唇紧张度)",
      norm(11.6, 1.5, "上唇紧张", "上唇紧张度正常", "上唇松弛"),
    ),
  ],
}
