import { describe, expect, it } from 'vitest'
import {
  type Derivation,
  FALSE,
  LAWS,
  LAW_IDS,
  TRUE,
  costOf,
  nodesOf,
  normalForm,
  printExpression,
  simplify,
  stepsFrom,
  variable,
} from '../../src/index'
import {
  isConjunctiveNormal,
  isDisjunctiveNormal,
  isEquivalent,
  isNegationNormal,
  parse,
  randomFormulas,
} from './helpers'

function trace(derivation: Derivation): readonly string[] {
  return derivation.steps.map(
    (step) => `${LAWS[step.law].family} ${LAWS[step.law].item}${step.isReversed ? ' ⟵' : ''}`,
  )
}

function result(derivation: Derivation): string {
  return printExpression(derivation.result).text
}

describe('the catalog of laws', () => {
  it('names every law with its family, letter and statement', () => {
    expect(LAW_IDS).toHaveLength(28)
    expect(LAWS.deMorganOr).toEqual({
      family: 'negation',
      item: 'b',
      statement: '¬(F ∨ G) ~ ¬F ∧ ¬G',
    })
  })
})

describe('normal forms', () => {
  it('reaches the negation normal form the way the course does', () => {
    const derivation = normalForm(parse('(¬(P → (Q ∧ R)))'), 'negation')

    expect(trace(derivation)).toEqual(['reduction b', 'negation b', 'negation a', 'negation c'])
    expect(result(derivation)).toBe('P ∧ (¬Q ∨ ¬R)')
    expect(derivation.isComplete).toBe(true)
  })

  it('removes equivalences before implications', () => {
    expect(trace(normalForm(parse('(p ↔ q)'), 'negation'))).toEqual([
      'reduction a',
      'reduction b',
      'reduction b',
    ])
  })

  it('distributes and cleans up the disjunctive normal form', () => {
    const derivation = normalForm(parse('(p ↔ q)'), 'disjunctive')

    expect(result(derivation)).toBe('(¬p ∧ ¬q) ∨ (q ∧ p)')
    expect(trace(derivation).slice(-4)).toEqual([
      'annihilation b',
      'constants c',
      'annihilation b',
      'constants c',
    ])
  })

  it('distributes the conjunctive normal form and drops valid clauses', () => {
    const derivation = normalForm(parse('((p ∧ q) ∨ ((¬p) ∧ r))'), 'conjunctive')

    expect(result(derivation)).toBe('(p ∨ r) ∧ (q ∨ ¬p) ∧ (q ∨ r)')
    expect(trace(derivation).slice(-2)).toEqual(['annihilation a', 'constants d'])
  })

  it('leaves a formula that is already in normal form alone', () => {
    expect(normalForm(parse('((¬p) ∨ q)'), 'negation').steps).toEqual([])
  })

  it('reduces a contradiction to false and a tautology to true', () => {
    expect(normalForm(parse('(p ∧ (¬p))'), 'disjunctive').result).toEqual(FALSE)
    expect(normalForm(parse('(p ∨ (¬p))'), 'conjunctive').result).toEqual(TRUE)
  })

  it('stops when the formula grows past the limits', () => {
    const formula = parse('((p ↔ q) ↔ (r ↔ p))')

    expect(normalForm(formula, 'disjunctive', { steps: 3, size: 800 }).isComplete).toBe(false)
    expect(normalForm(formula, 'disjunctive', { steps: 400, size: 10 }).isComplete).toBe(false)
  })

  it('keeps every random formula equivalent and in the right shape', () => {
    for (const formula of randomFormulas(300)) {
      const negation = normalForm(formula, 'negation')
      const disjunctive = normalForm(formula, 'disjunctive')
      const conjunctive = normalForm(formula, 'conjunctive')

      expect(isEquivalent(formula, negation.result)).toBe(true)
      expect(isEquivalent(formula, disjunctive.result)).toBe(true)
      expect(isEquivalent(formula, conjunctive.result)).toBe(true)
      expect(isNegationNormal(negation.result)).toBe(true)
      expect(isDisjunctiveNormal(disjunctive.result)).toBe(true)
      expect(isConjunctiveNormal(conjunctive.result)).toBe(true)

      for (const step of disjunctive.steps) {
        expect(isEquivalent(formula, step.result)).toBe(true)
      }
    }
  })
})

describe('simplify', () => {
  it('solves the exercises of the course with the laws of the catalog', () => {
    const first = simplify(parse('((¬(P ∨ Q)) ∨ ((¬P) ∧ Q))'))
    const second = simplify(parse('((¬(P → Q)) ∨ (P ∧ Q))'))
    const third = simplify(parse('((P → Q) ∧ (P → (¬Q)))'))

    expect(result(first)).toBe('¬P')
    expect(trace(first)).toEqual([
      'negation b',
      'distributive b ⟵',
      'annihilation a',
      'constants d',
    ])
    expect(result(second)).toBe('P')
    expect(trace(second)).toEqual([
      'negation d',
      'distributive b ⟵',
      'annihilation a',
      'constants d',
    ])
    expect(result(third)).toBe('¬P')
    expect(trace(third)).toEqual([
      'distributive f ⟵',
      'annihilation b',
      'reduction b',
      'constants c',
    ])
  })

  it('reduces a tautology to true and a contradiction to false', () => {
    expect(simplify(parse('((P → Q) ∨ (Q → P))')).result).toEqual(TRUE)
    expect(simplify(parse('(((P ∨ Q) ∧ (¬P)) ∧ (¬Q))')).result).toEqual(FALSE)
  })

  it('removes double negations and repeated parts', () => {
    expect(result(simplify(parse('((¬(¬p)) ∧ (p ∧ q))')))).toBe('p ∧ q')
  })

  it('gathers negations when that saves a connective', () => {
    expect(result(simplify(parse('((¬p) ∧ (¬q))')))).toBe('¬(p ∨ q)')
  })

  it('leaves a formula alone when no law makes it shorter', () => {
    const derivation = simplify(parse('(p ↔ q)'))

    expect(derivation.steps).toEqual([])
    expect(derivation.result).toEqual(parse('(p ↔ q)'))
    expect(derivation.isComplete).toBe(true)
  })

  it('stops at the limits it is given', () => {
    const formula = parse('((¬(P ∨ Q)) ∨ ((¬P) ∧ Q))')

    expect(simplify(formula, { expansions: 1, depth: 24, detour: 8 }).isComplete).toBe(false)
    expect(
      simplify(parse('((¬(¬p)) ∧ (q ∨ q))'), { expansions: 2500, depth: 1, detour: 8 }).steps,
    ).toHaveLength(1)
  })

  it('never returns a longer or different formula', () => {
    for (const formula of randomFormulas(120, 11)) {
      const derivation = simplify(formula)

      expect(isEquivalent(formula, derivation.result)).toBe(true)
      expect(costOf(derivation.result)).toBeLessThanOrEqual(costOf(formula))

      for (const step of derivation.steps) {
        expect(isEquivalent(formula, step.result)).toBe(true)
      }
    }
  })
})

describe('walking derivations', () => {
  it('lists every node with its path', () => {
    expect(nodesOf(parse('(p ∧ (¬q))')).map(({ path }) => path)).toEqual([[], [0], [1], [1, 0]])
  })

  it('collects every rewrite a set of rules allows', () => {
    expect(stepsFrom(variable('p'), [])).toEqual([])
  })
})
