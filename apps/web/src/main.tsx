import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import App from "./App"
import reportWebVitals from "./reportWebVitals"

import "./index.css"

async function bootstrap() {
  const mode = import.meta.env.VITE_MODE
  if (import.meta.env.DEV || mode === "development" || mode === "qa") {
    const { installDevMockAdapter } = await import("./mock")
    installDevMockAdapter()
  }

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )

  reportWebVitals(console.table)
}

void bootstrap()
