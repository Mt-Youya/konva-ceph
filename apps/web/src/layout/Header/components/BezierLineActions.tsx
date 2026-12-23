import { lateralActiveIcon, lateralIcon, majorActiveIcon, majorIcon, nameActiveIcon, nameIcon } from "@/assets/headers"
import { useCanvasViewStore } from "@/stores"

import { actionKeys } from "../data/data"
import type { ActionType } from "../data/data"
import { headerActionClassName, headerWrapperClassName } from "./styles"

function BezierLineActions() {
  const named = useCanvasViewStore((s) => s.named)
  const outline = useCanvasViewStore((s) => s.outline)
  const major = useCanvasViewStore((s) => s.major)
  const support = useCanvasViewStore((s) => s.support)
  const lateral = useCanvasViewStore((s) => s.lateral)
  const setNamed = useCanvasViewStore((s) => s.setNamed)
  const setOutline = useCanvasViewStore((s) => s.setOutline)
  const setMajor = useCanvasViewStore((s) => s.setMajor)
  const setSupport = useCanvasViewStore((s) => s.setSupport)
  const setLateral = useCanvasViewStore((s) => s.setLateral)

  type TBezierActionType = Extract<ActionType, "major" | "outline" | "lateral" | "support" | "named">

  function handleAction(action: TBezierActionType) {
    switch (action) {
      case actionKeys.OUTLINE:
        return setOutline(!outline)
      case actionKeys.LATERAL:
        return setLateral(!lateral)
      case actionKeys.NAME:
        return setNamed(!named)
      case actionKeys.SUPPORT:
        return setSupport(!support)
      case actionKeys.MAJOR:
        return setMajor(!major)
      default:
        return
    }
  }

  return (
    <div className={headerWrapperClassName}>
      <div className={headerActionClassName} onClick={() => handleAction("lateral")}>
        <img src={lateral ? lateralActiveIcon : lateralIcon} />
        <span> 侧位片 </span>
      </div>
      <div className={headerActionClassName} onClick={() => handleAction("named")}>
        <img src={named ? nameActiveIcon : nameIcon} />
        <span> 名称 </span>
      </div>
      <div className={headerActionClassName} onClick={() => handleAction("major")}>
        <img src={major ? majorActiveIcon : majorIcon} />
        <span> 主点 </span>
      </div>
      {/* <div className={headerActionClassName} onClick={() => handleAction("support")}>
        <img src={support ? supportActiveIcon : supportIcon}/>
        <span> 辅助点 </span>
      </div>
      <div className={headerActionClassName} onClick={() => handleAction("outline")}>
        <img src={outline ? outlineActiveIcon : outlineIcon}/>
        <span> 轮廓 </span>
      </div> */}
    </div>
  )
}

export default BezierLineActions
