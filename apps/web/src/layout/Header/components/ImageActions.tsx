import { useState } from "react"

import { brightnessIcon, contrastRatioIcon, mirrorIcon, rotateIcon } from "@/assets/headers"
import { useCanvasViewStore } from "@/stores"
import { cn, Slider } from "@ceph/ui"

import { actionKeys } from "../data/data"
import type { ActionType } from "../data/data"
import { headerActionActiveClassName, headerActionClassName, headerWrapperClassName } from "./styles"

interface ISliderMap {
  [P: string]: boolean
  brightnessActive: boolean
  contrastActive: boolean
}

function ImageActions() {
  const brightness = useCanvasViewStore((s) => s.brightness)
  const rotate = useCanvasViewStore((s) => s.rotate)
  const contrast = useCanvasViewStore((s) => s.contrast)
  const scaleX = useCanvasViewStore((s) => s.scaleX)
  const setBrightness = useCanvasViewStore((s) => s.setBrightness)
  const setContrast = useCanvasViewStore((s) => s.setContrast)
  const setRotate = useCanvasViewStore((s) => s.setRotate)
  const setScaleX = useCanvasViewStore((s) => s.setScaleX)

  const [sliderMap, setSliderMap] = useState<ISliderMap>({
    brightnessActive: false,
    contrastActive: false,
  })

  function handleAction(action: ActionType, value?: number) {
    switch (action) {
      case actionKeys.BRIGHTNESS:
        setBrightness(value ?? 0)
        return
      case actionKeys.CONTRAST:
        setContrast(value ?? 0)
        return
      case actionKeys.ROTATE:
        setRotate(rotate + 90)
        return
      case actionKeys.MIRROR:
        setScaleX(scaleX * -1)
        return
      default:
        return
    }
  }

  function sliderClick(key: keyof typeof sliderMap) {
    const otherKey = key === "contrastActive" ? "brightnessActive" : "contrastActive"
    setSliderMap((prev) => ({ [otherKey]: false, [key]: !prev[key] }) as ISliderMap)
  }

  return (
    <div className={headerWrapperClassName}>
      <div className={headerActionClassName}>
        <img src={mirrorIcon} onClick={() => handleAction("mirror")} alt="mirror" />
        <span> 镜像 </span>
      </div>
      <div className={headerActionClassName} onClick={() => handleAction("rotate")}>
        <img src={rotateIcon} alt="rotate" />
        <span> 旋转 </span>
      </div>
      <div
        className={cn(headerActionClassName, sliderMap.brightnessActive && headerActionActiveClassName)}
        onClick={() => sliderClick("brightnessActive")}
      >
        <img src={brightnessIcon} alt="brightness" />
        <span> 亮度 </span>
        {sliderMap.brightnessActive && (
          <div className="absolute -bottom-1/2 z-50 w-50" onClick={(e) => e.stopPropagation()}>
            <Slider
              min={-1}
              max={1}
              step={0.05}
              value={[brightness]}
              onValueChange={(val) => handleAction("brightness", Array.isArray(val) ? val[0] : val)}
            />
          </div>
        )}
      </div>
      <div
        className={cn(headerActionClassName, sliderMap.contrastActive && headerActionActiveClassName)}
        onClick={() => sliderClick("contrastActive")}
      >
        <img src={contrastRatioIcon} alt="contrast" />
        <span> 对比度 </span>
        {sliderMap.contrastActive && (
          <div className="absolute -bottom-1/2 z-50 w-50" onClick={(e) => e.stopPropagation()}>
            <Slider
              min={-100}
              max={100}
              step={1}
              value={[contrast]}
              onValueChange={(val) => handleAction("contrast", Array.isArray(val) ? val[0] : val)}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default ImageActions
