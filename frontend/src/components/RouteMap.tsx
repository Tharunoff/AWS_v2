"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export default function RouteMap({ routeCoords }: { routeCoords: [number, number][] | null }) {
    const mapRef = useRef<L.Map | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const routeLayerRef = useRef<L.Polyline | null>(null);

    // Initialize map once
    useEffect(() => {
        if (!containerRef.current || mapRef.current) return;

        const map = L.map(containerRef.current, {
            center: [13.08, 80.27], // Default Chennai
            zoom: 13,
            zoomControl: false,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19,
        }).addTo(map);

        L.control.zoom({ position: "bottomright" }).addTo(map);

        mapRef.current = map;

        return () => {
            map.remove();
            mapRef.current = null;
        };
    }, []);

    // Update route when coordinates change
    useEffect(() => {
        if (!mapRef.current) return;

        // Remove previous route
        if (routeLayerRef.current) {
            mapRef.current.removeLayer(routeLayerRef.current);
            routeLayerRef.current = null;
        }

        if (!routeCoords || routeCoords.length === 0) return;

        // OSRM returns [lng, lat], Leaflet expects [lat, lng]
        const latLngs: L.LatLngExpression[] = routeCoords.map(
            ([lng, lat]) => [lat, lng] as L.LatLngExpression
        );

        const polyline = L.polyline(latLngs, {
            color: "#2563eb",
            weight: 5,
            opacity: 0.8,
        }).addTo(mapRef.current);

        routeLayerRef.current = polyline;

        // Fit map to show full route
        mapRef.current.fitBounds(polyline.getBounds(), { padding: [40, 40] });
    }, [routeCoords]);

    return (
        <div
            ref={containerRef}
            className="absolute inset-0 z-0"
            style={{ minHeight: "100%" }}
        />
    );
}
