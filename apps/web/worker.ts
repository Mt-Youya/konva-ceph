import { mock_points, mock_table } from "./src/pages/home/data/temp.json"

interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const requestUrl = new URL(request.url)

    if (request.method === "POST" && requestUrl.pathname === "/ceph/measure") {
      const origin = request.headers.get("origin")
      if (origin !== requestUrl.origin) {
        return new Response("Forbidden", { status: 403 })
      }

      const body = {
        code: 0,
        msg: "ok",
        data: {
          "measure-items": mock_table,
          point: mock_points,
          "ruler-scaling": 0.2 + Math.random() * 0.1,
        },
      }
      return Response.json(body, { status: 200 })
    }

    return env.ASSETS.fetch(request)
  },
}
