import type { ITableData } from "@/apis/getList"
import type { AllMethodsEvaluation, LandmarkPoint, MethodId } from "@ceph/algorithms"

export type { ITableData }

export interface IPointItem extends LandmarkPoint {
  gps: [number, number]
  name: string
}

export interface IAlgorithmWay {
  label: string
  key: MethodId
}

export type AlgorithmEvaluationMap = AllMethodsEvaluation
