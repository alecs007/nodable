import { CONJUNCTION, DISJUNCTION, EQUIVALENCE, IMPLICATION, NEGATION } from '../model/symbols'
import {
  type Arrow,
  type Chain,
  type Expression,
  type Not,
  type Path,
  childrenOf,
} from './expression'

export const TOP = '⊤'

export const BOTTOM = '⊥'

export type PrintedExpression = {
  readonly text: string
  readonly focus: readonly [number, number] | undefined
}

const SYMBOLS = {
  and: CONJUNCTION,
  or: DISJUNCTION,
  implies: IMPLICATION,
  iff: EQUIVALENCE,
} as const

function precedenceOf(expression: Expression): number {
  switch (expression.kind) {
    case 'variable':
    case 'constant':
      return 5
    case 'not':
      return 4
    case 'and':
    case 'or':
      return 3
    case 'implies':
      return 2
    case 'iff':
      return 1
  }
}

function needsParentheses(parent: Not | Chain | Arrow, child: Expression, index: number): boolean {
  const own = precedenceOf(child)

  switch (parent.kind) {
    case 'not':
      return own < 4
    case 'and':
    case 'or':
      return own < 3 || (own === 3 && child.kind !== parent.kind)
    case 'implies':
      return index === 0 ? own <= 2 : own < 2
    case 'iff':
      return index === 0 && own <= 1
  }
}

function isSamePath(first: Path, second: Path): boolean {
  return first.length === second.length && first.every((step, index) => step === second[index])
}

export function printExpression(expression: Expression, focus?: Path): PrintedExpression {
  let range: readonly [number, number] | undefined

  function render(node: Expression, path: Path, start: number): string {
    let text = ''

    function put(piece: string): void {
      text += piece
    }

    function child(parent: Not | Chain | Arrow, inner: Expression, index: number): void {
      const isWrapped = needsParentheses(parent, inner, index)

      if (isWrapped) {
        put('(')
      }

      put(render(inner, [...path, index], start + text.length))

      if (isWrapped) {
        put(')')
      }
    }

    switch (node.kind) {
      case 'variable':
        put(node.name)
        break
      case 'constant':
        put(node.value ? TOP : BOTTOM)
        break
      case 'not':
        put(NEGATION)
        child(node, node.operand, 0)
        break
      case 'and':
      case 'or':
        node.operands.forEach((operand, index) => {
          if (index > 0) {
            put(` ${SYMBOLS[node.kind]} `)
          }

          child(node, operand, index)
        })
        break
      case 'implies':
      case 'iff':
        child(node, node.left, 0)
        put(` ${SYMBOLS[node.kind]} `)
        child(node, node.right, 1)
        break
    }

    if (focus !== undefined && isSamePath(path, focus)) {
      range = [start, start + text.length]
    }

    return text
  }

  const text = render(expression, [], 0)

  return { text, focus: range }
}

export function strictFormulaOf(expression: Expression): string {
  switch (expression.kind) {
    case 'variable':
      return expression.name
    case 'constant':
      return expression.value ? TOP : BOTTOM
    case 'not':
      return `(${NEGATION}${strictFormulaOf(expression.operand)})`
    case 'and':
    case 'or':
      return expression.operands
        .map(strictFormulaOf)
        .reduce((left, right) => `(${left} ${SYMBOLS[expression.kind]} ${right})`)
    case 'implies':
    case 'iff':
      return `(${strictFormulaOf(expression.left)} ${SYMBOLS[expression.kind]} ${strictFormulaOf(expression.right)})`
  }
}

export function countConnectives(expression: Expression): number {
  const own =
    expression.kind === 'and' || expression.kind === 'or' ? expression.operands.length - 1 : 0
  const unit =
    expression.kind === 'not' || expression.kind === 'implies' || expression.kind === 'iff' ? 1 : 0

  return (
    own + unit + childrenOf(expression).reduce((total, inner) => total + countConnectives(inner), 0)
  )
}
