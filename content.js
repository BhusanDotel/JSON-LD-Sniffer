// content.js - Extracts JSON-LD data from the current page

function extractJsonLd() {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  const results = [];

  scripts.forEach((script, index) => {
    try {
      const raw = script.textContent.trim();
      const parsed = JSON.parse(raw);
      results.push({ index: index + 1, parsed, raw });
    } catch (e) {
      results.push({ index: index + 1, parsed: null, raw: script.textContent.trim(), error: e.message });
    }
  });

  return results;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getJsonLd") {
    sendResponse({ data: extractJsonLd() });
  }
});
