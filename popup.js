// popup.js
const BACKEND_URL = "http://localhost:8080";

const authWarning = document.getElementById("authWarning");
const appContainer = document.getElementById("appContainer");
const summaryText = document.getElementById("summaryText");
const detectedLang = document.getElementById("detectedLang");
const targetLangDisplay = document.getElementById("targetLangDisplay");
const loadingDiv = document.getElementById("loading");
const resultBox = document.getElementById("resultBox");
const toggleThemeBtn = document.getElementById("toggleTheme");

// Helper: get JWT token
function getAuthHeader() {
  return new Promise(resolve => {
    chrome.storage.local.get(["authHeader"], ({ authHeader }) => resolve(authHeader));
  });
}

// Initialize popup (check auth)
async function initializePopup() {
  const authHeader = await getAuthHeader();

  if (!authHeader) {
    window.location.href = "login.html";
    return;
  }

  try {
    const res = await fetch(`${BACKEND_URL}/api/auth/quota`, {
      headers: { Authorization: authHeader }
    });

    if (!res.ok) throw new Error("Invalid or expired token");

    const quotaData = await res.json();

    appContainer.classList.remove("hidden");

    chrome.storage.local.get(["email"], ({ email }) => {
      document.getElementById("userEmailDisplay").textContent = email || "User";
    });
    document.getElementById("remainingQuotaValue").textContent = quotaData.remaining ?? 0;

  } catch (e) {
    await chrome.storage.local.remove("authHeader");
    window.location.href = "login.html";
  }
}
initializePopup();

// -------------------------------------------------------------------------
// 🔥 Typing Animation Function
// -------------------------------------------------------------------------
function typeWriterEffect(element, text, speed = 20) {
  element.textContent = "";
  let i = 0;

  function type() {
    if (i < text.length) {
      element.textContent += text.charAt(i);
      i++;
      setTimeout(type, speed);
    }
  }
  type();
}

// -------------------------------------------------------------------------
// Summarizer Logic
// -------------------------------------------------------------------------
function getSelectedMode() {
  const v = document.getElementById("modeSlider").value;
  return v == 1 ? "short" : v == 2 ? "medium" : "long";
}

function getSelectedLanguage() {
  return document.getElementById("languageSelect").value || "English";
}

async function summarize(forceRefresh = false) {
  loadingDiv.classList.remove("hidden");
  resultBox.classList.add("hidden");
  summaryText.textContent = "";

  let timeout = setTimeout(() => {
    loadingDiv.classList.add("hidden");
    alert("Summarization taking too long. Try again.");
  }, 20000);

  try {
    const authHeader = await getAuthHeader();
    if (!authHeader) throw new Error("Not logged in");

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("No active tab found");

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });

    const resp = await chrome.tabs.sendMessage(tab.id, { action: "getArticleText" });
    const text = (resp?.text || "").trim();

    if (text.length < 200) {
      loadingDiv.classList.add("hidden");
      summaryText.textContent = "⚠ Not enough content to summarize (min 200 chars).";
      resultBox.classList.remove("hidden");
      return;
    }

    const backendRes = await fetch(
      `${BACKEND_URL}/api/summarize?refresh=${forceRefresh}`,
      {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          url: tab.url,
          originalText: text,
          mode: getSelectedMode(),
          language: getSelectedLanguage()
        })
      }
    );

    const data = await backendRes.json();

    // 🔥 Stop loader
    clearTimeout(timeout);
    loadingDiv.classList.add("hidden");

    // Now show result
    resultBox.classList.remove("hidden");

    // 🔥 Apply typing animation
    const finalText = data.summaryText || "No summary returned.";
    typeWriterEffect(summaryText, finalText, 15);

    // Update details
    detectedLang.textContent = `🌐 Source: ${data.detectedLanguage || "Unknown"}`;
    targetLangDisplay.textContent = `🎯 Target: ${data.language || getSelectedLanguage()}`;

    // Update quota
    const quotaRes = await fetch(`${BACKEND_URL}/api/auth/quota`, {
      headers: { Authorization: authHeader }
    });

    if (quotaRes.ok) {
      const q = await quotaRes.json();
      document.getElementById("remainingQuotaValue").textContent = q.remaining ?? 0;
    }

  } catch (e) {
    clearTimeout(timeout);
    loadingDiv.classList.add("hidden");
    summaryText.textContent = e.message || "Unexpected error.";
    resultBox.classList.remove("hidden");
  }
}

// -------------------------------------------------------------------------
// Button Listeners
// -------------------------------------------------------------------------
document.getElementById("summarizeBtn").addEventListener("click", () => summarize(false));
document.getElementById("refreshBtn").addEventListener("click", () => summarize(true));

document.getElementById("modeSlider").addEventListener("input", () => {
  const map = { 1: "Short", 2: "Medium", 3: "Long" };
  document.getElementById("modeLabel").textContent = map[document.getElementById("modeSlider").value];
});

// Theme Toggle
chrome.storage.local.get(["darkMode"], ({ darkMode }) => {
  if (darkMode) document.body.classList.add("dark-mode");
  toggleThemeBtn.textContent = darkMode ? "☀️ Light" : "🌙 Dark";
});

toggleThemeBtn.addEventListener("click", () => {
  const isDark = document.body.classList.toggle("dark-mode");
  chrome.storage.local.set({ darkMode: isDark });
  toggleThemeBtn.textContent = isDark ? "☀️ Light" : "🌙 Dark";
});

// Copy / Download
document.getElementById("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(summaryText.textContent);
    alert("Copied!");
  } catch {
    alert("Copy failed");
  }
});

document.getElementById("downloadBtn").addEventListener("click", () => {
  const blob = new Blob([summaryText.textContent], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "summary.txt";
  a.click();
  URL.revokeObjectURL(a.href);
});

// Logout
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await chrome.storage.local.remove("authHeader");
  await chrome.storage.local.remove("email");
  window.location.href = "login.html";
});

document.getElementById("historyBtn").addEventListener("click", () => {
    window.location.href = "history.html";
});

