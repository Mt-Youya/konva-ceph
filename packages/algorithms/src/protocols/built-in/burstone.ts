import type { BuiltInProtocolSpec } from "./helpers"
import { metric, norm } from "./helpers"

export const BURSTONE_PROTOCOL: BuiltInProtocolSpec = {
  id: "Burstone",
  label: "Burstone分析法",
  exportLabel: "Burstone分析法",
  items: [
    metric(
      "G-Sn-Pg'&deg",
      "soft_tissue.g_sn_pog_prime",
      "G-Sn-Pg'(面突角)",
      norm(8.4, 8.8, "侧貌偏凹,III类骨面型趋势", "侧貌正常", "侧貌偏凸,II类骨面型趋势"),
    ),
    metric(
      "G-Sn&mm",
      "soft_tissue.g_sn_hp",
      "G-Sn(HP)(上颌突距mm)",
      norm(5.3, 4.6, "上颌后缩", "上颌突度正常", "上颌前突"),
    ),
    metric(
      "G-Pg'&mm",
      "soft_tissue.g_pog_prime_hp",
      "G-Pg'(HP)(下颌突距mm)",
      norm(6.8, 5.2, "下颌后缩", "下颌突度正常", "下颌前突"),
    ),
    metric(
      "Sn-Gn'-C&deg",
      "soft_tissue.sn_gn_prime_c",
      "Sn-Gn'-C(下颜面咽喉角)",
      norm(98.5, 9, "颏部前突", "软组织颏部突度正常", "颏部后缩"),
    ),
    metric(
      "G-Sn/Sn-Me'&rate",
      "soft_tissue.g_sn_sn_me_prime_ratio",
      "G-Sn/Sn-Me'(HP)(上下面高比%)",
      norm(104.1, 10.9, "上下面高比偏小", "上下面高比值正常", "上下面高比偏大"),
    ),
    metric(
      "Sn-Gn'/C-Gn'&rate",
      "soft_tissue.sn_gn_prime_c_gn_prime_ratio",
      "Sn-Gn'/C-Gn'(面下部高度深度比%)",
      norm(136.6, 31.5, "颏部前突", "颏部突度正常", "颏部后缩"),
    ),
    metric(
      "Cm-Sn-Ls&deg",
      "soft_tissue.cm_sn_ls",
      "Cm-Sn-Ls(鼻唇角)",
      norm(85.7, 19.2, "鼻唇角偏小", "上唇位置正常", "鼻唇角偏大"),
    ),
    metric(
      "Ls-SnPg'&mm",
      "soft_tissue.ls_sn_pog_prime",
      "Ls-SnPg'(上唇突距mm)",
      norm(5.5, 1.9, "上唇后缩", "上唇位置正常", "上唇前突"),
    ),
    metric(
      "Li-SnPg'&mm",
      "soft_tissue.li_sn_pog_prime",
      "Li-SnPg'(下唇突距mm)",
      norm(4.5, 1.4, "下唇后缩", "下唇位置正常", "下唇前突"),
    ),
    metric(
      "Si-LiPg'&mm",
      "soft_tissue.si_li_pog_prime",
      "Si-LiPg'(颏唇沟深度mm)",
      norm(5.9, 1.4, "颏唇沟浅", "颏唇沟深度正常", "颏唇沟深"),
    ),
    metric(
      "Sn-Stms/Stmi-Me'&rate",
      "soft_tissue.sn_stms_stmi_me_prime_ratio",
      "Sn-Stms/Stmi-Me'(垂直唇颏比%)",
      norm(42.9, 4, "垂直唇颏比偏小", "垂直唇颏比正常", "垂直唇颏比偏大"),
    ),
    metric(
      "Stms-Stmi&mm",
      "soft_tissue.stms_stmi",
      "Stms-Stmi(HP)(唇间隙mm)",
      norm(0, 0.1, "唇间隙偏小", "唇间隙正常", "唇间隙偏大"),
    ),
    metric(
      "Stms-U1&mm",
      "soft_tissue.stms_u1",
      "Stms-U1(上切牙暴露程度mm)",
      norm(2.9, 1.4, "上切牙暴露量小", "上切牙暴露量正常", "上切牙暴露量多"),
    ),
  ],
}
