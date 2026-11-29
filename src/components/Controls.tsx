import { LAYOUT_NAMES, layoutLabel, type LayoutName } from '../three/layoutNames';

interface ControlsProps {
  active: LayoutName;
  onChange: (layout: LayoutName) => void;
}

export function Controls({ active, onChange }: ControlsProps) {
  return (
    <div className="controls">
      {LAYOUT_NAMES.map((name) => (
        <button
          key={name}
          type="button"
          className={name === active ? 'active' : ''}
          onClick={() => onChange(name)}
        >
          {layoutLabel(name)}
        </button>
      ))}
    </div>
  );
}
