// popup.js

let allData = [];

function syntaxHighlight(json) {
  const str = typeof json === "string" ? json : JSON.stringify(json, null, 2);
  return str.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      let cls = "json-number";
      if (/^"/.test(match)) {
        cls = /:$/.test(match) ? "json-key" : "json-string";
      } else if (/true|false/.test(match)) {
        cls = "json-bool";
      } else if (/null/.test(match)) {
        cls = "json-null";
      }
      return `<span class="${cls}">${match}</span>`;
    }
  );
}

function getType(obj) {
  if (!obj) return "Unknown";
  if (Array.isArray(obj)) {
    const types = [...new Set(obj.map(i => i["@type"] || "?").flat())];
    return types.join(", ");
  }
  const t = obj["@type"];
  if (Array.isArray(t)) return t.join(", ");
  return t || "Unknown";
}

function renderTab(index) {
  const item = allData[index];
  const content = document.getElementById("content");

  if (!item) return;

  content.innerHTML = "";
  const block = document.createElement("div");
  block.className = "block";

  const header = document.createElement("div");
  header.className = "block-header";

  const typeEl = document.createElement("span");
  typeEl.className = "block-type";
  typeEl.textContent = item.parsed ? getType(item.parsed) : "⚠ Parse Error";

  const numEl = document.createElement("span");
  numEl.className = "block-num";
  numEl.textContent = `#${item.index}`;

  const copyBtn = document.createElement("button");
  copyBtn.className = "copy-btn";
  copyBtn.textContent = "Copy";
  copyBtn.onclick = () => {
    navigator.clipboard.writeText(JSON.stringify(item.parsed || item.raw, null, 2));
    copyBtn.textContent = "Copied!";
    copyBtn.classList.add("copied");
    setTimeout(() => { copyBtn.textContent = "Copy"; copyBtn.classList.remove("copied"); }, 1500);
  };

  header.appendChild(typeEl);
  header.appendChild(numEl);
  header.appendChild(copyBtn);
  block.appendChild(header);

  const pre = document.createElement("pre");
  if (item.parsed) {
    pre.innerHTML = syntaxHighlight(item.parsed);
  } else {
    pre.style.color = "#f85149";
    pre.textContent = `Parse Error: ${item.error}\n\nRaw:\n${item.raw}`;
  }

  block.appendChild(pre);
  content.appendChild(block);
}

function buildTabs(data) {
  const tabsEl = document.getElementById("tabs");
  tabsEl.innerHTML = "";

  if (data.length <= 1) {
    tabsEl.style.display = "none";
    return;
  }

  tabsEl.style.display = "flex";

  data.forEach((item, i) => {
    const btn = document.createElement("button");
    btn.className = "tab-btn" + (i === 0 ? " active" : "");
    btn.textContent = `#${item.index} ${getType(item.parsed)}`.slice(0, 24);
    btn.onclick = () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      renderTab(i);
    };
    tabsEl.appendChild(btn);
  });
}

function init() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab?.id) return;

    chrome.tabs.sendMessage(tab.id, { action: "getJsonLd" }, (response) => {
      const statusEl = document.getElementById("status");
      const badgeEl = document.getElementById("count-badge");
      const toolbarEl = document.getElementById("toolbar");
      const contentEl = document.getElementById("content");

      if (chrome.runtime.lastError || !response) {
        statusEl.textContent = "Could not access this page.";
        statusEl.className = "error";
        badgeEl.textContent = "0";
        contentEl.innerHTML = `<div class="empty-state"><div class="icon">🚫</div><p>Cannot access this page.<br>Try a regular website.</p></div>`;
        return;
      }

      const data = response.data || [];
      allData = data;

      if (data.length === 0) {
        statusEl.textContent = "No JSON-LD found on this page.";
        statusEl.className = "";
        badgeEl.textContent = "0";
        contentEl.innerHTML = `<div class="empty-state"><div class="icon">🕳</div><p>No <code>application/ld+json</code> script tags found.</p></div>`;
        return;
      }

      statusEl.textContent = `Found ${data.length} JSON-LD block${data.length > 1 ? "s" : ""}`;
      statusEl.className = "found";
      badgeEl.textContent = data.length;
      toolbarEl.style.display = "flex";

      buildTabs(data);
      renderTab(0);

      // Copy All
      document.getElementById("copy-all").onclick = () => {
        const all = data.map(d => d.parsed || d.raw);
        navigator.clipboard.writeText(JSON.stringify(all.length === 1 ? all[0] : all, null, 2));
        const btn = document.getElementById("copy-all");
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = "Copy All"; }, 1500);
      };

      // Download
      document.getElementById("download-btn").onclick = () => {
        const all = data.map(d => d.parsed || d.raw);
        const blob = new Blob([JSON.stringify(all.length === 1 ? all[0] : all, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "jsonld-data.json";
        a.click();
        URL.revokeObjectURL(url);
      };
    });
  });
}

document.addEventListener("DOMContentLoaded", init);
