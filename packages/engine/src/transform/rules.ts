import {
  type Chain,
  type Expression,
  FALSE,
  TRUE,
  and,
  iff,
  implies,
  isSame,
  not,
  or,
} from './expression'
import { type LawId } from './laws'

export type Rewrite = {
  readonly law: LawId
  readonly isReversed: boolean
  readonly replacement: Expression
}

export type Rule = (node: Expression) => readonly Rewrite[]

function rewrite(law: LawId, replacement: Expression, isReversed = false): Rewrite {
  return { law, isReversed, replacement }
}

function chainOf(kind: Chain['kind'], operands: readonly Expression[]): Expression {
  return kind === 'and' ? and(...operands) : or(...operands)
}

function partsOf(expression: Expression, kind: Chain['kind']): readonly Expression[] {
  return expression.kind === kind ? expression.operands : [expression]
}

function without(list: readonly Expression[], index: number): readonly Expression[] {
  return list.filter((_, position) => position !== index)
}

function includes(list: readonly Expression[], item: Expression): boolean {
  return list.some((candidate) => isSame(candidate, item))
}

type Pair = {
  readonly first: number
  readonly second: number
  readonly left: Expression
  readonly right: Expression
}

function pairsOf(node: Chain): readonly Pair[] {
  return node.operands.flatMap((left, first) =>
    node.operands
      .slice(first + 1)
      .map((right, offset) => ({ first, second: first + offset + 1, left, right })),
  )
}

function merged(node: Chain, first: number, second: number, joined: Expression): Expression {
  return chainOf(
    node.kind,
    node.operands.flatMap((operand, index) => {
      if (index === first) {
        return [joined]
      }

      return index === second ? [] : [operand]
    }),
  )
}

export const reduceEquivalence: Rule = (node) =>
  node.kind === 'iff'
    ? [rewrite('reductionIff', and(implies(node.left, node.right), implies(node.right, node.left)))]
    : []

export const reduceImplication: Rule = (node) =>
  node.kind === 'implies' ? [rewrite('reductionImplies', or(not(node.left), node.right))] : []

export const removeDoubleNegation: Rule = (node) =>
  node.kind === 'not' && node.operand.kind === 'not'
    ? [rewrite('doubleNegation', node.operand.operand)]
    : []

export const negateConstant: Rule = (node) => {
  if (node.kind !== 'not' || node.operand.kind !== 'constant') {
    return []
  }

  return node.operand.value ? [rewrite('notTrue', FALSE)] : [rewrite('notFalse', TRUE)]
}

export const pushNegation: Rule = (node) => {
  if (node.kind !== 'not') {
    return []
  }

  const inner = node.operand

  switch (inner.kind) {
    case 'or':
      return [rewrite('deMorganOr', and(...inner.operands.map(not)))]
    case 'and':
      return [rewrite('deMorganAnd', or(...inner.operands.map(not)))]
    case 'implies':
      return [rewrite('negatedImplication', and(inner.left, not(inner.right)))]
    case 'iff':
      return [rewrite('negatedEquivalence', iff(inner.left, not(inner.right)))]
    case 'variable':
    case 'constant':
    case 'not':
      return []
  }
}

export const gatherNegation: Rule = (node) => {
  if (node.kind !== 'and' && node.kind !== 'or') {
    return []
  }

  const inner = node.operands.flatMap((operand) =>
    operand.kind === 'not' ? [operand.operand] : [],
  )
  const first = node.operands.findIndex((operand) => operand.kind === 'not')

  if (inner.length < 2) {
    return []
  }

  const gathered = node.kind === 'and' ? not(or(...inner)) : not(and(...inner))
  const operands = node.operands.flatMap((operand, index): readonly Expression[] => {
    if (index === first) {
      return [gathered]
    }

    return operand.kind === 'not' ? [] : [operand]
  })

  return [
    rewrite(node.kind === 'and' ? 'deMorganOr' : 'deMorganAnd', chainOf(node.kind, operands), true),
  ]
}

export const simplifyConstants: Rule = (node) => {
  if (node.kind === 'implies') {
    if (node.left.kind === 'constant' && !node.left.value) {
      return [rewrite('fromFalse', TRUE)]
    }

    return node.right.kind === 'constant' && node.right.value ? [rewrite('toTrue', TRUE)] : []
  }

  if (node.kind !== 'and' && node.kind !== 'or') {
    return []
  }

  const isAnd = node.kind === 'and'
  const isAbsorbing = node.operands.some(
    (operand) => operand.kind === 'constant' && operand.value !== isAnd,
  )

  if (isAbsorbing) {
    return isAnd ? [rewrite('andFalse', FALSE)] : [rewrite('orTrue', TRUE)]
  }

  const neutral = node.operands.findIndex((operand) => operand.kind === 'constant')

  if (neutral < 0) {
    return []
  }

  const rest = chainOf(node.kind, without(node.operands, neutral))

  return isAnd ? [rewrite('andTrue', rest)] : [rewrite('orFalse', rest)]
}

export const removeDuplicate: Rule = (node) => {
  if (node.kind !== 'and' && node.kind !== 'or') {
    return []
  }

  const pair = pairsOf(node).find(({ left, right }) => isSame(left, right))

  if (pair === undefined) {
    return []
  }

  const rest = chainOf(node.kind, without(node.operands, pair.second))

  return node.kind === 'and' ? [rewrite('idempotenceAnd', rest)] : [rewrite('idempotenceOr', rest)]
}

export const annihilate: Rule = (node) => {
  if (node.kind === 'implies') {
    return isSame(node.left, node.right) ? [rewrite('selfImplication', TRUE)] : []
  }

  if (node.kind !== 'and' && node.kind !== 'or') {
    return []
  }

  const pair = pairsOf(node).find(
    ({ left, right }) =>
      (right.kind === 'not' && isSame(right.operand, left)) ||
      (left.kind === 'not' && isSame(left.operand, right)),
  )

  if (pair === undefined) {
    return []
  }

  return node.kind === 'and'
    ? [rewrite('contradiction', merged(node, pair.first, pair.second, FALSE))]
    : [rewrite('excludedMiddle', merged(node, pair.first, pair.second, TRUE))]
}

export const absorb: Rule = (node) => {
  if (node.kind !== 'and' && node.kind !== 'or') {
    return []
  }

  const inner = node.kind === 'or' ? 'and' : 'or'
  const absorbed = node.operands.findIndex(
    (candidate, index) =>
      candidate.kind === inner &&
      node.operands.some(
        (other, position) =>
          position !== index &&
          partsOf(other, inner).every((part) => includes(candidate.operands, part)),
      ),
  )

  if (absorbed < 0) {
    return []
  }

  const rest = chainOf(node.kind, without(node.operands, absorbed))

  return node.kind === 'or' ? [rewrite('absorptionOr', rest)] : [rewrite('absorptionAnd', rest)]
}

export const distributeAnd: Rule = (node) => {
  if (node.kind !== 'and') {
    return []
  }

  const index = node.operands.findIndex((operand) => operand.kind === 'or')
  const target = node.operands[index]

  if (target?.kind !== 'or') {
    return []
  }

  return [
    rewrite(
      'distributiveAnd',
      or(
        ...target.operands.map((part) =>
          and(...node.operands.map((operand, position) => (position === index ? part : operand))),
        ),
      ),
    ),
  ]
}

export const distributeOr: Rule = (node) => {
  if (node.kind !== 'or') {
    return []
  }

  const index = node.operands.findIndex((operand) => operand.kind === 'and')
  const target = node.operands[index]

  if (target?.kind !== 'and') {
    return []
  }

  return [
    rewrite(
      'distributiveOr',
      and(
        ...target.operands.map((part) =>
          or(...node.operands.map((operand, position) => (position === index ? part : operand))),
        ),
      ),
    ),
  ]
}

export const factor: Rule = (node) => {
  if (node.kind !== 'and' && node.kind !== 'or') {
    return []
  }

  const inner = node.kind === 'or' ? 'and' : 'or'

  return pairsOf(node).flatMap(({ first, second, left: one, right: other }) => {
    const left = partsOf(one, inner)
    const right = partsOf(other, inner)
    const common = left.filter((part) => includes(right, part))
    const leftRest = left.filter((part) => !includes(common, part))
    const rightRest = right.filter((part) => !includes(common, part))

    if (common.length === 0 || leftRest.length === 0 || rightRest.length === 0) {
      return []
    }

    const joined = chainOf(inner, [
      ...common,
      chainOf(node.kind, [chainOf(inner, leftRest), chainOf(inner, rightRest)]),
    ])

    return [
      rewrite(
        node.kind === 'or' ? 'distributiveAnd' : 'distributiveOr',
        merged(node, first, second, joined),
        true,
      ),
    ]
  })
}

export const factorImplications: Rule = (node) => {
  if (node.kind !== 'and' && node.kind !== 'or') {
    return []
  }

  return pairsOf(node).flatMap(({ first, second, left, right }) => {
    if (left.kind !== 'implies' || right.kind !== 'implies') {
      return []
    }

    const found: Rewrite[] = []

    if (isSame(left.right, right.right)) {
      found.push(
        node.kind === 'and'
          ? rewrite(
              'distributiveAntecedentOr',
              merged(node, first, second, implies(or(left.left, right.left), left.right)),
              true,
            )
          : rewrite(
              'distributiveAntecedentAnd',
              merged(node, first, second, implies(and(left.left, right.left), left.right)),
              true,
            ),
      )
    }

    if (isSame(left.left, right.left)) {
      found.push(
        node.kind === 'and'
          ? rewrite(
              'distributiveConsequentAnd',
              merged(node, first, second, implies(left.left, and(left.right, right.right))),
              true,
            )
          : rewrite(
              'distributiveConsequentOr',
              merged(node, first, second, implies(left.left, or(left.right, right.right))),
              true,
            ),
      )
    }

    return found
  })
}

export const NEGATION_RULES: readonly Rule[] = [removeDoubleNegation, negateConstant, pushNegation]

export const CLEANUP_RULES: readonly Rule[] = [
  removeDuplicate,
  annihilate,
  simplifyConstants,
  absorb,
]

export const SIMPLIFYING_RULES: readonly Rule[] = [
  ...CLEANUP_RULES,
  removeDoubleNegation,
  negateConstant,
  factor,
  factorImplications,
  gatherNegation,
]

export const ENABLING_RULES: readonly Rule[] = [pushNegation, reduceImplication, reduceEquivalence]
