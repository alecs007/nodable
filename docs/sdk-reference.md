# SDK Reference

`@nodable/sdk` is the only module the web app imports from. It wraps `@nodable/engine` in a small,
stable API and owns sessions, layout, exporters and workspaces.

Everything is immutable: a function that changes a session returns a new session and never mutates
its arguments. Nothing in the SDK throws for invalid user data; failures come back as diagnostics.

```ts
import { createSession, getTree, layoutTree, updateInput } from '@nodable/sdk'
```

## Sessions

A session is one formula: its input text, the analysis the engine produced from it, the layout
offsets of its nodes and the truth values chosen for its variables.

```ts
type Session = {
  readonly id: SessionId
  readonly name: string
  readonly input: string
  readonly analysis: Analysis
  readonly offsets: NodeOffsets
  readonly interpretation: Interpretation
}
```

### `createSession(input?: string, name?: string): Session`

Creates a session with a fresh identifier and analyzes the input. Both arguments default to the
empty string; a session without a name is listed by its formula.

```ts
const session = createSession('((¬p) ∨ q)')
```

### `renameSession(session: Session, name: string): Session`

Returns a session with a new name. The formula and the identifier are untouched.

### `restoreSession(id, input, offsets, name?, interpretation?): Session`

Rebuilds a session that was stored earlier. The analysis is recomputed from the input, so only the
identifier, the input, the offsets and the interpretation need to be persisted.

### `updateInput(session: Session, input: string): Session`

Re-analyzes the formula and returns a new session, keeping the identifier and the offsets. Returns
the same session object when the input did not change, so the interface can skip a re-render.

### `normalizeInput(session: Session): Session`

Replaces every ASCII alias in the input with its canonical symbol, for example `->` with `→`.

### `getTree(session: Session): TreeSnapshot`

Returns everything needed to draw the tree.

```ts
type TreeSnapshot = {
  readonly root: TreeNode
  readonly cursor: Cursor
  readonly offsets: NodeOffsets
  readonly isComplete: boolean
}
```

### `getSteps(session: Session): readonly BuildStep[]`

Returns the ordered build steps. The first step is the initial state with no token; each later step
holds the tree, the cursor and the number of open parentheses after one more token was applied.

### `getStep(session: Session, index: number): BuildStep | undefined`

Returns one step, or `undefined` when the index is out of range.

### `getStepTree(session: Session, index: number): TreeSnapshot | undefined`

Returns the snapshot of one step, for replaying the build.

### `getDiagnostics(session: Session): readonly Diagnostic[]`

Returns the diagnostics of the current input: at most one error, or the `NDB007` warning when the
formula is merely incomplete. See [notation.md](notation.md) for the codes.

### `getAllowedNext(session: Session): readonly TokenKind[]`

Returns the token kinds that may be typed next, for highlighting toolbar buttons and showing a hint.

### `moveNode(session: Session, nodeId: NodeId, offset: Point): Session`

Stores a layout offset for one node, in pixels, relative to its computed position. An offset of
`{ x: 0, y: 0 }` removes the stored entry.

### `resetOffsets(session: Session): Session`

Removes every offset, putting all nodes back where the layout places them.

The web app keeps every tree symmetric and never moves a node, so its sessions carry no offsets.
These two functions are here for callers that want to place nodes themselves.

## Interpretations

An interpretation gives each variable a truth value. It belongs to the session, is kept when the
formula changes and is saved with the workspace.

```ts
type TruthValue = boolean
type Interpretation = Readonly<Record<string, TruthValue>>
```

### `getVariables(session: Session): readonly string[]`

The variables of the formula, each listed once, in the order they first appear.

### `assignVariable(session: Session, name: string, value: TruthValue | undefined): Session`

Sets the truth value of one variable. `undefined` removes the value.

### `setInterpretation(session: Session, interpretation: Interpretation): Session`

Replaces every value at once, for example with a model found by `classifySession`.

### `clearInterpretation(session: Session): Session`

Removes every value.

### `evaluateSession(session: Session): Evaluation`

Evaluates the tree of the formula under the interpretation of the session.

```ts
type Evaluation = {
  readonly value: TruthValue | undefined
  readonly steps: readonly EvaluationStep[]
  readonly values: Readonly<Record<NodeId, TruthValue>>
}

type EvaluationStep = {
  readonly node: TreeNode
  readonly operands: readonly (TruthValue | undefined)[]
  readonly value: TruthValue | undefined
}
```

`steps` holds one entry per node, children before their parent, so the last step is the root.
`operands` are the values of the children the node was computed from. A node whose value depends on
a variable without a value, or that is still a slot or an undecided group, has no value and is
missing from `values`. `value` is the value of the whole formula.

### `classifySession(session: Session): Classification | undefined`

Checks the formula under every interpretation of its variables.

```ts
type Satisfiability = 'valid' | 'satisfiable' | 'unsatisfiable'

type Classification = {
  readonly kind: Satisfiability
  readonly models: number
  readonly interpretations: number
  readonly model: Interpretation | undefined
  readonly countermodel: Interpretation | undefined
}
```

`models` counts the interpretations that make the formula true, out of `interpretations`.
`model` and `countermodel` are the first interpretation, in truth-table order starting with every
variable true, that makes the formula true and false. An unfinished formula, or one with more than
`MAX_CLASSIFIED_VARIABLES` (16) variables, has no classification.

### `tabulateSession(session: Session): TruthTable | undefined`

Builds the truth table of the formula.

```ts
type TruthTableRow = {
  readonly interpretation: Interpretation
  readonly values: readonly TruthValue[]
}

type TruthTable = {
  readonly variables: readonly string[]
  readonly columns: readonly TreeNode[]
  readonly rows: readonly TruthTableRow[]
}
```

`variables` are listed in order of first appearance. `columns` holds each distinct subformula in
the order it is computed, the whole formula last, and `values` in each row follows the same order.
Rows come in truth-table order, starting with every variable true. An unfinished formula, or one
with more than `MAX_TABLE_VARIABLES` (8) variables, has no table.

### `valueOfVariable(interpretation: Interpretation, name: string): TruthValue | undefined`

Reads one value. Names that only exist on the object prototype, such as `constructor`, have none.

### `transformSession(session: Session, transformation: Transformation): Derivation | undefined`

```ts
type Transformation = 'simplify' | 'negation' | 'disjunctive' | 'conjunctive'

type Step = {
  readonly law: LawId
  readonly isReversed: boolean
  readonly result: Expression
  readonly focus: readonly number[]
}

type Derivation = {
  readonly start: Expression
  readonly steps: readonly Step[]
  readonly result: Expression
  readonly isComplete: boolean
}
```

Rewrites a complete formula with the catalog of equivalences and returns every step. `law` names
the law in `LAWS`, which holds its family, its letter in the catalog and its statement, and
`isReversed` marks a law applied from right to left. `focus` is the path, in `result`, of the
subformula the step changed. `isComplete` is false when a normal form grew past its limits or the
simplification stopped searching. An unfinished formula has no derivation.

An `Expression` keeps conjunctions and disjunctions as chains and allows the constants `⊤` and `⊥`.
`printExpression(expression, focus?)` writes it with the precedence of the course and returns the
range of `focus` in the text, `strictFormulaOf(expression)` writes it fully bracketed for the
formula field, and `hasConstant(expression)` tells whether it holds `⊤` or `⊥`.
`expressionOfSession(session)` returns the expression of a complete formula.

### `relaxedFormulaOf(node: TreeNode): string` and `polishFormulaOf(node: TreeNode): string`

Write a tree without the parentheses the precedence makes redundant, and in Polish notation. The
relaxed text keeps the parentheses wherever `∧` and `∨` meet and around a left operand of the same
level, so it reads back to the same tree.

### `formulaOf(node: TreeNode): string`

Writes a node as a fully parenthesized formula with canonical spacing, for example
`((¬p) ∨ (q → r))`, which is how the interface names each subformula of an evaluation.

## Layout

Layout is pure geometry and lives in the SDK, so the web app and the SVG exporter place nodes the
same way. The web app renders the result as Svelte SVG; it does not compute positions itself.

### `layoutTree(snapshot: TreeSnapshot, options?: LayoutOptions): TreeLayout`

```ts
type TreeLayout = {
  readonly nodes: readonly LayoutNode[]
  readonly edges: readonly LayoutEdge[]
  readonly cursor: LayoutCursor
  readonly width: number
  readonly height: number
  readonly options: LayoutOptions
}
```

Nodes come back in document order, each with its center point and depth. Edges connect a parent
center to a child center, clipped to the edge of each box. The cursor carries the point the arrow
should mark and whether it sits above the root, which means the formula is complete. `width` and
`height` are the size of the whole drawing including padding.

Positions are anchored on the layout computed without offsets, so an offset moves one node and
leaves every other node where it was, and the reported size never shrinks below the untouched
layout.

`LayoutOptions` sets `nodeWidth`, `nodeHeight`, `horizontalGap`, `verticalGap` and `padding`;
`DEFAULT_LAYOUT_OPTIONS` holds the values used by the interface and the exporters.

## Variants

### `pendingVariants(snapshot: TreeSnapshot): readonly FormulaVariant[]`

While a group is waiting for its arity, this returns the shapes the tree can still take, each one a
full snapshot with the working node already expanded.

```ts
type FormulaVariant = {
  readonly kind: 'double' | 'single'
  readonly snapshot: TreeSnapshot
  readonly pending: readonly NodeId[]
}
```

A group whose first operand is already filled can only become a double node, so every returned
variant settles it into one. Only the innermost group, the one whose first operand is still an
empty slot, can go either way, and it is what produces the two shapes.

So the list holds two variants while a group is undecided, one variant when every open group
already has its first operand, and nothing at all when no group is open. In the single variant the
cursor moves onto the group itself, because that is where the negation is written. `pending` names
the open groups, whose symbol is not known yet, so the caller draws those boxes empty.

## Exporters

### `exportSession`

```ts
exportSession(
  session: Session,
  format: ExportFormat,
  options?: LayoutOptions,
  captions?: ExportCaptions,
): ExportResult
```

`ExportFormat` is `'svg' | 'png' | 'json' | 'latex' | 'text'`. `captions` carries the titles of the
variant panels, so no interface text lives in the SDK:

```ts
type ExportCaptions = {
  readonly variants: readonly string[]
}
```

Text-based formats return the content directly:

```ts
type TextExportResult = {
  readonly kind: 'text'
  readonly format: 'svg' | 'json' | 'latex' | 'text'
  readonly fileName: string
  readonly mimeType: string
  readonly content: string
}
```

PNG is different, because rasterizing needs a canvas and the SDK stays free of browser APIs. The SDK
returns the markup and the pixel size, and the web app draws it:

```ts
type RasterExportResult = {
  readonly kind: 'raster'
  readonly format: 'png'
  readonly fileName: string
  readonly mimeType: 'image/png'
  readonly svg: string
  readonly width: number
  readonly height: number
}
```

| Format  | Output                                                                   |
| ------- | ------------------------------------------------------------------------ |
| `svg`   | A standalone SVG document with its styles inlined                        |
| `png`   | The same markup plus the pixel size, for the interface to rasterize      |
| `json`  | A workspace holding this one session, readable by `deserializeWorkspace` |
| `latex` | A `forest` environment for the LaTeX `forest` package                    |
| `text`  | An indented tree drawn with box characters                               |

The file name comes from the name of the session, reduced to a slug, and falls back to
`nodable-tree` when the session has no name.

An image export reproduces what the workspace shows: the formula as a heading, and one panel per
variant while a group is undecided. `toSvg(panels, title)` and `drawSvg(panels, title)` build that
document from one or more laid out panels, and `drawSvg` also reports its pixel size.
`toLatex(root)` and `toText(root)` are exported for callers that only need the markup.

### `exportTruthTable(session, format, letters?): TextExportResult | undefined`

```ts
type TableFormat = 'table-latex' | 'table-csv' | 'table-markdown'

type TableLetters = {
  readonly true: string
  readonly false: string
}
```

Writes the truth table of the session. `letters` defaults to `T` and `F`.

| Format           | Output                                                                       |
| ---------------- | ---------------------------------------------------------------------------- |
| `table-latex`    | A `tabular` environment with a rule between the variables and the formulas   |
| `table-csv`      | Comma-separated values with a byte order mark, so spreadsheets read the text |
| `table-markdown` | A Markdown table with aligned columns                                        |

The file is named after the session with a `-table` suffix. A session without a table returns
`undefined`. `toTableLatex`, `toTableCsv` and `toTableMarkdown` take a `TruthTable` directly, and
`latexFormulaOf(node)` writes a single formula with LaTeX commands.

### `nodeLabel(node: TreeNode): string`

The label shown on a node: the variable name, the connective symbol, `□` for an empty slot or `( )`
for a group whose arity is still pending.

## Workspaces

```ts
type FolderId = string

const FOLDER_COLORS = ['blue', 'green', 'amber', 'red', 'purple', 'teal'] as const

type FolderColor = (typeof FOLDER_COLORS)[number]

type Folder = {
  readonly id: FolderId
  readonly name: string
  readonly color: FolderColor
}

type Placements = Readonly<Record<SessionId, FolderId>>

type Workspace = {
  readonly version: number
  readonly name: string
  readonly activeId: SessionId
  readonly sessions: readonly Session[]
  readonly folders: readonly Folder[]
  readonly placements: Placements
}
```

A formula with no entry in `placements` sits outside every folder.

### `createWorkspace(name?, sessions?, activeId?, folders?, placements?): Workspace`

Creates a workspace. Without sessions it starts with a single empty one, and without an active
identifier the first session is the active one. Folders and placements default to none.

### `addSession`, `removeSession`, `replaceSession`

```ts
addSession(workspace: Workspace, session: Session, folderId?: FolderId): Workspace
removeSession(workspace: Workspace, id: SessionId): Workspace
replaceSession(workspace: Workspace, session: Session): Workspace
```

Each returns a new workspace. `replaceSession` matches on the session identifier. `addSession`
places the new session in the folder when one is given, and `removeSession` forgets its placement.

### `duplicateSession(workspace: Workspace, id: SessionId): Workspace`

Inserts a copy of the session right after it, with a new identifier, in the same folder, and makes
the copy active. An unknown identifier returns the workspace unchanged.

### Folders

```ts
createFolder(name: string, color?: FolderColor): Folder
addFolder(workspace: Workspace, folder: Folder): Workspace
renameFolder(workspace: Workspace, id: FolderId, name: string): Workspace
recolorFolder(workspace: Workspace, id: FolderId, color: FolderColor): Workspace
removeFolder(workspace: Workspace, id: FolderId): Workspace
placeSession(workspace: Workspace, id: SessionId, folderId: FolderId | undefined): Workspace
folderOf(workspace: Workspace, id: SessionId): FolderId | undefined
```

A folder is blue unless a color is given, and `addFolder` puts the new folder first.
`removeFolder` removes the folder together with its formulas; when the active formula was among
them the first remaining one becomes active, and when none remain the active identifier is empty.
`placeSession` with `undefined`, or with a folder that does not exist, takes the session out of any
folder.

### `serializeWorkspace(workspace: Workspace): string`

Writes the workspace as indented JSON. Only the identifier, the name, the input, the offsets, the
interpretation and the folder of each session are stored, together with the folders and the
identifier of the active one; the analysis is rebuilt on load.

### `deserializeWorkspace(data: string): Result<Workspace, Diagnostic>`

Reads a workspace back. Malformed JSON, a missing `sessions` array or a session without an
identifier or an input all return `NDB008`. An active identifier that names no stored session falls
back to the first one. Offsets that are not points and interpretation entries that are not booleans
are dropped rather than failing the whole load, and a session stored without an interpretation
starts with none. A workspace saved before folders existed loads with none, malformed folders are
skipped, a folder with an unknown color turns blue, and a session that names a folder that is not
stored stays outside every folder.

```ts
const result = deserializeWorkspace(data)

if (result.ok) {
  use(result.value)
} else {
  report(result.error)
}
```

## Storage

The SDK never touches IndexedDB or `localStorage`. The web app provides an adapter.

```ts
type StorageAdapter = {
  readonly read: () => Promise<string | undefined>
  readonly write: (data: string) => Promise<void>
  readonly clear: () => Promise<void>
}
```

### `saveWorkspace(adapter: StorageAdapter, workspace: Workspace): Promise<void>`

Serializes the workspace and writes it through the adapter.

### `loadWorkspace(adapter: StorageAdapter): Promise<Result<Workspace | undefined, Diagnostic>>`

Reads and deserializes. A successful result with `undefined` means nothing was stored yet.

### `clearWorkspace(adapter: StorageAdapter): Promise<void>`

Clears whatever the adapter holds.

## Result

```ts
type Result<TValue, TError> =
  { readonly ok: true; readonly value: TValue } | { readonly ok: false; readonly error: TError }
```

`ok(value)` and `fail(error)` build the two cases.

## Re-exported engine types

For convenience the SDK re-exports the engine types the interface needs, so the app never imports
`@nodable/engine` directly: `Analysis`, `BuildStep`, `Cursor`, `Diagnostic`, `DiagnosticCode`,
`DiagnosticMessageKey`, `DiagnosticSeverity`, `Classification`, `Satisfiability`, `Evaluation`, `EvaluationStep`, `Interpretation`,
`NodeId`, `NodeKind`, `Token`, `TokenKind`, `TreeNode` and its variants, `TruthValue`, the canonical symbols, `childrenOf`, `collectNodes`, `isNodeComplete`,
`leavesOf`, `normalizeFormula` and `valueOfVariable`.
