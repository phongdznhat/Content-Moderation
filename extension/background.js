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

        for (const endpoint of endpoints) {
            try {
                const res = await fetch(endpoint, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ text: request.text ?? "" }),
                    cache: "no-store"
                });

                const data = await res.json().catch(() => null);

                if (!res.ok) {
                    lastError = data?.detail || `HTTP ${res.status}`;
                    continue;
                }

                return sendResponse({ ok: true, data });
            } catch (err) {
                lastError = err?.message || String(err);
            }
        }

        console.error("ToxicGuard background fetch failed:", lastError);
        sendResponse({ ok: false, error: lastError });
    })();

    return true; // Bắt buộc để dùng sendResponse bất đồng bộ
});