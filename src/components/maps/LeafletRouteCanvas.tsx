"use client";

import * as React from "react";
import L from "leaflet";
import type { RouteSegment } from "@/lib/import/gps-utils";

const DARK_TILES = "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
const LIGHT_TILES = "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";

export default function LeafletRouteCanvas({
  segments,
  startCoord,
  endCoord,
  kmMarkers = [],
  hoveredCoord = null,
  highlightCoords = null,
  className = "h-72 w-full rounded-xl overflow-hidden",
}: {
  segments: RouteSegment[];
  startCoord: [number, number];
  endCoord: [number, number];
  kmMarkers?: Array<{ km: number; lat: number; lon: number }>;
  hoveredCoord?: [number, number] | null;
  highlightCoords?: Array<[number, number]> | null;
  className?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const tileRef = React.useRef<L.TileLayer | null>(null);
  const routeLayerRef = React.useRef<L.LayerGroup | null>(null);
  const highlightLayerRef = React.useRef<L.LayerGroup | null>(null);
  const hoverMarkerRef = React.useRef<L.CircleMarker | null>(null);

  const [isDark, setIsDark] = React.useState(true);

  React.useEffect(() => {
    const check = () =>
      setIsDark(document.documentElement.classList.contains("dark"));
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs.disconnect();
  }, []);

  // Init Leaflet map once
  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false,
    });
    mapRef.current = map;
    routeLayerRef.current = L.layerGroup().addTo(map);
    highlightLayerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      routeLayerRef.current = null;
      highlightLayerRef.current = null;
      hoverMarkerRef.current = null;
    };
  }, []);

  // Swap tile layer with theme
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    tileRef.current = L.tileLayer(isDark ? DARK_TILES : LIGHT_TILES, {
      maxZoom: 19,
      subdomains: "abcd",
      attribution: "&copy; OpenStreetMap &copy; CARTO",
    }).addTo(map);
  }, [isDark]);

  // Draw colored segments & markers
  React.useEffect(() => {
    const map = mapRef.current;
    const group = routeLayerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const bounds = L.latLngBounds([startCoord, endCoord]);
    for (const seg of segments) {
      L.polyline([seg.from, seg.to], {
        color: seg.color,
        weight: 4,
        opacity: 0.92,
        lineCap: "round",
      }).addTo(group);
      bounds.extend(seg.from);
      bounds.extend(seg.to);
    }

    // Start & Finish markers
    L.circleMarker(startCoord, {
      radius: 6,
      color: "#14121d",
      weight: 2,
      fillColor: "#80c4a8",
      fillOpacity: 1,
    })
      .bindTooltip("Départ", { direction: "top" })
      .addTo(group);

    L.circleMarker(endCoord, {
      radius: 6,
      color: "#14121d",
      weight: 2,
      fillColor: "#df8492",
      fillOpacity: 1,
    })
      .bindTooltip("Arrivée", { direction: "top" })
      .addTo(group);

    // Subsample km markers if route is very long
    const kmStep = kmMarkers.length > 25 ? 5 : kmMarkers.length > 12 ? 2 : 1;
    for (const m of kmMarkers) {
      if (m.km % kmStep !== 0) continue;
      L.circleMarker([m.lat, m.lon], {
        radius: 3.5,
        color: "#14121d",
        weight: 1,
        fillColor: "#c4b5fd",
        fillOpacity: 0.9,
      })
        .bindTooltip(`Km ${m.km}`, { direction: "top" })
        .addTo(group);
    }

    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 16 });
    }
  }, [segments, startCoord, endCoord, kmMarkers]);

  // Draw highlighted lap/zoom segment
  React.useEffect(() => {
    const map = mapRef.current;
    const hGroup = highlightLayerRef.current;
    if (!map || !hGroup) return;
    hGroup.clearLayers();
    if (!highlightCoords || highlightCoords.length < 2) return;

    L.polyline(highlightCoords, {
      color: "#ffffff",
      weight: 8,
      opacity: 0.45,
      lineCap: "round",
    }).addTo(hGroup);
    L.polyline(highlightCoords, {
      color: "#c4b5fd",
      weight: 4.5,
      opacity: 1,
      lineCap: "round",
    }).addTo(hGroup);

    const b = L.latLngBounds(highlightCoords);
    if (b.isValid()) {
      map.fitBounds(b, { padding: [36, 36], maxZoom: 16 });
    }
  }, [highlightCoords]);

  // Sync live hover cursor from linked chart
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!hoveredCoord) {
      if (hoverMarkerRef.current) {
        map.removeLayer(hoverMarkerRef.current);
        hoverMarkerRef.current = null;
      }
      return;
    }
    if (!hoverMarkerRef.current) {
      hoverMarkerRef.current = L.circleMarker(hoveredCoord, {
        radius: 7,
        color: "#ffffff",
        weight: 2.5,
        fillColor: "#c4b5fd",
        fillOpacity: 1,
      }).addTo(map);
    } else {
      hoverMarkerRef.current.setLatLng(hoveredCoord);
    }
  }, [hoveredCoord]);

  return <div ref={containerRef} className={className} />;
}
