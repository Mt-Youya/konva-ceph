import { Link } from "@tanstack/react-router"

function NotFound() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-8 bg-background text-foreground">
      <div className="flex gap-2.5">
        <span className="border-r border-border pr-2.5"> 404 </span>
        <span> Not Found </span>
      </div>
      <div className="rounded-lg p-2 active:bg-muted">
        <Link
          replace
          to="/"
          className="relative bg-linear-to-r from-primary to-primary bg-size-[0_2px] bg-bottom-right bg-no-repeat pb-1 text-muted-foreground transition-[background-size] duration-300 ease-in-out hover:bg-size-[100%_2px] hover:bg-bottom-left hover:text-foreground"
        >
          Back Home
        </Link>
      </div>
    </div>
  )
}

export default NotFound
