# @ceph/video — Remotion 11:30 算法原理讲解视频工程

基于 **Remotion 4** 构建的编程式视频工作区，直接复用 `@ceph/explainer` 与 `@ceph/algorithms` 实时几何引擎，在 `1920×1080 @ 30fps` 下渲染完整 **11 分 30 秒（20,700 帧）** 的高清讲解视频。

## 包含的 Composition

| Composition ID | 时长 | 帧数（30fps） | 内容 |
| --- | --- | ---: | --- |
| `CephAlgorithmsExplainer` | `11:30` | `20,700` | 完整 8 章节连续科普片 |
| `Chapter1-Opening` | `01:15` | `2,250` | 第 1 章：为什么医生需要“几何尺子” |
| `Chapter2-Calibration` | `01:20` | `2,400` | 第 2 章：一把尺定乾坤（像素→毫米） |
| `Chapter3-Planes` | `01:30` | `2,700` | 第 3 章：骨架变蓝图（构造点与平面） |
| `Chapter4-Primitives` | `01:50` | `3,300` | 第 4 章：8 把几何尺统一 25 个公式 |
| `Chapter5-DagEngine` | `01:30` | `2,700` | 第 5 章：125 节点编译型 DAG 与增量多米诺 |
| `Chapter6-Orientation` | `01:25` | `2,550` | 第 6 章：面朝左 X 光片镜像归一 |
| `Chapter7-Protocols` | `01:25` | `2,550` | 第 7 章：13 临床流派同台 + 可插拔常模 |
| `Chapter8-Finale` | `01:15` | `2,250` | 第 8 章：深模块 4 行代码与骨架演变收官 |

## 常用命令

```bash
# 打开 Remotion Studio 交互式时间轴预览
pnpm --filter @ceph/video studio

# 导出完整 11:30 1080p MP4 视频至 apps/video/out/ceph-algorithms-explainer.mp4
pnpm --filter @ceph/video render

# 仅导出单个章节（示例：第 1 章）
pnpm --filter @ceph/video exec remotion render src/index.ts Chapter1-Opening out/ch1-opening.mp4

# 渲染单帧高清静图预览
pnpm --filter @ceph/video render:still

# （可选，macOS）调用系统 Tingting 中文语音按 67 条台词切分生成配音素材
pnpm --filter @ceph/video voiceover
```
