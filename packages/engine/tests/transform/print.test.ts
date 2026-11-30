import { describe, expect, it } from 'vitest'
import {
  BOTTOM,
  FALSE,
  TOP,
  TRUE,
  and,
  iff,
  implies,
  not,
  or,
  printExpression,
  strictFormulaOf,
  variable,
} from '../../src/index'
import { countConnectives } from '../../src/transform/print'
import { parse, randomFormulas } from './helpers'

const p = variable('p')
const q = variable('q')
const r = variable('r')

function text(input: string): string {
  return printExpression(parse(input)).text
}

describe('printExpression', () => {
  it('drops the parentheses the precedence of the course makes redundant', () => {
    expect(text('((P ∧ Q) → (¬R))')).toBe('P ∧ Q → ¬R')
    expect(text('((p → q) ↔ ((¬q) → (¬p)))')).toBe('p → q ↔ ¬q → ¬p')
  })

  it('keeps the parentheses that change the meaning', () => {
    expect(text('(P ∧ (Q → (¬R)))')).toBe('P ∧ (Q → ¬R)')
    expect(text('(¬(p ∧ q))')).toBe('¬(p ∧ q)')
    expect(text('((p → q) → r)')).toBe('(p → q) → r')
    expect(text('((p ↔ q) ↔ r)')).toBe('(p ↔ q) ↔ r')
    expect(text('(p ∧ (q ↔ r))')).toBe('p ∧ (q ↔ r)')
  })

  it('groups implications and equivalences to the right', () => {
    expect(text('(p → (q → r))')).toBe('p → q → r')
    expect(text('(p ↔ (q ↔ r))')).toBe('p ↔ q ↔ r')
  })

  it('always brackets a conjunction inside a disjunction and the other way round', () => {
    expect(text('(p ∧ (q ∨ r))')).toBe('p ∧ (q ∨ r)')
    expect(text('((p ∨ q) ∧ r)')).toBe('(p ∨ q) ∧ r')
  })

  it('writes chains, negations of negations and constants', () => {
    expect(printExpression(or(and(p, q), not(not(r)), TRUE, FALSE)).text).toBe(
      `(p ∧ q) ∨ ¬¬r ∨ ${TOP} ∨ ${BOTTOM}`,
    )
  })

  it('marks where the focused part sits, inside its parentheses', () => {
    const printed = printExpression(and(p, or(q, r)), [1])

    expect(printed).toEqual({ text: 'p ∧ (q ∨ r)', focus: [5, 10] })
    expect(printed.text.slice(5, 10)).toBe('q ∨ r')
    expect(printExpression(and(p, q), []).focus).toEqual([0, 5])
    expect(printExpression(and(p, q), [4]).focus).toBeUndefined()
    expect(printExpression(and(p, q)).focus).toBeUndefined()
  })
})

describe('strictFormulaOf', () => {
  it('writes the fully bracketed syntax the input accepts', () => {
    expect(strictFormulaOf(or(and(p, q, r), not(p), implies(p, q), iff(q, r)))).toBe(
      '(((((p ∧ q) ∧ r) ∨ (¬p)) ∨ (p → q)) ∨ (q ↔ r))',
    )
  })

  it('reads back into the same expression', () => {
    for (const formula of randomFormulas(80)) {
      expect(parse(strictFormulaOf(formula))).toEqual(formula)
    }
  })

  it('writes constants with their own symbols', () => {
    expect(strictFormulaOf(and(TRUE, FALSE))).toBe(`(${TOP} ∧ ${BOTTOM})`)
  })
})

describe('countConnectives', () => {
  it('counts each connective once, chains by their joins', () => {
    expect(countConnectives(or(and(p, q, r), not(p), implies(p, q)))).toBe(6)
  })
})
