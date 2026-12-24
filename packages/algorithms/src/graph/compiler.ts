import { collectExprLandmarks, collectExprMetricDeps } from "../geometry/primitives"
import type { LandmarkId } from "../landmarks/catalog"
import type { MeasurementExpr } from "../types"

export class GraphCompilationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "GraphCompilationError"
  }
}

export interface CompiledMeasurementGraph {
  readonly catalog: Readonly<Record<string, MeasurementExpr>>
  readonly topologicalOrder: readonly string[]
  readonly directLandmarksByMetric: ReadonlyMap<string, readonly LandmarkId[]>
  readonly transitiveLandmarksByMetric: ReadonlyMap<string, readonly LandmarkId[]>
  readonly landmarkDependents: ReadonlyMap<LandmarkId, readonly string[]>
  readonly metricDependents: ReadonlyMap<string, readonly string[]>
}

function insertSorted(list: string[], value: string): void {
  let low = 0
  let high = list.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (list[mid] < value) {
      low = mid + 1
    } else {
      high = mid
    }
  }
  list.splice(low, 0, value)
}

export function compileMeasurementGraph(catalog: Readonly<Record<string, MeasurementExpr>>): CompiledMeasurementGraph {
  const metricIds = Object.keys(catalog).toSorted()
  const metricIdSet = new Set(metricIds)

  const directLandmarksByMetric = new Map<string, readonly LandmarkId[]>()
  const depsByMetric = new Map<string, readonly string[]>()
  const directChildren = new Map<string, string[]>()
  const inDegree = new Map<string, number>()

  for (const metricId of metricIds) {
    directChildren.set(metricId, [])
    inDegree.set(metricId, 0)
  }

  for (const metricId of metricIds) {
    const expr = catalog[metricId]
    directLandmarksByMetric.set(metricId, collectExprLandmarks(expr))

    const deps = collectExprMetricDeps(expr)
    for (const depId of deps) {
      if (!metricIdSet.has(depId)) {
        throw new GraphCompilationError(`Metric "${metricId}" depends on unknown metric "${depId}"`)
      }
      directChildren.get(depId)?.push(metricId)
    }
    depsByMetric.set(metricId, deps)
    inDegree.set(metricId, deps.length)
  }

  const ready: string[] = []
  for (const metricId of metricIds) {
    if (inDegree.get(metricId) === 0) {
      ready.push(metricId)
    }
  }

  const topologicalOrder: string[] = []
  while (ready.length > 0) {
    const current = ready.shift()
    if (current === undefined) break
    topologicalOrder.push(current)

    for (const childId of directChildren.get(current) ?? []) {
      const nextDegree = (inDegree.get(childId) ?? 0) - 1
      inDegree.set(childId, nextDegree)
      if (nextDegree === 0) {
        insertSorted(ready, childId)
      }
    }
  }

  if (topologicalOrder.length < metricIds.length) {
    const cyclicIds = metricIds.filter((id) => (inDegree.get(id) ?? 0) > 0)
    throw new GraphCompilationError(`Cycle detected in measurement graph: ${cyclicIds.join(", ")}`)
  }

  const topoIndex = new Map<string, number>()
  for (let i = 0; i < topologicalOrder.length; i += 1) {
    topoIndex.set(topologicalOrder[i], i)
  }

  const transitiveLandmarksByMetric = new Map<string, readonly LandmarkId[]>()
  for (const metricId of topologicalOrder) {
    const landmarkSet = new Set<LandmarkId>(directLandmarksByMetric.get(metricId) ?? [])
    for (const depId of depsByMetric.get(metricId) ?? []) {
      for (const landmarkId of transitiveLandmarksByMetric.get(depId) ?? []) {
        landmarkSet.add(landmarkId)
      }
    }
    transitiveLandmarksByMetric.set(metricId, Array.from(landmarkSet).toSorted())
  }

  const landmarkDependents = new Map<LandmarkId, string[]>()
  for (const metricId of topologicalOrder) {
    for (const landmarkId of transitiveLandmarksByMetric.get(metricId) ?? []) {
      let dependents = landmarkDependents.get(landmarkId)
      if (!dependents) {
        dependents = []
        landmarkDependents.set(landmarkId, dependents)
      }
      dependents.push(metricId)
    }
  }

  const metricDependents = new Map<string, readonly string[]>()
  for (let i = topologicalOrder.length - 1; i >= 0; i -= 1) {
    const metricId = topologicalOrder[i]
    const downstream = new Set<string>()
    for (const childId of directChildren.get(metricId) ?? []) {
      downstream.add(childId)
      for (const grandChildId of metricDependents.get(childId) ?? []) {
        downstream.add(grandChildId)
      }
    }
    const ordered = Array.from(downstream).toSorted((a, b) => (topoIndex.get(a) ?? 0) - (topoIndex.get(b) ?? 0))
    metricDependents.set(metricId, ordered)
  }

  return {
    catalog,
    topologicalOrder,
    directLandmarksByMetric,
    transitiveLandmarksByMetric,
    landmarkDependents,
    metricDependents,
  }
}
