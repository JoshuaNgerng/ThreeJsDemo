
import type { LayoutName } from '../three/PeriodicTableScene';

const LAYOUTS: Record<LayoutName, string> = {
  table: 'Table',
  sphere: 'Sphere',
  helix: 'Helix',
  grid: 'Grid',
  pyramid: 'Pyramid',
};

const LAYOUT_OPTIONS = Object.entries(LAYOUTS).map(
  ([id, label]) => ({
    id: id as LayoutName,
    label,
  })
);
interface ControlsProps {
  active: LayoutName;
  onChange: (layout: LayoutName) => void;
}

export function Controls({ active, onChange }: ControlsProps) {
  return (
    <div className="controls">
      {LAYOUT_OPTIONS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          className={id === active ? 'active' : ''}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}