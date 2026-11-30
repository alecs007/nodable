import { describe, expect, it } from 'vitest'
import {
  type TreeNode,
  FALSE,
  ROOT_ID,
  TRUE,
  analyzeFormula,
  and,
  createRootSlot,
  expressionOf,
  hasConstant,
  iff,
  implies,
  isSame,
  not,
  or,
  valueOfExpression,
  variable,
  variablesOfExpression,
} from '../../src/index'
import { expressionAt, keyOf, mapChildren, replaceAt, sizeOf } from '../../src/transform/expression'
import { parse } from './helpers'

const p = variable('p')
const q = variable('q')
const r = variable('r')

describe('building expressions', () => {
  it('flattens nested chains of the same connective', () => {
    expect(and(p, and(q, r))).toEqual({ kind: 'and', operands: [p, q, r] })
    expect(or(or(p, q), r)).toEqual({ kind: 'or', operands: [p, q, r] })
  })

  it('keeps a chain of the other connective as one operand', () => {
    expect(and(p, or(q, r))).toEqual({
      kind: 'and',
      operands: [p, { kind: 'or', operands: [q, r] }],
    })
  })

  it('collapses a chain of one operand and reads an empty one as a constant', () => {
    expect(and(p)).toBe(p)
    expect(and()).toBe(TRUE)
    expect(or()).toBe(FALSE)
  })

  it('reads a complete tree, connective by connective', () => {
    expect(parse('((p ∧ q) ∨ ((¬r) → (p ↔ q)))')).toEqual(or(and(p, q), implies(not(r), iff(p, q))))
  })

  it('reads nothing from an unfinished tree', () => {
    expect(expressionOf(analyzeFormula('(p ∧').tree)).toBeUndefined()
    expect(expressionOf(analyzeFormula('(¬').tree)).toBeUndefined()
    expect(expressionOf(analyzeFormula('((p ∧ q) ∨').tree)).toBeUndefined()
    expect(expressionOf(createRootSlot())).toBeUndefined()

    const group: TreeNode = {
      kind: 'group',
      id: ROOT_ID,
      isClosed: false,
      first: { kind: 'leaf', id: 'root.0', name: 'p' },
    }

    expect(expressionOf(group)).toBeUndefined()
  })
})

describe('walking expressions', () => {
  const formula = parse('((¬p) ∨ ((q → r) ∧ (p ↔ q)))')

  it('rebuilds every kind of node from changed children', () => {
    const renamed = mapChildren(formula, (child) =>
      mapChildren(child, (inner) => (inner.kind === 'variable' ? variable('s') : inner)),
    )

    expect(renamed).toEqual(or(not(variable('s')), and(implies(q, r), iff(p, q))))
    expect(mapChildren(p, () => q)).toBe(p)
    expect(mapChildren(TRUE, () => q)).toBe(TRUE)
    expect(mapChildren(iff(p, q), (child) => not(child))).toEqual(iff(not(p), not(q)))
    expect(mapChildren(implies(p, q), (child) => not(child))).toEqual(implies(not(p), not(q)))
  })

  it('finds the node at a path and nothing past the leaves', () => {
    expect(expressionAt(formula, [1, 0, 1])).toEqual(r)
    expect(expressionAt(formula, [0, 0, 0])).toBeUndefined()
  })

  it('replaces a node and reports where the change landed', () => {
    expect(replaceAt(formula, [1, 1], TRUE)).toEqual({
      result: or(not(p), and(implies(q, r), TRUE)),
      focus: [1, 1],
    })
    expect(replaceAt(formula, [], p)).toEqual({ result: p, focus: [] })
  })

  it('points at the chain when the replacement merges into it', () => {
    expect(replaceAt(formula, [0], or(q, r))).toEqual({
      result: or(q, r, and(implies(q, r), iff(p, q))),
      focus: [],
    })
  })
})

describe('comparing expressions', () => {
  it('writes a key for every kind of node', () => {
    expect(keyOf(or(not(p), and(TRUE, FALSE), implies(p, q), iff(q, r)))).toBe(
      'or(!(v:p),and(T,F),implies(v:p,v:q),iff(v:q,v:r))',
    )
  })

  it('treats chains as sets of operands', () => {
    expect(isSame(and(p, q), and(q, p, q))).toBe(true)
    expect(isSame(and(p, q), or(p, q))).toBe(false)
  })
})

describe('evaluating expressions', () => {
  it('computes every connective and constant', () => {
    const formula = and(or(p, FALSE), implies(q, r), iff(p, not(q)), TRUE)

    expect(valueOfExpression(formula, { p: true, q: false, r: false })).toBe(true)
    expect(valueOfExpression(formula, { p: true, q: true, r: false })).toBe(false)
    expect(valueOfExpression(p, {})).toBe(false)
  })

  it('lists variables once, finds constants and measures size', () => {
    expect(variablesOfExpression(and(p, implies(q, p)))).toEqual(['p', 'q'])
    expect(hasConstant(or(p, not(TRUE)))).toBe(true)
    expect(hasConstant(or(p, q))).toBe(false)
    expect(sizeOf(or(p, not(q)))).toBe(4)
  })
})
