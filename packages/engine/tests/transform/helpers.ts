import {
  type Expression,
  analyzeFormula,
  and,
  expressionOf,
  iff,
  implies,
  not,
  or,
  valueOfExpression,
  variable,
  variablesOfExpression,
} from '../../src/index'

export function parse(input: string): Expression {
  const expression = expressionOf(analyzeFormula(input).tree)

  if (expression === undefined) {
    throw new Error(`Not a complete formula: ${input}`)
  }

  return expression
}

export function isEquivalent(first: Expression, second: Expression): boolean {
  const names = [...new Set([...variablesOfExpression(first), ...variablesOfExpression(second)])]

  return Array.from({ length: 2 ** names.length }, (_, row) =>
    Object.fromEntries(names.map((name, index) => [name, (row & (1 << index)) === 0])),
  ).every(
    (interpretation) =>
      valueOfExpression(first, interpretation) === valueOfExpression(second, interpretation),
  )
}

export function randomFormulas(count: number, seed = 7): readonly Expression[] {
  let state = seed

  function next(limit: number): number {
    state = (state * 1103515245 + 12345) % 2147483648

    return state % limit
  }

  function build(depth: number): Expression {
    const choice = depth === 0 ? 0 : next(6)

    switch (choice) {
      case 0:
        return variable(['p', 'q', 'r'][next(3)] ?? 'p')
      case 1:
        return not(build(depth - 1))
      case 2:
        return and(build(depth - 1), build(depth - 1))
      case 3:
        return or(build(depth - 1), build(depth - 1))
      case 4:
        return implies(build(depth - 1), build(depth - 1))
      default:
        return iff(build(depth - 1), build(depth - 1))
    }
  }

  return Array.from({ length: count }, () => build(1 + next(3)))
}

function isLiteral(expression: Expression): boolean {
  return (
    expression.kind === 'variable' ||
    (expression.kind === 'not' && expression.operand.kind === 'variable')
  )
}

function isFlat(expression: Expression, kind: 'and' | 'or'): boolean {
  return expression.kind === kind ? expression.operands.every(isLiteral) : isLiteral(expression)
}

export function isNegationNormal(expression: Expression): boolean {
  if (expression.kind === 'and' || expression.kind === 'or') {
    return expression.operands.every(isNegationNormal)
  }

  return expression.kind === 'constant' || isLiteral(expression)
}

export function isDisjunctiveNormal(expression: Expression): boolean {
  if (expression.kind === 'constant') {
    return true
  }

  return expression.kind === 'or'
    ? expression.operands.every((term) => isFlat(term, 'and'))
    : isFlat(expression, 'and')
}

export function isConjunctiveNormal(expression: Expression): boolean {
  if (expression.kind === 'constant') {
    return true
  }

  return expression.kind === 'and'
    ? expression.operands.every((clause) => isFlat(clause, 'or'))
    : isFlat(expression, 'or')
}
