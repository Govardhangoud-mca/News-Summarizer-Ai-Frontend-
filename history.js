const BACKEND_URL = "http://localhost:8080";

// Get auth token
function getAuthHeader() {
    return new Promise(resolve => {
        chrome.storage.local.get(["authHeader"], ({ authHeader }) => resolve(authHeader));
    });
}

// Load history on page load
document.addEventListener("DOMContentLoaded", async () => {
    const token = await getAuthHeader();
    if (!token) {
        alert("You are not logged in!");
        window.location.href = "login.html";
        return;
    }

    try {
        const res = await fetch(`${BACKEND_URL}/api/summarize/history`, {
            headers: { Authorization: token }
        });

        const items = await res.json();
        renderHistory(items);

    } catch (err) {
        console.error(err);
        document.getElementById("historyList").innerHTML =
            "<p>Error loading history.</p>";
    }
});

// Render UI
function renderHistory(history) {
    const list = document.getElementById("historyList");
    list.innerHTML = "";

    if (history.length === 0) {
        list.innerHTML = "<p>No history found.</p>";
        return;
    }

    history.forEach(item => {
        const div = document.createElement("div");
        div.className = "history-item";

        div.innerHTML = `
            <div class="url">${item.url}</div>
            <div class="time">📅 ${new Date(item.createdAt).toLocaleString()}</div>
            <div class="summary">${item.summaryText}</div>

            <div class="btn-row">
                <button class="small-btn view-btn">View</button>
                <button class="small-btn copy-btn">Copy</button>
                <button class="small-btn delete-btn">Delete</button>
            </div>
        `;

        // Button Events
        div.querySelector(".view-btn").onclick = () => {
            alert(item.summaryText);
        };

        div.querySelector(".copy-btn").onclick = async () => {
            await navigator.clipboard.writeText(item.summaryText);
            alert("Copied!");
        };

        div.querySelector(".delete-btn").onclick = async () => {
            await deleteItem(item.id);
            div.remove();
        };

        list.appendChild(div);
    });
}

// Delete history item
async function deleteItem(id) {
    const token = await getAuthHeader();

    await fetch(`${BACKEND_URL}/api/summarize/${id}`, {
        method: "DELETE",
        headers: { Authorization: token }
    });
}

// Back button
document.getElementById("backBtn").addEventListener("click", () => {
    window.location.href = "popup.html";
});
