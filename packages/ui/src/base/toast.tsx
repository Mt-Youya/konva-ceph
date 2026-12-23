import { Toast as ToastPrimitive } from "@base-ui/react/toast"
import { XIcon } from "lucide-react"

import { cn } from "../lib/utils"
import { Button } from "./button"

const toast = ToastPrimitive.createToastManager()

function ToastList() {
  const { toasts } = ToastPrimitive.useToastManager()

  return toasts.map((item) => (
    <ToastPrimitive.Root
      key={item.id}
      toast={item}
      data-slot="toast"
      data-type={item.type}
      className={cn(
        "group relative flex w-full items-start gap-2.5 rounded-md border border-border bg-popover p-3 text-sm text-popover-foreground shadow-lg transition-all outline-none",
        "data-[type=error]:border-destructive/50 data-[type=error]:text-destructive",
        "data-[type=success]:border-primary/50",
        "data-starting-style:translate-y-2 data-starting-style:opacity-0",
        "data-ending-style:translate-y-2 data-ending-style:opacity-0",
      )}
    >
      <ToastPrimitive.Content data-slot="toast-content" className="flex min-w-0 flex-1 flex-col gap-0.5">
        {item.title && (
          <ToastPrimitive.Title
            data-slot="toast-title"
            className="text-sm font-medium leading-tight text-foreground group-data-[type=error]:text-destructive"
          />
        )}
        {item.description && (
          <ToastPrimitive.Description
            data-slot="toast-description"
            className="text-xs leading-relaxed text-muted-foreground"
          />
        )}
      </ToastPrimitive.Content>
      <ToastPrimitive.Close
        data-slot="toast-close"
        render={
          <Button variant="ghost" size="icon-xs" className="shrink-0 text-muted-foreground hover:text-foreground" />
        }
        aria-label="Close"
      >
        <XIcon />
      </ToastPrimitive.Close>
    </ToastPrimitive.Root>
  ))
}

function Toaster({ className, timeout = 4000, limit = 4 }: { className?: string; timeout?: number; limit?: number }) {
  return (
    <ToastPrimitive.Provider toastManager={toast} timeout={timeout} limit={limit}>
      <ToastPrimitive.Portal>
        <ToastPrimitive.Viewport
          data-slot="toaster"
          className={cn(
            "fixed right-4 bottom-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 outline-none",
            className,
          )}
        >
          <ToastList />
        </ToastPrimitive.Viewport>
      </ToastPrimitive.Portal>
    </ToastPrimitive.Provider>
  )
}

export { Toaster, toast }
