chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action !== "analyze") {
        return;
    }

    fetch("http://127.0.0.1:8000/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: request.text ?? "" })
    })
        .then(async res => {
            const data = await res.json();

            if (!res.ok) {
                throw new Error(data?.detail || `HTTP ${res.status}`);
            }

            sendResponse({ ok: true, data });
        })
        .catch(err => sendResponse({ ok: false, error: err.message }));

    return true; // Bắt buộc để dùng sendResponse bất đồng bộ
});