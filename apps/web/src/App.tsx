import { RouterProvider } from "@tanstack/react-router"

import { Toaster, TooltipProvider } from "@ceph/ui"

import { router } from "./router"

import "./App.css"

function App() {
  return (
    <TooltipProvider>
      <RouterProvider router={router} />
      <Toaster />
    </TooltipProvider>
  )
}

export default App
