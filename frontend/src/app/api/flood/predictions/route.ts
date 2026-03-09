import { NextResponse } from "next/server";
import { Pool } from "pg";

/**
 * GET /api/flood/predictions
 *
 * Queries the flood_layer table from PostGIS and returns a GeoJSON
 * FeatureCollection with all recent flood polygons (last 24 hours).
 *
 * Each feature contains:
 *   - geometry: the flood polygon
 *   - properties: zone_id, submergence_ratio, severity, timestamp
 *
 * Falls back to mock data if DB is unreachable (for local development).
 */

const pool = new Pool({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || "5432"),
    database: process.env.DB_NAME || "floodwatch",
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASS,
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
});

export async function GET() {
    try {
        if (!process.env.DB_HOST) {
            console.warn("[flood/predictions] DB_HOST not set, returning mock data");
            return NextResponse.json(generateMockData());
        }

        const client = await pool.connect();
        try {
            const result = await client.query(`
        SELECT
          id,
          ST_AsGeoJSON(geom) as geojson,
          submergence_ratio,
          severity,
          timestamp
        FROM flood_layer
        WHERE timestamp > NOW() - INTERVAL '24 hours'
        ORDER BY timestamp DESC
        LIMIT 50;
      `);

            const features = result.rows.map((row) => ({
                type: "Feature" as const,
                geometry: JSON.parse(row.geojson),
                properties: {
                    zone_id: `zone_${row.id}`,
                    submergence_ratio: parseFloat(row.submergence_ratio),
                    severity: row.severity,
                    timestamp: row.timestamp,
                },
            }));

            console.log(`[flood/predictions] Returning ${features.length} polygons from PostGIS`);

            return NextResponse.json({
                type: "FeatureCollection",
                features,
            });
        } finally {
            client.release();
        }
    } catch (err) {
        console.error("[flood/predictions] DB query failed, falling back to mock:", err);
        return NextResponse.json(generateMockData());
    }
}

/**
 * Generate mock flood polygons for development/demo when DB is unavailable.
 * Creates 3 polygons at different severities so the map still looks realistic.
 */
function generateMockData() {
    const baseLat = 13.08;
    const baseLon = 80.27;

    function createCirclePolygon(lat: number, lon: number, radiusMeters: number) {
        const points: [number, number][] = [];
        const numPoints = 32;
        for (let i = 0; i <= numPoints; i++) {
            const angle = (i / numPoints) * 2 * Math.PI;
            const dx = radiusMeters * Math.cos(angle);
            const dy = radiusMeters * Math.sin(angle);
            const latOffset = dy / 111320;
            const lonOffset = dx / (111320 * Math.cos((lat * Math.PI) / 180));
            points.push([lon + lonOffset, lat + latOffset]);
        }
        return { type: "Polygon" as const, coordinates: [points] };
    }

    return {
        type: "FeatureCollection",
        features: [
            {
                type: "Feature",
                geometry: createCirclePolygon(baseLat, baseLon, 300),
                properties: {
                    zone_id: "zone_mock_high",
                    submergence_ratio: 0.65,
                    severity: "high",
                    timestamp: new Date().toISOString(),
                },
            },
            {
                type: "Feature",
                geometry: createCirclePolygon(baseLat + 0.008, baseLon + 0.005, 120),
                properties: {
                    zone_id: "zone_mock_medium",
                    submergence_ratio: 0.35,
                    severity: "medium",
                    timestamp: new Date().toISOString(),
                },
            },
            {
                type: "Feature",
                geometry: createCirclePolygon(baseLat - 0.005, baseLon - 0.008, 50),
                properties: {
                    zone_id: "zone_mock_low",
                    submergence_ratio: 0.1,
                    severity: "low",
                    timestamp: new Date().toISOString(),
                },
            },
        ],
    };
}
