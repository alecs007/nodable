import { type TreeNode } from '../model/tree'
import {
  CONJUNCTION,
  type Connective,
  DISJUNCTION,
  EQUIVALENCE,
  IMPLICATION,
} from '../model/symbols'
import { type Interpretation, valueOfVariable } from '../semantics/evaluate'

export type Variable = { readonly kind: 'variable'; readonly name: string }

export type Constant = { readonly kind: 'constant'; readonly value: boolean }

export type Not = { readonly kind: 'not'; readonly operand: Expression }

export type Chain = {
  readonly kind: 'and' | 'or'
  readonly operands: readonly Expression[]
}

export type Arrow = {
  readonly kind: 'implies' | 'iff'
  readonly left: Expression
  readonly right: Expression
}

export type Expression = Variable | Constant | Not | Chain | Arrow

export type Path = readonly number[]

export const TRUE: Constant = { kind: 'constant', value: true }

export const FALSE: Constant = { kind: 'constant', value: false }

export function variable(name: string): Variable {
  return { kind: 'variable', name }
}

export function not(operand: Expression): Not {
  return { kind: 'not', operand }
}

function chain(kind: Chain['kind'], operands: readonly Expression[]): Expression {
  const flat = operands.flatMap((operand) => (operand.kind === kind ? operand.operands : [operand]))
  const [only] = flat

  if (flat.length === 0) {
    return kind === 'and' ? TRUE : FALSE
  }

  return flat.length === 1 && only !== undefined ? only : { kind, operands: flat }
}

export function and(...operands: readonly Expression[]): Expression {
  return chain('and', operands)
}

export function or(...operands: readonly Expression[]): Expression {
  return chain('or', operands)
}

export function implies(left: Expression, right: Expression): Arrow {
  return { kind: 'implies', left, right }
}

export function iff(left: Expression, right: Expression): Arrow {
  return { kind: 'iff', left, right }
}

function joined(symbol: Connective, left: Expression, right: Expression): Expression {
  switch (symbol) {
    case CONJUNCTION:
      return and(left, right)
    case DISJUNCTION:
      return or(left, right)
    case IMPLICATION:
      return implies(left, right)
    case EQUIVALENCE:
      return iff(left, right)
  }
}

export function expressionOf(node: TreeNode): Expression | undefined {
  switch (node.kind) {
    case 'leaf':
      return variable(node.name)
    case 'unary': {
      const operand = expressionOf(node.child)

      return operand === undefined ? undefined : not(operand)
    }
    case 'binary': {
      const left = expressionOf(node.left)
      const right = expressionOf(node.right)

      return left === undefined || right === undefined
        ? undefined
        : joined(node.symbol, left, right)
    }
    case 'group':
    case 'slot':
      return undefined
  }
}

export function childrenOf(expression: Expression): readonly Expression[] {
  switch (expression.kind) {
    case 'variable':
    case 'constant':
      return []
    case 'not':
      return [expression.operand]
    case 'and':
    case 'or':
      return expression.operands
    case 'implies':
    case 'iff':
      return [expression.left, expression.right]
  }
}

export function mapChildren(
  expression: Expression,
  change: (child: Expression, index: number) => Expression,
): Expression {
  switch (expression.kind) {
    case 'variable':
    case 'constant':
      return expression
    case 'not':
      return not(change(expression.operand, 0))
    case 'and':
      return and(...expression.operands.map(change))
    case 'or':
      return or(...expression.operands.map(change))
    case 'implies':
      return implies(change(expression.left, 0), change(expression.right, 1))
    case 'iff':
      return iff(change(expression.left, 0), change(expression.right, 1))
  }
}

export function expressionAt(expression: Expression, path: Path): Expression | undefined {
  const [head, ...rest] = path

  if (head === undefined) {
    return expression
  }

  const child = childrenOf(expression)[head]

  return child === undefined ? undefined : expressionAt(child, rest)
}

export type Replacement = {
  readonly result: Expression
  readonly focus: Path
}

export function replaceAt(
  expression: Expression,
  path: Path,
  replacement: Expression,
): Replacement {
  const [head, ...rest] = path

  if (head === undefined) {
    return { result: replacement, focus: [] }
  }

  let inner: Replacement = { result: replacement, focus: [] }
  const result = mapChildren(expression, (child, index) => {
    if (index !== head) {
      return child
    }

    inner = replaceAt(child, rest, replacement)

    return inner.result
  })
  const isMerged =
    (result.kind === 'and' || result.kind === 'or') && inner.result.kind === result.kind

  return { result, focus: isMerged ? [] : [head, ...inner.focus] }
}

export function keyOf(expression: Expression): string {
  switch (expression.kind) {
    case 'variable':
      return `v:${expression.name}`
    case 'constant':
      return expression.value ? 'T' : 'F'
    case 'not':
      return `!(${keyOf(expression.operand)})`
    case 'and':
    case 'or':
      return `${expression.kind}(${expression.operands.map(keyOf).join(',')})`
    case 'implies':
    case 'iff':
      return `${expression.kind}(${keyOf(expression.left)},${keyOf(expression.right)})`
  }
}

export function setKeyOf(expression: Expression): string {
  if (expression.kind === 'and' || expression.kind === 'or') {
    return `${expression.kind}{${[...new Set(expression.operands.map(setKeyOf))].sort().join(',')}}`
  }

  return keyOf(expression)
}

export function isSame(first: Expression, second: Expression): boolean {
  return setKeyOf(first) === setKeyOf(second)
}

export function valueOfExpression(expression: Expression, interpretation: Interpretation): boolean {
  switch (expression.kind) {
    case 'variable':
      return valueOfVariable(interpretation, expression.name) === true
    case 'constant':
      return expression.value
    case 'not':
      return !valueOfExpression(expression.operand, interpretation)
    case 'and':
      return expression.operands.every((operand) => valueOfExpression(operand, interpretation))
    case 'or':
      return expression.operands.some((operand) => valueOfExpression(operand, interpretation))
    case 'implies':
      return (
        !valueOfExpression(expression.left, interpretation) ||
        valueOfExpression(expression.right, interpretation)
      )
    case 'iff':
      return (
        valueOfExpression(expression.left, interpretation) ===
        valueOfExpression(expression.right, interpretation)
      )
  }
}

export function variablesOfExpression(expression: Expression): readonly string[] {
  if (expression.kind === 'variable') {
    return [expression.name]
  }

  return [...new Set(childrenOf(expression).flatMap(variablesOfExpression))]
}

export function hasConstant(expression: Expression): boolean {
  return expression.kind === 'constant' || childrenOf(expression).some(hasConstant)
}

export function sizeOf(expression: Expression): number {
  return 1 + childrenOf(expression).reduce((total, child) => total + sizeOf(child), 0)
}
