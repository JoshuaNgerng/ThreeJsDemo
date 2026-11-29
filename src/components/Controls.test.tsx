import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LAYOUT_NAMES, type LayoutName } from '../three/layoutNames';
import { Controls } from './Controls';

// Written out on purpose, so a changed label is noticed. The type makes TypeScript complain if
// a layout is missing, if a key is not a layout, or if a label is not its key in capitals.
const LABELS: { [K in LayoutName]: Uppercase<K> } = {
  table: 'TABLE',
  sphere: 'SPHERE',
  helix: 'HELIX',
  grid: 'GRID',
  pyramid: 'PYRAMID',
};

describe('Controls', () => {
  it('renders one capitalised button per layout, in order', () => {
    render(<Controls active="table" onChange={vi.fn()} />);

    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(
      LAYOUT_NAMES.map((name) => LABELS[name]),
    );
  });

  it.each(LAYOUT_NAMES)('marks only "%s" when it is the active layout', (active) => {
    render(<Controls active={active} onChange={vi.fn()} />);

    for (const name of LAYOUT_NAMES) {
      const button = screen.getByRole('button', { name: LABELS[name] });

      if (name === active) {
        expect(button).toHaveClass('active');
      } else {
        expect(button).not.toHaveClass('active');
      }
    }
  });

  it.each(LAYOUT_NAMES)('clicking %s calls onChange with that layout', async (name) => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Controls active="table" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: LABELS[name] }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(name);
  });
});
