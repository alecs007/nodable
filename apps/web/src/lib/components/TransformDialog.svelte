<script lang="ts">
  import {
    type Derivation,
    type Expression,
    type LawId,
    type Session,
    type Transformation,
    LAWS,
    getTree,
    hasConstant,
    polishFormulaOf,
    printExpression,
    relaxedFormulaOf,
    strictFormulaOf,
    transformSession,
  } from '@nodable/sdk'
  import { SvelteSet } from 'svelte/reactivity'
  import type { MessageKey } from '../i18n/messages'
  import { locale } from '../state/locale.svelte'
  import Icon from './Icon.svelte'
  import Modal from './Modal.svelte'

  type Props = {
    session: Session
    onreplace: (formula: string) => void
    onadd: (formula: string, label: string) => void
    onclose: () => void
  }

  const { session, onreplace, onadd, onclose }: Props = $props()

  type Tab = Transformation | 'relaxed'

  const TABS: readonly { readonly id: Tab; readonly labelKey: MessageKey }[] = [
    { id: 'simplify', labelKey: 'transform.simplify' },
    { id: 'negation', labelKey: 'transform.negation' },
    { id: 'disjunctive', labelKey: 'transform.disjunctive' },
    { id: 'conjunctive', labelKey: 'transform.conjunctive' },
    { id: 'relaxed', labelKey: 'transform.relaxed' },
  ]

  const NAME_KEYS: Record<LawId, MessageKey> = {
    reductionIff: 'law.reduction',
    reductionImplies: 'law.reduction',
    distributiveOr: 'law.distributive',
    distributiveAnd: 'law.distributive',
    distributiveAntecedentOr: 'law.distributive',
    distributiveAntecedentAnd: 'law.distributive',
    distributiveConsequentOr: 'law.distributive',
    distributiveConsequentAnd: 'law.distributive',
    notTrue: 'law.constants',
    notFalse: 'law.constants',
    orFalse: 'law.constants',
    andTrue: 'law.constants',
    orTrue: 'law.constants',
    andFalse: 'law.constants',
    fromFalse: 'law.constants',
    toTrue: 'law.constants',
    idempotenceAnd: 'law.idempotence',
    idempotenceOr: 'law.idempotence',
    absorptionOr: 'law.absorption',
    absorptionAnd: 'law.absorption',
    excludedMiddle: 'law.annihilation',
    contradiction: 'law.annihilation',
    selfImplication: 'law.annihilation',
    doubleNegation: 'law.doublenegation',
    deMorganOr: 'law.demorgan',
    deMorganAnd: 'law.demorgan',
    negatedImplication: 'law.negation',
    negatedEquivalence: 'law.negation',
  }

  function statementOf(law: LawId, isReversed: boolean): string {
    const statement = LAWS[law].statement

    return isReversed ? statement.split(' ~ ').reverse().join(' ~ ') : statement
  }

  const COPIED_FOR = 1600

  let tab = $state<Tab>('simplify')
  const copied = new SvelteSet<string>()

  const tree = $derived(getTree(session).root)
  const derivation = $derived(tab === 'relaxed' ? undefined : transformSession(session, tab))
  const tabLabel = $derived(
    locale.t(TABS.find((entry) => entry.id === tab)?.labelKey ?? 'transform.simplify'),
  )

  function isConstant(expression: Expression, value: boolean): boolean {
    return expression.kind === 'constant' && expression.value === value
  }

  function noteOf(found: Derivation, transformation: Transformation): MessageKey | undefined {
    if (isConstant(found.result, true)) {
      return 'transform.valid'
    }

    if (isConstant(found.result, false)) {
      return 'transform.unsatisfiable'
    }

    if (!found.isComplete && transformation !== 'simplify') {
      return 'transform.toolarge'
    }

    if (found.steps.length === 0) {
      return transformation === 'simplify'
        ? 'transform.unchanged.simplify'
        : 'transform.unchanged.form'
    }

    return undefined
  }

  async function copy(id: string, text: string): Promise<void> {
    await navigator.clipboard.writeText(text)
    copied.add(id)
    window.setTimeout(() => {
      copied.delete(id)
    }, COPIED_FOR)
  }
</script>

{#snippet marked(expression: Expression, focus: readonly number[] | undefined)}
  {@const printed = printExpression(expression, focus)}
  {#if printed.focus === undefined}
    <code class="formula">{printed.text}</code>
  {:else}
    <code class="formula"
      >{printed.text.slice(0, printed.focus[0])}<mark
        >{printed.text.slice(printed.focus[0], printed.focus[1])}</mark
      >{printed.text.slice(printed.focus[1])}</code
    >
  {/if}
{/snippet}

{#snippet copyButton(id: string, text: string)}
  <button
    type="button"
    class="copy"
    class:done={copied.has(id)}
    title={locale.t(copied.has(id) ? 'transform.copied' : 'transform.copy')}
    aria-label={locale.t(copied.has(id) ? 'transform.copied' : 'transform.copy')}
    onclick={() => {
      void copy(id, text)
    }}
  >
    <Icon name={copied.has(id) ? 'check' : 'copy'} />
  </button>
{/snippet}

{#snippet shown(text: string, id: string)}
  <div class="shown">
    <code class="formula big">{text}</code>
    {@render copyButton(id, text)}
  </div>
{/snippet}

<Modal title={locale.t('transform.title')} isWide isTall {onclose}>
  {#snippet children(dismiss: () => void)}
    <div class="tabs" role="tablist" aria-label={locale.t('transform.title')}>
      {#each TABS as entry (entry.id)}
        <button
          type="button"
          role="tab"
          class="tab"
          aria-selected={tab === entry.id}
          onclick={() => {
            tab = entry.id
          }}
        >
          {locale.t(entry.labelKey)}
        </button>
      {/each}
    </div>

    {#if tab === 'relaxed'}
      <section class="block">
        <h3 class="label">{locale.t('transform.relaxedlabel')}</h3>
        {@render shown(relaxedFormulaOf(tree), 'relaxed')}
      </section>
      <section class="block">
        <h3 class="label">{locale.t('transform.polish')}</h3>
        {@render shown(polishFormulaOf(tree), 'polish')}
      </section>
    {:else if derivation !== undefined}
      {@const note = noteOf(derivation, tab)}
      {@const strict = strictFormulaOf(derivation.result)}
      {@const isLoadable = derivation.steps.length > 0 && !hasConstant(derivation.result)}
      <section class="block result">
        <h3 class="label">{locale.t('transform.result')}</h3>
        {@render shown(printExpression(derivation.result).text, 'result')}
        {#if note !== undefined}
          <p class="note">{locale.t(note)}</p>
        {/if}
        <div class="actions">
          <button
            type="button"
            class="chip primary"
            disabled={!isLoadable}
            title={hasConstant(derivation.result) ? locale.t('transform.constant') : undefined}
            onclick={() => {
              onreplace(strict)
              dismiss()
            }}
          >
            <Icon name="check" />{locale.t('transform.replace')}
          </button>
          <button
            type="button"
            class="chip"
            disabled={!isLoadable}
            title={hasConstant(derivation.result) ? locale.t('transform.constant') : undefined}
            onclick={() => {
              onadd(strict, tabLabel)
              dismiss()
            }}
          >
            <Icon name="add" />{locale.t('transform.add')}
          </button>
        </div>
      </section>

      {#if derivation.steps.length > 0}
        <section class="block">
          <h3 class="label">
            {locale.t('transform.steps')} <span class="count">{derivation.steps.length}</span>
          </h3>
          <ol class="steps">
            <li class="step">
              <span class="number">0</span>
              <div class="body">
                <span class="law">{locale.t('transform.start')}</span>
                {@render marked(derivation.start, undefined)}
              </div>
            </li>
            {#each derivation.steps as step, index (index)}
              <li class="step">
                <span class="number">{index + 1}</span>
                <div class="body">
                  <span class="law">{locale.t(NAME_KEYS[step.law])}</span>
                  <span class="statement">{statementOf(step.law, step.isReversed)}</span>
                  {@render marked(step.result, step.focus)}
                </div>
              </li>
            {/each}
          </ol>
        </section>
      {/if}
    {/if}
  {/snippet}
</Modal>

<style>
  .tabs {
    display: flex;
    gap: var(--space-1);
    margin-inline: calc(-1 * var(--space-1));
    padding: var(--space-1);
    overflow-x: auto;
    border-radius: var(--radius-pill);
    background: var(--color-surface-sunken);
    scrollbar-width: none;
  }

  .tabs::-webkit-scrollbar {
    display: none;
  }

  .tab {
    flex: 1 0 auto;
    block-size: 2.25rem;
    padding-inline: var(--space-3);
    border: none;
    border-radius: var(--radius-pill);
    background: transparent;
    color: var(--color-text-muted);
    font-family: var(--font-sans);
    font-size: 0.875rem;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition:
      background var(--duration-short) var(--ease),
      color var(--duration-short) var(--ease);
  }

  .tab[aria-selected='true'] {
    background: var(--color-surface-raised);
    box-shadow: 0 1px 3px rgb(8 12 18 / 12%);
    color: var(--color-accent);
  }

  .block {
    display: grid;
    gap: var(--space-2);
  }

  .result {
    padding: var(--space-3);
    border-radius: var(--radius-3);
    background: var(--color-surface-sunken);
  }

  .label {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 0.8125rem;
    font-weight: 600;
  }

  .count {
    padding: 0.0625rem var(--space-2);
    border-radius: var(--radius-pill);
    background: var(--color-surface-sunken);
    font-size: 0.75rem;
  }

  .formula {
    color: var(--color-text);
    font-family: var(--font-mono);
    font-size: 0.9375rem;
    overflow-wrap: anywhere;
  }

  .formula.big {
    font-size: 1.1875rem;
    font-weight: 600;
    line-height: 1.4;
  }

  .shown {
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
    justify-content: space-between;
  }

  .copy {
    display: grid;
    flex: none;
    place-items: center;
    inline-size: 2rem;
    block-size: 2rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
    transition:
      background var(--duration-short) var(--ease),
      color var(--duration-short) var(--ease);
  }

  .copy.done {
    color: var(--color-true);
  }

  @media (hover: hover) {
    .copy:hover {
      background: var(--color-surface-raised);
      color: var(--color-text);
    }
  }

  mark {
    padding: 0 0.125rem;
    border-radius: 0.25rem;
    background: color-mix(in srgb, var(--color-accent) 18%, transparent);
    color: inherit;
  }

  .note {
    margin: 0;
    color: var(--color-text);
    font-size: 0.875rem;
    font-weight: 600;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .chip {
    display: inline-flex;
    gap: 0.25rem;
    align-items: center;
    block-size: 1.75rem;
    padding-inline: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-pill);
    background: transparent;
    color: var(--color-text-muted);
    font-family: var(--font-sans);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    transition:
      border-color var(--duration-short) var(--ease),
      color var(--duration-short) var(--ease),
      opacity var(--duration-short) var(--ease);
  }

  .chip :global(.icon) {
    inline-size: 0.875rem;
    block-size: 0.875rem;
  }

  .chip.primary {
    border-color: color-mix(in srgb, var(--color-accent) 45%, transparent);
    color: var(--color-accent);
  }

  .chip:disabled {
    opacity: 0.45;
    cursor: default;
  }

  @media (hover: hover) {
    .chip:hover:not(:disabled) {
      border-color: var(--color-accent);
      color: var(--color-accent);
    }
  }

  .steps {
    display: grid;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .step {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr);
    gap: var(--space-2);
    align-items: start;
    padding: var(--space-2);
    border-radius: var(--radius-2);
  }

  .step:nth-child(even) {
    background: var(--color-surface-sunken);
  }

  .number {
    display: grid;
    place-items: center;
    inline-size: 1.75rem;
    block-size: 1.75rem;
    border-radius: 50%;
    background: var(--color-surface-raised);
    box-shadow: inset 0 0 0 1px var(--color-border);
    color: var(--color-text-muted);
    font-size: 0.75rem;
    font-weight: 600;
  }

  .body {
    display: grid;
    gap: 0.125rem;
    min-inline-size: 0;
  }

  .law {
    color: var(--color-text);
    font-size: 0.875rem;
    font-weight: 600;
  }

  .statement {
    color: var(--color-text-muted);
    font-family: var(--font-mono);
    font-size: 0.8125rem;
  }

  @media (width <= 30rem) {
    .tabs {
      flex-wrap: wrap;
      overflow-x: visible;
      border-radius: var(--radius-3);
    }

    .tab {
      block-size: 2rem;
      padding-inline: var(--space-2);
      font-size: 0.8125rem;
    }
  }
</style>
