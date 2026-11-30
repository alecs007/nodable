import { type Expression, type Path, childrenOf, replaceAt } from './expression'
import { type LawId } from './laws'
import { type Rule } from './rules'

export type Step = {
  readonly law: LawId
  readonly isReversed: boolean
  readonly result: Expression
  readonly focus: Path
}

export type Derivation = {
  readonly start: Expression
  readonly steps: readonly Step[]
  readonly result: Expression
  readonly isComplete: boolean
}

export type Located = {
  readonly path: Path
  readonly node: Expression
}

export function nodesOf(expression: Expression, path: Path = []): readonly Located[] {
  return [
    { path, node: expression },
    ...childrenOf(expression).flatMap((child, index) => nodesOf(child, [...path, index])),
  ]
}

export function stepsFrom(expression: Expression, rules: readonly Rule[]): readonly Step[] {
  return nodesOf(expression).flatMap(({ path, node }) =>
    rules.flatMap((rule) =>
      rule(node).map((found) => {
        const { result, focus } = replaceAt(expression, path, found.replacement)

        return { law: found.law, isReversed: found.isReversed, result, focus }
      }),
    ),
  )
}

export function firstStep(expression: Expression, rules: readonly Rule[]): Step | undefined {
  for (const { path, node } of nodesOf(expression)) {
    for (const rule of rules) {
      const [found] = rule(node)

      if (found !== undefined) {
        const { result, focus } = replaceAt(expression, path, found.replacement)

        return { law: found.law, isReversed: found.isReversed, result, focus }
      }
    }
  }

  return undefined
}
