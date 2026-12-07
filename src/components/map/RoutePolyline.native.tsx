import React from "react";
import { GeoJSONSource, Layer } from "@maplibre/maplibre-react-native";
import { Route } from "@/types/gtfs";
import { gtfsService } from "@/services/gtfs";

interface RoutePolylineProps {
  lineId: string;
  routes: Route[];
  /** Current map zoom level, used to fade the line in above MAP_LINE_ZOOM. */
  zoomLevel?: number;
}

export function RoutePolyline({ lineId, routes, zoomLevel = 14 }: RoutePolylineProps) {
  const route = routes.find((r) => r.route_id === lineId);
  if (!route) return null;

  // Group trips by direction_id so both directions get their own polyline.
  const trips = gtfsService.getTripsForRoute(lineId);
  const tripsByDirection = new Map<number | null, typeof trips>();
  for (const trip of trips) {
    const dir = trip.direction_id ?? null;
    const arr = tripsByDirection.get(dir) ?? [];
    arr.push(trip);
    tripsByDirection.set(dir, arr);
  }

  const routeColor = route?.route_color || "#6200EE";
  // MapLibre's native Android bridge reads line-color via getInt(), so it must
  // be an ARGB int, not a CSS color string.
  const lineColor =
    typeof routeColor === "string" &&
    /^[0-9A-Fa-f]+$/.test(routeColor.replace("#", ""))
      ? parseInt(routeColor.replace("#", ""), 16) | 0xff000000
      : 0xff6200ee;
  const lineOpacity = zoomLevel >= 15 ? 0.8 : 0;

  return (
    <>
      {Array.from(tripsByDirection.entries()).map(([directionId, dirTrips]) => {
        const shapeId = dirTrips[0]?.shape_id;
        if (!shapeId) return null;
        const shapes = gtfsService.getShape(shapeId);
        if (shapes.length === 0) return null;

        const coordinates = shapes.map((s) => [s.shape_pt_lon, s.shape_pt_lat]);
        const dirKey = directionId ?? "null";
        const sourceId = `route-line-${lineId}-dir-${dirKey}`;
        const layerId = `route-line-layer-${lineId}-dir-${dirKey}`;

        return (
          <React.Fragment key={dirKey}>
            <GeoJSONSource
              id={sourceId}
              data={{
                type: "FeatureCollection",
                features: [
                  {
                    type: "Feature",
                    properties: {},
                    geometry: {
                      type: "LineString",
                      coordinates,
                    },
                  },
                ],
              }}
            >
              <Layer
                id={layerId}
                type="line"
                source={sourceId}
                paint={{
                  // Cast to string satisfies the TS type; at runtime the native
                  // bridge reads this via getInt(), so it must be an ARGB int.
                  "line-color": lineColor as unknown as string,
                  "line-width": 3,
                  "line-opacity": lineOpacity,
                }}
                layout={{ "line-join": "round", "line-cap": "round" }}
              />
            </GeoJSONSource>
          </React.Fragment>
        );
      })}
    </>
  );
}

export default RoutePolyline;