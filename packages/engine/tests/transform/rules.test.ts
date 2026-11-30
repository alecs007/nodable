import { describe, expect, it } from 'vitest'
import { FALSE, TRUE, and, iff, implies, not, or, variable } from '../../src/index'
import {
  absorb,
  annihilate,
  distributeAnd,
  distributeOr,
  factor,
  factorImplications,
  gatherNegation,
  negateConstant,
  pushNegation,
  reduceEquivalence,
  reduceImplication,
  removeDoubleNegation,
  removeDuplicate,
  simplifyConstants,
} from '../../src/transform/rules'

const p = variable('p')
const q = variable('q')
const r = variable('r')
const s = variable('s')

describe('reduction laws', () => {
  it('rewrite equivalences and implications', () => {
    expect(reduceEquivalence(iff(p, q))).toEqual([
      { law: 'reductionIff', isReversed: false, replacement: and(implies(p, q), implies(q, p)) },
    ])
    expect(reduceImplication(implies(p, q))).toEqual([
      { law: 'reductionImplies', isReversed: false, replacement: or(not(p), q) },
    ])
    expect(reduceEquivalence(p)).toEqual([])
    expect(reduceImplication(p)).toEqual([])
  })
})

describe('negation rules', () => {
  it('remove a double negation', () => {
    expect(removeDoubleNegation(not(not(p)))[0]?.replacement).toBe(p)
    expect(removeDoubleNegation(not(p))).toEqual([])
    expect(removeDoubleNegation(p)).toEqual([])
  })

  it('negate the constants', () => {
    expect(negateConstant(not(TRUE))[0]).toMatchObject({ law: 'notTrue', replacement: FALSE })
    expect(negateConstant(not(FALSE))[0]).toMatchObject({ law: 'notFalse', replacement: TRUE })
    expect(negateConstant(not(p))).toEqual([])
    expect(negateConstant(p)).toEqual([])
  })

  it('push a negation into every kind of compound', () => {
    expect(pushNegation(not(or(p, q)))[0]).toMatchObject({
      law: 'deMorganOr',
      replacement: and(not(p), not(q)),
    })
    expect(pushNegation(not(and(p, q)))[0]).toMatchObject({
      law: 'deMorganAnd',
      replacement: or(not(p), not(q)),
    })
    expect(pushNegation(not(implies(p, q)))[0]).toMatchObject({
      law: 'negatedImplication',
      replacement: and(p, not(q)),
    })
    expect(pushNegation(not(iff(p, q)))[0]).toMatchObject({
      law: 'negatedEquivalence',
      replacement: iff(p, not(q)),
    })
    expect(pushNegation(not(p))).toEqual([])
    expect(pushNegation(not(TRUE))).toEqual([])
    expect(pushNegation(not(not(p)))).toEqual([])
    expect(pushNegation(p)).toEqual([])
  })

  it('gather the negations of a whole chain under one', () => {
    expect(gatherNegation(and(not(p), not(q)))[0]).toEqual({
      law: 'deMorganOr',
      isReversed: true,
      replacement: not(or(p, q)),
    })
    expect(gatherNegation(or(not(p), not(q)))[0]).toMatchObject({
      law: 'deMorganAnd',
      replacement: not(and(p, q)),
    })
    expect(gatherNegation(and(r, not(p), q, not(q)))[0]).toMatchObject({
      law: 'deMorganOr',
      replacement: and(r, not(or(p, q)), q),
    })
    expect(gatherNegation(and(not(p), q))).toEqual([])
    expect(gatherNegation(not(p))).toEqual([])
  })
})

describe('laws for true and false', () => {
  it('apply inside implications', () => {
    expect(simplifyConstants(implies(FALSE, p))[0]?.law).toBe('fromFalse')
    expect(simplifyConstants(implies(p, TRUE))[0]?.law).toBe('toTrue')
    expect(simplifyConstants(implies(p, q))).toEqual([])
    expect(simplifyConstants(implies(TRUE, FALSE))).toEqual([])
  })

  it('absorb a chain into its dominant constant', () => {
    expect(simplifyConstants(and(p, FALSE))[0]).toMatchObject({
      law: 'andFalse',
      replacement: FALSE,
    })
    expect(simplifyConstants(or(p, TRUE))[0]).toMatchObject({ law: 'orTrue', replacement: TRUE })
  })

  it('drop a neutral constant from a chain', () => {
    expect(simplifyConstants(and(p, TRUE, q))[0]).toMatchObject({
      law: 'andTrue',
      replacement: and(p, q),
    })
    expect(simplifyConstants(or(FALSE, p))[0]).toMatchObject({ law: 'orFalse', replacement: p })
    expect(simplifyConstants(and(p, q))).toEqual([])
    expect(simplifyConstants(not(TRUE))).toEqual([])
  })
})

describe('idempotence', () => {
  it('drops a repeated operand, in any order', () => {
    expect(removeDuplicate(and(p, q, p))[0]).toMatchObject({
      law: 'idempotenceAnd',
      replacement: and(p, q),
    })
    expect(removeDuplicate(or(and(p, q), and(q, p)))[0]).toMatchObject({
      law: 'idempotenceOr',
      replacement: and(p, q),
    })
    expect(removeDuplicate(or(p, q))).toEqual([])
    expect(removeDuplicate(p)).toEqual([])
  })
})

describe('annihilation', () => {
  it('turns a formula and its negation into a constant', () => {
    expect(annihilate(and(p, q, not(p)))[0]).toMatchObject({
      law: 'contradiction',
      replacement: and(FALSE, q),
    })
    expect(annihilate(or(not(q), p, q))[0]).toMatchObject({
      law: 'excludedMiddle',
      replacement: or(TRUE, p),
    })
    expect(annihilate(implies(and(p, q), and(q, p)))[0]).toMatchObject({
      law: 'selfImplication',
      replacement: TRUE,
    })
    expect(annihilate(implies(p, q))).toEqual([])
    expect(annihilate(and(p, q))).toEqual([])
    expect(annihilate(p)).toEqual([])
  })
})

describe('absorption', () => {
  it('drops a term that contains another one', () => {
    expect(absorb(or(and(p, q, r), and(q, p)))[0]).toMatchObject({
      law: 'absorptionOr',
      replacement: and(q, p),
    })
    expect(absorb(and(p, or(p, q)))[0]).toMatchObject({ law: 'absorptionAnd', replacement: p })
    expect(absorb(or(p, and(q, r)))).toEqual([])
    expect(absorb(not(p))).toEqual([])
  })
})

describe('distributivity', () => {
  it('distributes a conjunction over a disjunction', () => {
    expect(distributeAnd(and(p, or(q, r)))[0]).toMatchObject({
      law: 'distributiveAnd',
      replacement: or(and(p, q), and(p, r)),
    })
    expect(distributeAnd(and(p, q))).toEqual([])
    expect(distributeAnd(or(p, q))).toEqual([])
  })

  it('distributes a disjunction over a conjunction', () => {
    expect(distributeOr(or(and(p, q), r))[0]).toMatchObject({
      law: 'distributiveOr',
      replacement: and(or(p, r), or(q, r)),
    })
    expect(distributeOr(or(p, q))).toEqual([])
    expect(distributeOr(and(p, q))).toEqual([])
  })

  it('factors out what two terms share, from right to left', () => {
    expect(factor(or(and(p, q), and(p, r), s))).toEqual([
      { law: 'distributiveAnd', isReversed: true, replacement: or(and(p, or(q, r)), s) },
    ])
    expect(factor(and(or(p, q), or(p, r)))[0]).toMatchObject({
      law: 'distributiveOr',
      replacement: or(p, and(q, r)),
    })
    expect(factor(or(and(p, q), p))).toEqual([])
    expect(factor(or(p, q))).toEqual([])
    expect(factor(not(p))).toEqual([])
  })

  it('factors implications that share a side', () => {
    expect(factorImplications(and(implies(p, r), implies(q, r)))[0]).toMatchObject({
      law: 'distributiveAntecedentOr',
      replacement: implies(or(p, q), r),
    })
    expect(factorImplications(or(implies(p, r), implies(q, r)))[0]).toMatchObject({
      law: 'distributiveAntecedentAnd',
      replacement: implies(and(p, q), r),
    })
    expect(factorImplications(and(implies(p, q), implies(p, r)))[0]).toMatchObject({
      law: 'distributiveConsequentAnd',
      replacement: implies(p, and(q, r)),
    })
    expect(factorImplications(or(implies(p, q), implies(p, r)))[0]).toMatchObject({
      law: 'distributiveConsequentOr',
      replacement: implies(p, or(q, r)),
    })
    expect(factorImplications(and(implies(p, q), r))).toEqual([])
    expect(factorImplications(and(implies(p, q), implies(r, s)))).toEqual([])
    expect(factorImplications(implies(p, q))).toEqual([])
  })
})
