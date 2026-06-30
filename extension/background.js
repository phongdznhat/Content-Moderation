chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action !== "analyze") {
        return;
    }

    const endpoints = request.urls || [
        "http://127.0.0.1:8000/analyze",
        "http://localhost:8000/analyze"
    ];

    (async () => {
        let lastError = "Không thể kết nối tới API.";

        // Helpful hint: if you see "Failed to fetch", enable CORS on the backend
        // (Access-Control-Allow-Origin) or start the local API server.

        for (const endpoint of endpoints) {
            try {
                const res = await fetch(endpoint, {
                    method: "POST",
                    mode: 'cors',
                    credentials: 'omit',
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ text: request.text ?? "" }),
                    cache: "no-store"
                });

                // Try to parse JSON when available
                const data = await res.json().catch(() => null);

                if (!res.ok) {
                    lastError = data?.detail || `HTTP ${res.status}`;
                    console.warn(`ToxicGuard: endpoint ${endpoint} returned ${res.status}`);
                    continue;
                }

                return sendResponse({ ok: true, data });
            } catch (err) {
                // Provide more diagnostic detail for Failed to fetch errors
                lastError = err?.message || String(err);
                console.warn(`ToxicGuard: fetch to ${endpoint} failed:`, lastError);
            }
        }

        console.error("ToxicGuard background fetch failed:", lastError);
        sendResponse({ ok: false, error: lastError });
    })();

    return true; // Bắt buộc để dùng sendResponse bất đồng bộ
});