import Aside from "@/layout/Aside"
import Header from "@/layout/Header"

import Stage from "./components/Stage"

function Home() {
  return (
    <div className="flex h-full w-full">
      <main className="flex-1 overflow-hidden bg-background">
        <Header />
        <Stage />
      </main>
      <Aside />
    </div>
  )
}

export default Home
