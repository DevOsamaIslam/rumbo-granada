// React 18 `act()` is required because the modal kicks off an async load
// (setState in a mount effect) the same way the real app does.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';

vi.mock('@/services/gtfs', () => ({
  gtfsService: {
    load: vi.fn().mockResolvedValue({}),
    getOrderedStopsForRouteFromStop: vi.fn().mockReturnValue([]),
  },
}));

// @expo/vector-icons is native-only; render icons as plain Text in tests.
vi.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { MaterialCommunityIcons: (props: any) => React.createElement(Text, props) };
});

import { gtfsService } from '@/services/gtfs';
import { LineStopsModal } from './LineStopsModal';
import type { Route, Stop } from '@/types/gtfs';

const mockedGtfs = vi.mocked(gtfsService);

const makeStop = (overrides: Partial<Stop> = {}): Stop => ({
  stop_id: 'stop-1',
  stop_code: '9',
  stop_name: 'Avda. Sierra Nevada 97',
  stop_lat: 37.157368,
  stop_lon: -3.5297508,
  ...overrides,
});

const makeRoute = (overrides: Partial<Route> = {}): Route => ({
  route_id: 'r1',
  agency_id: 'GRAN',
  route_short_name: '33',
  route_long_name: 'CENES DE LA VEGA - ESTACIÓN AUTOBUSES',
  route_type: 3,
  route_color: 'E5097A',
  route_text_color: 'FFFFFF',
  ...overrides,
});

const baseProps = {
  visible: true,
  route: makeRoute(),
  currentStopId: 'stop-1',
  onClose: vi.fn(),
  onPressStop: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  mockedGtfs.getOrderedStopsForRouteFromStop.mockReturnValue([]);
});

describe('LineStopsModal', () => {
  it('renders nothing when hidden', async () => {
    await render(<LineStopsModal {...baseProps} visible={false} />);
    expect(screen.queryByText('Próximas paradas de 33')).toBeNull();
  });

  it('renders the line title and the upcoming stops', async () => {
    mockedGtfs.getOrderedStopsForRouteFromStop.mockReturnValue([
      makeStop({ stop_id: 'stop-1', stop_name: 'Avda. Sierra Nevada 97' }),
      makeStop({ stop_id: 'stop-2', stop_name: 'Centro - Gran Vía' }),
    ]);
    await render(<LineStopsModal {...baseProps} />);

    await waitFor(() =>
      expect(screen.getByText('Próximas paradas de 33')).toBeOnTheScreen()
    );
    await waitFor(() =>
      expect(screen.getByText('Avda. Sierra Nevada 97')).toBeOnTheScreen()
    );
    expect(screen.getByText('Centro - Gran Vía')).toBeOnTheScreen();
  });

  it('starts the list at the current stop and marks it', async () => {
    mockedGtfs.getOrderedStopsForRouteFromStop.mockReturnValue([
      makeStop({ stop_id: 'stop-0', stop_name: 'Parada A' }),
      makeStop({ stop_id: 'stop-1', stop_name: 'Avda. Sierra Nevada 97' }),
      makeStop({ stop_id: 'stop-2', stop_name: 'Centro - Gran Vía' }),
    ]);
    await render(<LineStopsModal {...baseProps} currentStopId='stop-1' />);

    await waitFor(() =>
      expect(screen.getByText('Avda. Sierra Nevada 97')).toBeOnTheScreen()
    );
    expect(screen.queryByText('Parada A')).toBeNull();
    await waitFor(() =>
      expect(screen.getByText('Parada actual')).toBeOnTheScreen()
    );
  });

  it('falls back to the full list unmarked when the current stop is not on the line', async () => {
    mockedGtfs.getOrderedStopsForRouteFromStop.mockReturnValue([
      makeStop({ stop_id: 'stop-2', stop_name: 'Centro - Gran Vía' }),
    ]);
    await render(<LineStopsModal {...baseProps} currentStopId='stop-99' />);

    await waitFor(() =>
      expect(screen.getByText('Centro - Gran Vía')).toBeOnTheScreen()
    );
    expect(screen.queryByText('Parada actual')).toBeNull();
  });

  it('shows an empty state when the line has no stops', async () => {
    mockedGtfs.getOrderedStopsForRouteFromStop.mockReturnValue([]);
    await render(<LineStopsModal {...baseProps} />);
    await waitFor(() =>
      expect(screen.getByText('Sin paradas para esta línea')).toBeOnTheScreen()
    );
  });

  it('closes when the close button is pressed', async () => {
    const onClose = vi.fn();
    await render(<LineStopsModal {...baseProps} onClose={onClose} />);
    fireEvent.press(screen.getByLabelText('Cerrar'));
    expect(onClose).toHaveBeenCalled();
  });

  it('calls onPressStop with the pressed stop', async () => {
    mockedGtfs.getOrderedStopsForRouteFromStop.mockReturnValue([
      makeStop({ stop_id: 'stop-2', stop_name: 'Centro - Gran Vía' }),
    ]);
    const onPressStop = vi.fn();
    await render(
      <LineStopsModal
        {...baseProps}
        currentStopId='stop-99'
        onPressStop={onPressStop}
      />
    );
    await waitFor(() =>
      expect(screen.getByText('Centro - Gran Vía')).toBeOnTheScreen()
    );
    fireEvent.press(screen.getByLabelText('Parada Centro - Gran Vía'));
    expect(onPressStop).toHaveBeenCalledWith(
      expect.objectContaining({ stop_id: 'stop-2' })
    );
  });

  it('passes the route, current stop and direction hint to the GTFS service', async () => {
    mockedGtfs.getOrderedStopsForRouteFromStop.mockReturnValue([
      makeStop({ stop_id: 'stop-2', stop_name: 'Centro - Gran Vía' }),
    ]);
    await render(
      <LineStopsModal
        {...baseProps}
        currentStopId='stop-1'
        tripHeadsign='Caleta'
      />
    );
    await waitFor(() =>
      expect(screen.getByText('Centro - Gran Vía')).toBeOnTheScreen()
    );
    expect(mockedGtfs.getOrderedStopsForRouteFromStop).toHaveBeenCalledWith(
      'r1',
      'stop-1',
      'Caleta',
    );
  });
});
