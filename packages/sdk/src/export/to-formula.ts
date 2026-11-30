import {
  CONJUNCTION,
  type Connective,
  DISJUNCTION,
  EQUIVALENCE,
  IMPLICATION,
  NEGATION,
  type TreeNode,
} from '@nodable/engine'
import { SLOT_LABEL } from './labels'

export function formulaOf(node: TreeNode): string {
  switch (node.kind) {
    case 'leaf':
      return node.name
    case 'unary':
      return `(${NEGATION}${formulaOf(node.child)})`
    case 'binary':
      return `(${formulaOf(node.left)} ${node.symbol} ${formulaOf(node.right)})`
    case 'group':
      return `(${formulaOf(node.first)} ${SLOT_LABEL})`
    case 'slot':
      return SLOT_LABEL
  }
}

const PRECEDENCE: Record<Connective, number> = {
  [CONJUNCTION]: 3,
  [DISJUNCTION]: 3,
  [IMPLICATION]: 2,
  [EQUIVALENCE]: 1,
}

function isWrappedLeft(parent: Connective, child: TreeNode): boolean {
  return child.kind === 'binary' && PRECEDENCE[child.symbol] <= PRECEDENCE[parent]
}

function isWrappedRight(parent: Connective, child: TreeNode): boolean {
  if (child.kind !== 'binary') {
    return false
  }

  const own = PRECEDENCE[child.symbol]

  return own < PRECEDENCE[parent] || (own === PRECEDENCE[parent] && child.symbol !== parent)
}

function wrapped(text: string, isWrapped: boolean): string {
  return isWrapped ? `(${text})` : text
}

export function relaxedFormulaOf(node: TreeNode): string {
  switch (node.kind) {
    case 'leaf':
      return node.name
    case 'unary':
      return `${NEGATION}${wrapped(relaxedFormulaOf(node.child), node.child.kind === 'binary')}`
    case 'binary':
      return `${wrapped(relaxedFormulaOf(node.left), isWrappedLeft(node.symbol, node.left))} ${node.symbol} ${wrapped(relaxedFormulaOf(node.right), isWrappedRight(node.symbol, node.right))}`
    case 'group':
      return `(${relaxedFormulaOf(node.first)} ${SLOT_LABEL})`
    case 'slot':
      return SLOT_LABEL
  }
}

export function polishFormulaOf(node: TreeNode): string {
  switch (node.kind) {
    case 'leaf':
      return node.name
    case 'unary':
      return `${NEGATION} ${polishFormulaOf(node.child)}`
    case 'binary':
      return `${node.symbol} ${polishFormulaOf(node.left)} ${polishFormulaOf(node.right)}`
    case 'group':
      return `${polishFormulaOf(node.first)} ${SLOT_LABEL}`
    case 'slot':
      return SLOT_LABEL
  }
}
