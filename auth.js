// auth.js
const BACKEND_URL = "http://localhost:8080";
const authMessage = document.getElementById("authMessage");

// CLIENT ID (use your Google client id)
const CLIENT_ID = "1063414225454-6glacumn3ijboijdti6cf5frvdav3nnj.apps.googleusercontent.com";

// ---------------- LOGIN ----------------
const loginBtn = document.getElementById("submitLoginBtn");
if (loginBtn) {
  loginBtn.addEventListener("click", async () => {
    authMessage.textContent = "";
    const email = (document.getElementById("loginUsername").value || "").trim();
    const password = (document.getElementById("loginPassword").value || "");
    if (!email || !password) { authMessage.textContent = "Please fill all fields."; return; }

    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: email, password })
      });

      if (!res.ok) {
        const text = await res.text();
        authMessage.textContent = text || "Invalid username or password.";
        return;
      }

      const data = await res.json();
      const token = (data.token || data);
      const authHeader = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
      await chrome.storage.local.set({ authHeader, email: data.email || email, remainingQuota: data.remainingQuota ?? 0 });
      window.location.href = "popup.html";
    } catch (err) {
      console.error(err);
      authMessage.textContent = "Login failed. Is backend running?";
    }
  });
}

// ---------------- REGISTER ----------------
const registerBtn = document.getElementById("submitRegisterBtn");
if (registerBtn) {
  registerBtn.addEventListener("click", async () => {
    authMessage.textContent = "";
    const name = (document.getElementById("registerName").value || "").trim();
    const email = (document.getElementById("registerEmail").value || "").trim();
    const password = document.getElementById("registerPassword").value || "";
    const confirm = document.getElementById("confirmPassword").value || "";

    if (!name || !email || !password || !confirm) { authMessage.textContent = "Please fill all fields."; return; }
    if (password !== confirm) { authMessage.textContent = "Passwords do not match."; return; }
    if (password.length < 6) { authMessage.textContent = "Password must be at least 6 characters."; return; }

    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password })
      });

      if (!res.ok) {
        const text = await res.text();
        authMessage.textContent = text || "Registration failed.";
        return;
      }

      alert("Registration successful. Please login.");
      window.location.href = "login.html";
    } catch (err) {
      console.error(err);
      authMessage.textContent = "Registration failed. Is backend running?";
    }
  });
}

// ---------------- GOOGLE (shared login/register) ----------------
// This tells the background script to start the OAuth flow (background has the launchWebAuthFlow)
async function startGoogleFlow() {
  authMessage.textContent = "";
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ action: "googleLogin", clientId: CLIENT_ID }, (resp) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (!resp) return reject(new Error("No response from background."));
      if (resp.error) return reject(new Error(resp.error));
      if (!resp.idToken) return reject(new Error("No idToken returned."));
      resolve(resp.idToken);
    });
  });
}

async function handleGoogleExchange(idToken) {
  try {
    const backendRes = await fetch(`${BACKEND_URL}/api/auth/google-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken })
    });

    if (!backendRes.ok) {
      const body = await backendRes.text();
      throw new Error(body || `Backend rejected token (${backendRes.status})`);
    }

    const data = await backendRes.json();
    const token = (data.token || data);
    const authHeader = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
    await chrome.storage.local.set({ authHeader, email: data.email, remainingQuota: data.remainingQuota ?? 0 });
    window.location.href = "popup.html";
  } catch (err) {
    console.error(err);
    authMessage.textContent = err.message || "Google exchange failed.";
  }
}

const googleLoginBtn = document.getElementById("googleLoginBtn");
if (googleLoginBtn) googleLoginBtn.addEventListener("click", async () => {
  try {
    googleLoginBtn.disabled = true;
    const idToken = await startGoogleFlow();
    await handleGoogleExchange(idToken);
  } catch (e) {
    console.error(e);
    authMessage.textContent = e.message || "Google login failed.";
  } finally {
    googleLoginBtn.disabled = false;
  }
});

const googleRegisterBtn = document.getElementById("googleRegisterBtn");
if (googleRegisterBtn) googleRegisterBtn.addEventListener("click", async () => {
  try {
    googleRegisterBtn.disabled = true;
    const idToken = await startGoogleFlow();
    await handleGoogleExchange(idToken);
  } catch (e) {
    console.error(e);
    authMessage.textContent = e.message || "Google login failed.";
  } finally {
    googleRegisterBtn.disabled = false;
  }
});
