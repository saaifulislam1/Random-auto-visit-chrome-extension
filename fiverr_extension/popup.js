function updateStatus(message, color) {
  const statusEl = document.getElementById("status");
  statusEl.textContent = `Status: ${message}`;
  statusEl.style.color = color;
}

// When popup opens, check the current status
document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get(["isRunning", "nextVisit"], (data) => {
    if (data.isRunning) {
      const nextVisitTime = data.nextVisit ? new Date(data.nextVisit) : null;
      if (nextVisitTime && nextVisitTime > Date.now()) {
        const minutesLeft = Math.round((nextVisitTime - Date.now()) / 60000);
        updateStatus(`Running. Next visit in ~${minutesLeft} min.`, "green");
      } else {
        updateStatus("Running. Scheduling next visit...", "green");
      }
    } else {
      updateStatus("Stopped.", "red");
    }
    // Also load saved URLs
    chrome.storage.local.get("urls", (data) => {
      if (data.urls) {
        document.getElementById("urlList").value = data.urls.join("\n");
      }
    });
  });
});

document.getElementById("startButton").addEventListener("click", () => {
  const urlsText = document.getElementById("urlList").value;

  // This regex splits by commas, spaces, or newlines
  const urls = urlsText
    .split(/[\s,;\n]+/) // Splits by space, comma, semicolon, or newline
    .map((url) => url.trim()) // Remove any extra whitespace
    .filter((url) => url.startsWith("http")); // Only keep valid-looking URLs

  if (urls.length === 0) {
    updateStatus("No valid URLs found. (Must start with http)", "red");
    return;
  }

  // Save the URLs and tell the background script to start
  chrome.storage.local.set({ urls: urls, isRunning: true }, () => {
    chrome.runtime.sendMessage({ command: "start" });
    updateStatus("Started! First visit scheduled.", "green");
  });
});

document.getElementById("stopButton").addEventListener("click", () => {
  chrome.storage.local.set({ isRunning: false }, () => {
    chrome.runtime.sendMessage({ command: "stop" });
    updateStatus("Stopped.", "red");
  });
});
