import { type Derivation, type Step, stepsFrom } from './derivation'
import { type Expression, childrenOf, keyOf } from './expression'
import { countConnectives } from './print'
import { ENABLING_RULES, SIMPLIFYING_RULES } from './rules'

export type SimplifyLimits = {
  readonly expansions: number
  readonly depth: number
  readonly detour: number
}

export const SIMPLIFY_LIMITS: SimplifyLimits = { expansions: 2500, depth: 24, detour: 8 }

const RULES = [...SIMPLIFYING_RULES, ...ENABLING_RULES]

type State = {
  readonly expression: Expression
  readonly cost: number
  readonly steps: readonly Step[]
}

type Bucket = {
  readonly states: State[]
  next: number
}

function leafCost(expression: Expression): number {
  switch (expression.kind) {
    case 'variable':
      return 4
    case 'constant':
      return 2
    case 'not':
    case 'and':
    case 'or':
    case 'implies':
    case 'iff':
      return childrenOf(expression).reduce((total, child) => total + leafCost(child), 0)
  }
}

export function costOf(expression: Expression): number {
  return leafCost(expression) + countConnectives(expression)
}

function canonicalKeyOf(expression: Expression): string {
  switch (expression.kind) {
    case 'and':
    case 'or':
      return `${expression.kind}(${expression.operands.map(canonicalKeyOf).sort().join(',')})`
    case 'not':
      return `!(${canonicalKeyOf(expression.operand)})`
    case 'implies':
    case 'iff':
      return `${expression.kind}(${canonicalKeyOf(expression.left)},${canonicalKeyOf(expression.right)})`
    case 'variable':
    case 'constant':
      return keyOf(expression)
  }
}

function isBetter(candidate: State, best: State): boolean {
  return (
    candidate.cost < best.cost ||
    (candidate.cost === best.cost && candidate.steps.length < best.steps.length)
  )
}

export function simplify(start: Expression, limits: SimplifyLimits = SIMPLIFY_LIMITS): Derivation {
  const first: State = { expression: start, cost: costOf(start), steps: [] }
  const limit = first.cost + limits.detour
  const buckets = new Map<number, Bucket>([[first.cost, { states: [first], next: 0 }]])
  const seen = new Set([canonicalKeyOf(start)])
  let lowest = first.cost
  let best = first
  let expansions = 0

  function take(): State | undefined {
    for (let cost = lowest; cost <= limit; cost += 1) {
      const bucket = buckets.get(cost)
      const state = bucket?.states[bucket.next]

      if (state !== undefined && bucket !== undefined) {
        bucket.next += 1
        lowest = cost

        return state
      }
    }

    return undefined
  }

  function put(state: State): void {
    const bucket = buckets.get(state.cost)

    if (bucket === undefined) {
      buckets.set(state.cost, { states: [state], next: 0 })
    } else {
      bucket.states.push(state)
    }

    lowest = Math.min(lowest, state.cost)
  }

  for (let state = take(); state !== undefined; state = take()) {
    if (isBetter(state, best)) {
      best = state
    }

    expansions += 1

    if (expansions > limits.expansions) {
      break
    }

    if (state.steps.length >= limits.depth) {
      continue
    }

    for (const step of stepsFrom(state.expression, RULES)) {
      const key = canonicalKeyOf(step.result)
      const cost = costOf(step.result)

      if (!seen.has(key) && cost <= limit) {
        seen.add(key)
        put({ expression: step.result, cost, steps: [...state.steps, step] })
      }
    }
  }

  return {
    start,
    steps: best.steps,
    result: best.expression,
    isComplete: expansions <= limits.expansions,
  }
}
