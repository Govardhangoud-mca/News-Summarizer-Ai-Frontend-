// background.js - handles the chrome.identity auth flow and returns id_token to auth.js
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.action === "googleLogin") {
    startGoogleLogin(msg.clientId).then(result => sendResponse({ idToken: result })).catch(err => sendResponse({ error: err.message }));
    return true; // keep channel open for async
  }
});

async function startGoogleLogin(clientId) {
  return new Promise((resolve, reject) => {
    try {
      const redirectUri = chrome.identity.getRedirectURL();
      const nonce = crypto.randomUUID(); // required by Google for id_token
      const scope = encodeURIComponent("openid email profile");
      const authUrl =
        "https://accounts.google.com/o/oauth2/v2/auth" +
        `?client_id=${encodeURIComponent(clientId)}` +
        "&response_type=id_token" +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&scope=${scope}` +
        `&nonce=${encodeURIComponent(nonce)}` +
        "&prompt=select_account";

      chrome.identity.launchWebAuthFlow({ url: authUrl, interactive: true }, (redirectUrl) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!redirectUrl) {
          reject(new Error("Empty redirect URL"));
          return;
        }

        try {
          // Google returns id_token in the URL hash. Parse it.
          const url = new URL(redirectUrl);
          const hash = url.hash || "";
          const params = new URLSearchParams(hash.replace(/^#/, ""));
          const idToken = params.get("id_token");
          if (!idToken) {
            // Sometimes it may be returned in search params - check both.
            const searchParams = url.searchParams;
            const idTokenAlt = searchParams.get("id_token");
            if (idTokenAlt) resolve(idTokenAlt);
            else reject(new Error("ID token not found in redirect response."));
            return;
          }
          resolve(idToken);
        } catch (err) {
          reject(err);
        }
      });
    } catch (err) {
      reject(err);
    }
  });
}
