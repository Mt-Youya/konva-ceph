import { ChevronDown } from "lucide-react"

import { useCephDataStore } from "@/stores"
import { defaultCephEngine } from "@ceph/algorithms"
import type { MethodId } from "@ceph/algorithms"
import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ceph/ui"

import AiPicture from "./components/AiPicture"
import AsideTable from "./components/AsideTable"

function Aside() {
  const algorithmWay = useCephDataStore((s) => s.algorithmWay)
  const setAlgorithmWay = useCephDataStore((s) => s.setAlgorithmWay)
  const methods = defaultCephEngine.listMethods()

  function handleSelect(key: MethodId) {
    const target = methods.find((item) => item.id === key)
    if (target) setAlgorithmWay({ label: target.label, key: target.id })
  }

  return (
    <aside className="h-full min-w-125 overflow-y-auto rounded-l-xl bg-(--color-aside-bgColor) p-6 text-foreground shadow-[0_0_5px_#363636]">
      <h2 className="flex items-end justify-between text-xl leading-5">
        分析数据
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1 text-sm leading-none font-normal text-primary outline-none"
              />
            }
          >
            {algorithmWay.label}
            <ChevronDown className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              {methods.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  className={cn(item.id === algorithmWay.key && "bg-accent text-accent-foreground")}
                  onClick={() => handleSelect(item.id)}
                >
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </h2>
      <AsideTable />
      <AiPicture />
    </aside>
  )
}

export default Aside
