<script lang="ts" module>
  export type IconName =
    | 'single'
    | 'gallery'
    | 'highlight'
    | 'add'
    | 'remove'
    | 'reset'
    | 'light'
    | 'dark'
    | 'system'
    | 'language'
    | 'clear'
    | 'transfer'
    | 'image'
    | 'code'
    | 'text'
    | 'copy'
    | 'upload'
    | 'download'
    | 'trash'
    | 'github'
    | 'interpret'
    | 'edit'
    | 'steps'
    | 'examples'
    | 'folder'
    | 'more'
    | 'search'
    | 'chevron'
    | 'check'
    | 'grip'
    | 'table'
    | 'transform'

  type Circle = { readonly cx: number; readonly cy: number; readonly r: number }

  type Shape = { readonly paths: readonly string[]; readonly circles: readonly Circle[] }

  const SHAPES: Record<IconName, Shape> = {
    single: {
      paths: ['M12 7v3', 'M12 10 7 15', 'M12 10l5 5'],
      circles: [
        { cx: 12, cy: 5, r: 2 },
        { cx: 6, cy: 17, r: 2 },
        { cx: 18, cy: 17, r: 2 },
      ],
    },
    gallery: {
      paths: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
      circles: [],
    },
    highlight: {
      paths: [
        'M12 3.5 13.7 8.3 18.5 10 13.7 11.7 12 16.5 10.3 11.7 5.5 10 10.3 8.3z',
        'M18 17l.8 2.2L21 20l-2.2.8L18 23l-.8-2.2L15 20l2.2-.8z',
      ],
      circles: [],
    },
    add: { paths: ['M12 5v14', 'M5 12h14'], circles: [] },
    remove: { paths: ['M5 12h14'], circles: [] },
    reset: { paths: ['M4 12a8 8 0 1 0 2.6-5.9L4 8.5', 'M4 4v5h5'], circles: [] },
    light: {
      paths: [
        'M12 3.5v-1.2',
        'M12 21.7v-1.2',
        'M3.5 12H2.3',
        'M21.7 12h-1.2',
        'M6 6 5.1 5.1',
        'M18.9 18.9 18 18',
        'M18 6l.9-.9',
        'M5.1 18.9 6 18',
      ],
      circles: [{ cx: 12, cy: 12, r: 4 }],
    },
    dark: { paths: ['M20.5 14.3A8.6 8.6 0 0 1 9.7 3.5a8.6 8.6 0 1 0 10.8 10.8z'], circles: [] },
    system: { paths: ['M3.5 5h17v11h-17z', 'M9 20h6', 'M12 16v4'], circles: [] },
    language: {
      paths: ['M3.2 12h17.6', 'M12 3.2a15 15 0 0 1 0 17.6', 'M12 3.2a15 15 0 0 0 0 17.6'],
      circles: [{ cx: 12, cy: 12, r: 8.8 }],
    },
    clear: { paths: ['M7 7l10 10', 'M17 7 7 17'], circles: [] },
    trash: {
      paths: ['M4.5 7h15', 'M10 11v6', 'M14 11v6', 'M6.5 7l1 12.5h9L17.5 7', 'M9.5 7V4.5h5V7'],
      circles: [],
    },
    image: {
      paths: ['M3.5 5.5h17v13h-17z', 'M4 16l4.5-4.5 3.5 3.5 3-3 5 5'],
      circles: [{ cx: 9, cy: 9.5, r: 1.4 }],
    },
    code: { paths: ['M9 7.5 4.5 12 9 16.5', 'M15 7.5 19.5 12 15 16.5'], circles: [] },
    text: { paths: ['M5 7.5h14', 'M5 12h14', 'M5 16.5h9'], circles: [] },
    copy: {
      paths: ['M9 9h10.5v10.5H9z', 'M15 6.5V4.5H4.5V15h2'],
      circles: [],
    },
    upload: { paths: ['M12 19.5v-15', 'M7 9.5l5-5 5 5'], circles: [] },
    download: { paths: ['M12 4.5v15', 'M7 14.5l5 5 5-5'], circles: [] },
    transfer: {
      paths: ['M8 20.5V4.5', 'M4 8.5 8 4.5l4 4', 'M16 3.5v16', 'M12 15.5l4 4 4-4'],
      circles: [],
    },
    interpret: {
      paths: ['M4 5h16v14H4z', 'M4 10h16', 'M10 5v14', 'M13 14.5l1.5 1.5 3-3'],
      circles: [],
    },
    steps: {
      paths: ['M9.5 6.5h10', 'M9.5 12h10', 'M9.5 17.5h10'],
      circles: [
        { cx: 5, cy: 6.5, r: 1.2 },
        { cx: 5, cy: 12, r: 1.2 },
        { cx: 5, cy: 17.5, r: 1.2 },
      ],
    },
    examples: { paths: ['M3.5 12.5l3 3 6-7', 'M15 9l6 6', 'M21 9l-6 6'], circles: [] },
    edit: {
      paths: ['M4.5 19.5h4l10-10-4-4-10 10z', 'M13 7l4 4'],
      circles: [],
    },
    folder: {
      paths: [
        'M3.5 6.5a1 1 0 0 1 1-1h5l2 2.5h8a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z',
      ],
      circles: [],
    },
    more: {
      paths: [],
      circles: [
        { cx: 6, cy: 12, r: 1.3 },
        { cx: 12, cy: 12, r: 1.3 },
        { cx: 18, cy: 12, r: 1.3 },
      ],
    },
    search: { paths: ['M15.5 15.5 20 20'], circles: [{ cx: 10.5, cy: 10.5, r: 6 }] },
    chevron: { paths: ['M9.5 6l6 6-6 6'], circles: [] },
    check: { paths: ['M5 12.5l4.5 4.5L19 7.5'], circles: [] },
    transform: {
      paths: ['M4 8h14', 'M14 4l4 4-4 4', 'M20 16H6', 'M10 12l-4 4 4 4'],
      circles: [],
    },
    table: {
      paths: ['M4 4.5h16v15H4z', 'M4 9.5h16', 'M4 14.5h16', 'M10 4.5v15'],
      circles: [],
    },
    grip: {
      paths: [],
      circles: [
        { cx: 9, cy: 6, r: 1.3 },
        { cx: 9, cy: 12, r: 1.3 },
        { cx: 9, cy: 18, r: 1.3 },
        { cx: 15, cy: 6, r: 1.3 },
        { cx: 15, cy: 12, r: 1.3 },
        { cx: 15, cy: 18, r: 1.3 },
      ],
    },
    github: {
      paths: [
        'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4',
        'M9 18c-4.51 2-5-2-7-2',
      ],
      circles: [],
    },
  }
</script>

<script lang="ts">
  type Props = {
    name: IconName
  }

  const { name }: Props = $props()

  const shape = $derived(SHAPES[name])
</script>

<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  {#each shape.paths as path (path)}
    <path d={path} />
  {/each}
  {#each shape.circles as circle (`${String(circle.cx)},${String(circle.cy)}`)}
    <circle cx={circle.cx} cy={circle.cy} r={circle.r} />
  {/each}
</svg>

<style>
  .icon {
    inline-size: 1.125rem;
    block-size: 1.125rem;
    fill: none;
    stroke: currentcolor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
