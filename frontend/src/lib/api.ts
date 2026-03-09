export const API_BASE_URL = 'https://150zje9iz6.execute-api.us-east-1.amazonaws.com';

// Fallback mock responses if API fails during local dev (mimics the live backend)
export const apiStore = {
    fetchNearbyAlerts: async (lat: number, lng: number) => {
        // In production, GET /alerts/nearby?lat={lat}&lng={lng}
        // Phase 5 API: the dashboard_api.py returns the recent alerts
        try {
            const res = await fetch(`${API_BASE_URL}/alerts/recent`);
            if (!res.ok) throw new Error("API failed");
            return res.json();
        } catch {
            return [
                { id: "1", severity: "high", alert_message: "High flood risk near Marina Beach", timestamp: new Date().toISOString() },
                { id: "2", severity: "medium", alert_message: "Road blockage at XYZ Street", timestamp: new Date().toISOString() }
            ];
        }
    },

    fetchPredictions: async () => {
        // Fetch real flood polygons from PostGIS via our Next.js API route
        // Falls back to mock data if the API route returns mock (when DB_HOST is not set)
        try {
            const res = await fetch("/api/flood/predictions");
            if (!res.ok) throw new Error(`Predictions API failed: ${res.status}`);
            const data = await res.json();
            console.log("[fetchPredictions] Received:", data.features?.length, "polygons");
            return data;
        } catch (err) {
            console.warn("[fetchPredictions] API unreachable, using inline fallback:", err);
            // Minimal inline fallback for complete offline scenarios
            return {
                type: "FeatureCollection",
                features: []
            };
        }
    },

    getUploadTokens: async (filename: string, contentType: string) => {
        // Use our local Next.js API route which correctly returns both mediaUrl AND metadataUrl
        const res = await fetch(`/api/upload-tokens`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ filename, contentType })
        });
        if (!res.ok) throw new Error("Upload URL generation failed");
        return res.json();
    }
};
