import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import i18n from '@/i18n';
import { ArrivalRow, formatArrivalMinutes } from './ArrivalRow';
import type { Arrival } from '@/types/api';

const t = i18n.t.bind(i18n);

const makeArrival = (overrides: Partial<Arrival> = {}): Arrival => ({
  lineCode: '33',
  destination: 'CENES DE LA VEGA - ESTACIÓN AUTOBUSES',
  minutes: 4,
  scheduledTime: '14:47',
  isRealTime: true,
  ...overrides,
});

describe('formatArrivalMinutes', () => {
  it('shows "Ahora" for arriving now', () => {
    expect(formatArrivalMinutes(0, t)).toBe('Ahora');
    expect(formatArrivalMinutes(-3, t)).toBe('Ahora');
  });

  it('formats minutes and hours', () => {
    expect(formatArrivalMinutes(1, t)).toBe('1 min');
    expect(formatArrivalMinutes(12, t)).toBe('12 min');
    expect(formatArrivalMinutes(60, t)).toBe('1h');
    expect(formatArrivalMinutes(75, t)).toBe('1h 15min');
  });
});

describe('ArrivalRow', () => {
  it('renders line, destination and countdown', async () => {
    await render(<ArrivalRow arrival={makeArrival()} />);

    expect(screen.getByText('33')).toBeOnTheScreen();
    expect(
      screen.getByText('CENES DE LA VEGA - ESTACIÓN AUTOBUSES'),
    ).toBeOnTheScreen();
    expect(screen.getByText('4 min')).toBeOnTheScreen();
  });

  it('uses the GTFS line colour when provided', async () => {
    await render(<ArrivalRow arrival={makeArrival()} lineColor='E5097A' />);

    const badge = screen.getByText('33').parent;
    const style = Array.isArray(badge?.props?.style)
      ? Object.assign({}, ...badge!.props.style.filter(Boolean))
      : badge?.props?.style;

    expect(style).toMatchObject({ backgroundColor: '#E5097A' });
  });

  it('falls back to the primary colour when no line colour is known', async () => {
    await render(<ArrivalRow arrival={makeArrival()} />);

    const badge = screen.getByText('33').parent;
    const style = Array.isArray(badge?.props?.style)
      ? Object.assign({}, ...badge!.props.style.filter(Boolean))
      : badge?.props?.style;

    expect(style).toMatchObject({ backgroundColor: '#A00020' });
  });

  it('keeps the GTFS line colour and derives readable text on a light badge', async () => {
    // FCBE03 ships without route_text_color; white text would be illegible.
    await render(<ArrivalRow arrival={makeArrival({ lineCode: 'F3' })} lineColor='FCBE03' />);

    expect(screen.getByText('F3')).toBeOnTheScreen();
    const badgeText = screen.getByText('F3');
    expect(flattenStyle(badgeText.props.style)).toMatchObject({ color: '#000000' });
  });

  it('uses the GTFS text colour when the data provides one', async () => {
    await render(
      <ArrivalRow
        arrival={makeArrival({ lineCode: '11' })}
        lineColor='9C92C5'
        lineTextColor='FFFFFF'
      />,
    );

    const badgeText = screen.getByText('11');
    expect(flattenStyle(badgeText.props.style)).toMatchObject({ color: '#FFFFFF' });
  });

  it('marks an imminent arrival (<= 1 min) with the flashy pill', async () => {
    await render(<ArrivalRow arrival={makeArrival({ minutes: 1 })} />);

    // 1 min is imminent: the countdown renders inside the highlighted pill.
    expect(screen.getByText('1 min')).toBeOnTheScreen();
    const pill = screen.getByText('1 min').parent;
    const style = flattenStyle(pill?.props?.style);
    // The imminent pill is filled with the error colour (flashy state).
    expect(style.backgroundColor).toBeTruthy();
  });
});

function flattenStyle(style: unknown): Record<string, unknown> {
  if (Array.isArray(style)) {
    return Object.assign({}, ...style.filter(Boolean).map(flattenStyle));
  }
  return (style ?? {}) as Record<string, unknown>;
}
