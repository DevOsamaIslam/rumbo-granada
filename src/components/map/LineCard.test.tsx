// The map LineCard identifies the selected line and offers the cancel action
// that clears the line filter — mirrors StopCard.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { LineCard } from './LineCard.native';

describe('LineCard', () => {
  it('renders the line name', async () => {
    await render(<LineCard lineName='33' onClose={() => {}} />);

    expect(screen.getByText('33')).toBeOnTheScreen();
  });

  it('offers a cancel control that resets the map', async () => {
    const onClose = vi.fn();
    await render(<LineCard lineName='33' onClose={onClose} />);

    const cancel = screen.getByLabelText('Cerrar tarjeta de línea');
    expect(cancel).toBeOnTheScreen();

    await fireEvent.press(cancel);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});