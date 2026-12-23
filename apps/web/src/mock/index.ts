import type { InternalAxiosRequestConfig } from "axios"

import type { IGpsPointItem, ITableData, TTableRes } from "@/apis/getList"
import { mock_points, mock_table } from "@/pages/home/data/temp.json"
import service, { type IAxiosResponse } from "@/utils/request"

interface MockTableRes extends Omit<TTableRes, "ruler-scaling"> {
  "ruler-scaling": string | number
}

function delay(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })
}

export function installDevMockAdapter() {
  const previousAdapter = service.defaults.adapter

  service.defaults.adapter = async function mockAdapter(config: InternalAxiosRequestConfig) {
    if (config.url === "/ceph/measure") {
      await delay(3000)
      const data: IAxiosResponse<MockTableRes> = {
        code: 0,
        msg: "ok",
        data: {
          "measure-items": mock_table as ITableData[],
          point: mock_points as IGpsPointItem[],
          "ruler-scaling": 0.2 + Math.random() * 0.1,
        },
      }
      return {
        data,
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      }
    }

    if (typeof previousAdapter === "function") {
      return previousAdapter(config)
    }

    throw new Error(`No axios adapter configured for ${config.url ?? ""}`)
  }
}
