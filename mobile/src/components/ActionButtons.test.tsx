import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ActionButtons } from './ActionButtons';

// jsdom throws NotFoundError on synthetic fireEvent.pointerDown without real browser pointer table
Element.prototype.setPointerCapture = () => {};

describe('ActionButtons multi-touch', () => {
  it('supports simultaneous button presses and releases cleanly', () => {
    const onChange = vi.fn();
    render(<ActionButtons scale={1} hapticsEnabled={false} onChange={onChange} />);

    const btnA = screen.getByLabelText('Button A');
    const btnX = screen.getByLabelText('Button X');

    fireEvent.pointerDown(btnA, { pointerId: 1 });
    expect(onChange).toHaveBeenLastCalledWith(1); // A = 1

    fireEvent.pointerDown(btnX, { pointerId: 2 });
    expect(onChange).toHaveBeenLastCalledWith(5); // A (1) | X (4) = 5

    fireEvent.pointerUp(btnA, { pointerId: 1 });
    expect(onChange).toHaveBeenLastCalledWith(4); // only X remains

    fireEvent.pointerCancel(btnX, { pointerId: 2 });
    expect(onChange).toHaveBeenLastCalledWith(0); // all released
  });
});
