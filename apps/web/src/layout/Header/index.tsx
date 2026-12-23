import BezierLineActions from "./components/BezierLineActions"
import ImageActions from "./components/ImageActions"
import InteractiveActions from "./components/InteractiveActions"

function Header() {
  return (
    <header className="flex h-27.5 gap-15 px-[6%] pt-5 text-foreground select-none max-[1980px]:gap-5 max-[1980px]:px-[3%] max-[1980px]:py-3.75 max-[1700px]:gap-2.5 max-[1700px]:px-[2%] max-[1440px]:gap-1.25 max-[1440px]:px-[1%] max-[1080px]:gap-0 max-[1080px]:px-[0.5%]">
      <ImageActions />
      <BezierLineActions />
      <InteractiveActions />
    </header>
  )
}

export default Header
