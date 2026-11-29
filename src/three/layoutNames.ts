// The one place that lists the layouts. Everything else is derived from this list.
// To add a layout: add its name here, then TypeScript points at every place that needs it.
export const LAYOUT_NAMES = ['table', 'sphere', 'helix', 'grid', 'pyramid'] as const;

export type LayoutName = (typeof LAYOUT_NAMES)[number];

/** What a layout button shows: the layout name in capitals (e.g. 'HELIX'). */
export type LayoutLabel = Uppercase<LayoutName>;

export function layoutLabel(name: LayoutName): LayoutLabel {
  return name.toUpperCase() as LayoutLabel;
}
