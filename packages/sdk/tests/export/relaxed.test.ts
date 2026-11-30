import { describe, expect, it } from 'vitest'
import {
  createSession,
  expressionOfSession,
  getTree,
  polishFormulaOf,
  printExpression,
  relaxedFormulaOf,
  transformSession,
} from '../../src/index'

function relaxed(input: string): string {
  return relaxedFormulaOf(getTree(createSession(input)).root)
}

function polish(input: string): string {
  return polishFormulaOf(getTree(createSession(input)).root)
}

describe('relaxedFormulaOf', () => {
  it('drops the parentheses the course allows to drop', () => {
    expect(relaxed('((P ∧ Q) → (¬R))')).toBe('P ∧ Q → ¬R')
    expect(relaxed('((p → q) ↔ ((¬q) → (¬p)))')).toBe('p → q ↔ ¬q → ¬p')
    expect(relaxed('(p → (q → r))')).toBe('p → q → r')
  })

  it('keeps the parentheses that the precedence cannot recover', () => {
    expect(relaxed('(P ∧ (Q → (¬R)))')).toBe('P ∧ (Q → ¬R)')
    expect(relaxed('((p → q) → r)')).toBe('(p → q) → r')
    expect(relaxed('((p ∧ q) ∧ r)')).toBe('(p ∧ q) ∧ r')
    expect(relaxed('(¬(p ∨ q))')).toBe('¬(p ∨ q)')
  })

  it('always brackets a conjunction and a disjunction that meet', () => {
    expect(relaxed('(p ∧ (q ∨ r))')).toBe('p ∧ (q ∨ r)')
    expect(relaxed('((p ∨ q) ∧ r)')).toBe('(p ∨ q) ∧ r')
    expect(relaxed('(p ∧ (q ∧ r))')).toBe('p ∧ q ∧ r')
  })

  it('writes what is still missing', () => {
    expect(relaxed('(p ∧')).toBe('p ∧ □')
    expect(relaxed('(p')).toBe('(p □)')
  })
})

describe('polishFormulaOf', () => {
  it('writes every connective before its operands', () => {
    expect(polish('((p → q) ↔ ((¬q) → (¬p)))')).toBe('↔ → p q → ¬ q ¬ p')
    expect(polish('(p → (q ↔ (¬(p → (¬q)))))')).toBe('→ p ↔ q ¬ → p ¬ q')
  })

  it('writes what is still missing', () => {
    expect(polish('(p ∧')).toBe('∧ p □')
    expect(polish('(p')).toBe('p □')
  })
})

describe('transformSession', () => {
  it('simplifies a complete formula with the laws of the catalog', () => {
    const derivation = transformSession(createSession('((¬(P ∨ Q)) ∨ ((¬P) ∧ Q))'), 'simplify')

    expect(derivation?.steps).toHaveLength(4)
    expect(printExpression(derivation?.result ?? { kind: 'constant', value: true }).text).toBe('¬P')
  })

  it('brings a complete formula to each normal form', () => {
    const session = createSession('(p ↔ q)')

    expect(transformSession(session, 'negation')?.steps).toHaveLength(3)
    expect(transformSession(session, 'disjunctive')?.isComplete).toBe(true)
    expect(transformSession(session, 'conjunctive')?.result).toEqual(
      transformSession(session, 'negation')?.result,
    )
  })

  it('does nothing with an unfinished formula', () => {
    expect(expressionOfSession(createSession('(p ∧'))).toBeUndefined()
    expect(transformSession(createSession('(p ∧'), 'simplify')).toBeUndefined()
  })
})
