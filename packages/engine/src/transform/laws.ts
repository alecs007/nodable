export type LawFamily =
  | 'reduction'
  | 'distributive'
  | 'constants'
  | 'idempotence'
  | 'absorption'
  | 'annihilation'
  | 'negation'

export type Law = {
  readonly family: LawFamily
  readonly item: string
  readonly statement: string
}

export const LAWS = {
  reductionIff: { family: 'reduction', item: 'a', statement: '(F ↔ G) ~ (F → G) ∧ (G → F)' },
  reductionImplies: { family: 'reduction', item: 'b', statement: '(F → G) ~ ¬F ∨ G' },
  distributiveOr: {
    family: 'distributive',
    item: 'a',
    statement: 'F ∨ (G ∧ H) ~ (F ∨ G) ∧ (F ∨ H)',
  },
  distributiveAnd: {
    family: 'distributive',
    item: 'b',
    statement: 'F ∧ (G ∨ H) ~ (F ∧ G) ∨ (F ∧ H)',
  },
  distributiveAntecedentOr: {
    family: 'distributive',
    item: 'c',
    statement: '(F ∨ G) → H ~ (F → H) ∧ (G → H)',
  },
  distributiveAntecedentAnd: {
    family: 'distributive',
    item: 'd',
    statement: '(F ∧ G) → H ~ (F → H) ∨ (G → H)',
  },
  distributiveConsequentOr: {
    family: 'distributive',
    item: 'e',
    statement: 'F → (G ∨ H) ~ (F → G) ∨ (F → H)',
  },
  distributiveConsequentAnd: {
    family: 'distributive',
    item: 'f',
    statement: 'F → (G ∧ H) ~ (F → G) ∧ (F → H)',
  },
  notTrue: { family: 'constants', item: 'a', statement: '¬⊤ ~ ⊥' },
  notFalse: { family: 'constants', item: 'b', statement: '¬⊥ ~ ⊤' },
  orFalse: { family: 'constants', item: 'c', statement: 'F ∨ ⊥ ~ F' },
  andTrue: { family: 'constants', item: 'd', statement: 'F ∧ ⊤ ~ F' },
  orTrue: { family: 'constants', item: 'e', statement: 'F ∨ ⊤ ~ ⊤' },
  andFalse: { family: 'constants', item: 'f', statement: 'F ∧ ⊥ ~ ⊥' },
  fromFalse: { family: 'constants', item: 'g', statement: '⊥ → F ~ ⊤' },
  toTrue: { family: 'constants', item: 'h', statement: 'F → ⊤ ~ ⊤' },
  idempotenceAnd: { family: 'idempotence', item: 'a', statement: 'F ∧ F ~ F' },
  idempotenceOr: { family: 'idempotence', item: 'b', statement: 'F ∨ F ~ F' },
  absorptionOr: { family: 'absorption', item: 'a', statement: 'F ∨ (F ∧ G) ~ F' },
  absorptionAnd: { family: 'absorption', item: 'b', statement: 'F ∧ (F ∨ G) ~ F' },
  excludedMiddle: { family: 'annihilation', item: 'a', statement: 'F ∨ ¬F ~ ⊤' },
  contradiction: { family: 'annihilation', item: 'b', statement: 'F ∧ ¬F ~ ⊥' },
  selfImplication: { family: 'annihilation', item: 'c', statement: 'F → F ~ ⊤' },
  doubleNegation: { family: 'negation', item: 'a', statement: '¬(¬F) ~ F' },
  deMorganOr: { family: 'negation', item: 'b', statement: '¬(F ∨ G) ~ ¬F ∧ ¬G' },
  deMorganAnd: { family: 'negation', item: 'c', statement: '¬(F ∧ G) ~ ¬F ∨ ¬G' },
  negatedImplication: { family: 'negation', item: 'd', statement: '¬(F → G) ~ F ∧ ¬G' },
  negatedEquivalence: { family: 'negation', item: 'e', statement: '¬(F ↔ G) ~ F ↔ ¬G' },
} as const satisfies Record<string, Law>

export type LawId = keyof typeof LAWS

export const LAW_IDS = Object.keys(LAWS) as readonly LawId[]
