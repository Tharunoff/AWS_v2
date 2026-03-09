"use client";

import { useEffect, useRef } from "react";
import useSWR from "swr";
import { apiStore } from "@/lib/api";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Severity → color mapping
const SEVERITY_COLORS: Record<string, string> = {
    high: "#ef4444",
    medium: "#f97316",
    low: "#eab308",
};

const SEVERITY_OPACITY: Record<string, number> = {
    high: 0.6,
    medium: 0.45,
    low: 0.3,
};

export default function FloodMap({ lat, lng }: { lat: number; lng: number }) {
    const mapRef = useRef<L.Map | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const layerRef = useRef<L.GeoJSON | null>(null);

    // Auto-refresh flood data every 15 seconds
    const { data: geojson } = useSWR("predictions", apiStore.fetchPredictions, {
        refreshInterval: 15000,
        revalidateOnFocus: true,
    });

    // Initialize map once
    useEffect(() => {
        if (!containerRef.current || mapRef.current) return;

        const map = L.map(containerRef.current, {
            center: [lat, lng],
            zoom: 14,
            zoomControl: false,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19,
        }).addTo(map);

        // Add zoom control to bottom-right (less obstructive on mobile)
        L.control.zoom({ position: "bottomright" }).addTo(map);

        mapRef.current = map;

        return () => {
            map.remove();
            mapRef.current = null;
        };
    }, [lat, lng]);

    // Update flood layer when GeoJSON data changes
    useEffect(() => {
        if (!mapRef.current || !geojson) return;

        // Remove previous flood layer
        if (layerRef.current) {
            mapRef.current.removeLayer(layerRef.current);
            layerRef.current = null;
        }

        if (!geojson.features || geojson.features.length === 0) return;

        const floodLayer = L.geoJSON(geojson, {
            style: (feature) => {
                const severity = feature?.properties?.severity || "low";
                const ratio = feature?.properties?.submergence_ratio || 0;
                return {
                    color: SEVERITY_COLORS[severity] || "#3b82f6",
                    weight: 2,
                    opacity: 0.8,
                    fillColor: SEVERITY_COLORS[severity] || "#3b82f6",
                    fillOpacity: SEVERITY_OPACITY[severity] || 0.4,
                };
            },
            onEachFeature: (feature, layer) => {
                const p = feature.properties;
                if (p) {
                    layer.bindPopup(`
                        <div style="font-family: sans-serif; font-size: 13px; line-height: 1.5;">
                            <strong style="color: ${SEVERITY_COLORS[p.severity] || '#333'}">
                                ${(p.severity || "unknown").toUpperCase()} RISK
                            </strong><br/>
                            Submergence: ${((p.submergence_ratio || 0) * 100).toFixed(0)}%<br/>
                            <span style="color: #888; font-size: 11px;">
                                ${p.timestamp ? new Date(p.timestamp).toLocaleString() : ""}
                            </span>
                        </div>
                    `);
                }
            },
        }).addTo(mapRef.current);

        layerRef.current = floodLayer;

        // Fit map to show all flood polygons
        const bounds = floodLayer.getBounds();
        if (bounds.isValid()) {
            mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
        }

        console.log(`[FloodMap] Rendered ${geojson.features.length} flood polygons`);
    }, [geojson]);

    return (
        <div
            ref={containerRef}
            className="absolute inset-0 z-0"
            style={{ minHeight: "100%" }}
        />
    );
}
