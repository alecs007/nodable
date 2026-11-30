import { type Derivation, type Step, firstStep } from './derivation'
import { type Expression, sizeOf } from './expression'
import {
  CLEANUP_RULES,
  NEGATION_RULES,
  type Rule,
  distributeAnd,
  distributeOr,
  reduceEquivalence,
  reduceImplication,
} from './rules'

export type NormalForm = 'negation' | 'disjunctive' | 'conjunctive'

export type NormalFormLimits = {
  readonly steps: number
  readonly size: number
}

export const NORMAL_FORM_LIMITS: NormalFormLimits = { steps: 400, size: 800 }

function phasesOf(form: NormalForm): readonly (readonly Rule[])[] {
  const negation = [[reduceEquivalence], [reduceImplication], NEGATION_RULES]

  switch (form) {
    case 'negation':
      return negation
    case 'disjunctive':
      return [...negation, [distributeAnd], CLEANUP_RULES]
    case 'conjunctive':
      return [...negation, [distributeOr], CLEANUP_RULES]
  }
}

export function normalForm(
  start: Expression,
  form: NormalForm,
  limits: NormalFormLimits = NORMAL_FORM_LIMITS,
): Derivation {
  const steps: Step[] = []
  let current = start

  for (const rules of phasesOf(form)) {
    for (
      let step = firstStep(current, rules);
      step !== undefined;
      step = firstStep(current, rules)
    ) {
      steps.push(step)
      current = step.result

      if (steps.length >= limits.steps || sizeOf(current) > limits.size) {
        return { start, steps, result: current, isComplete: false }
      }
    }
  }

  return { start, steps, result: current, isComplete: true }
}
