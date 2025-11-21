(() => {
  function extractText() {
    const selectors = ["article", "main", "section"];
    let textParts = [];

    for (const sel of selectors) {
      document.querySelectorAll(sel).forEach(node => {
        const t = node.innerText || "";
        if (t.trim().length > 80) textParts.push(t.trim());
      });
      if (textParts.join(" ").length > 200) break;
    }

    if (textParts.join(" ").length < 200) {
      const nodes = document.querySelectorAll("p, h1, h2, h3, h4");
      nodes.forEach(n => {
        const t = n.innerText || "";
        if (t.trim().length > 40) textParts.push(t.trim());
      });
    }

    return textParts.join("\n\n").trim();
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === "getArticleText") {
      try {
        sendResponse({ text: extractText() });
      } catch {
        sendResponse({ text: "" });
      }
      return true;
    }
  });
})();
