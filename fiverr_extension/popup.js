// This script contains the logic for popup.html

document.addEventListener("DOMContentLoaded", () => {
  const urlList = document.getElementById("urlList");
  const saveButton = document.getElementById("saveButton");
  const startButton = document.getElementById("startButton");
  const stopButton = document.getElementById("stopButton");
  const statusValue = document.getElementById("statusValue");
  const nextVisitTimeValue = document.getElementById("nextVisitTimeValue");
  const nextUrlValue = document.getElementById("nextUrlValue");

  // Load saved URLs and status when popup opens
  function loadState() {
    // Get saved URLs
    chrome.storage.local.get(["urls"], (result) => {
      if (result.urls && Array.isArray(result.urls)) {
        urlList.value = result.urls.join("\n");
      }
    });

    // Get saved status
    chrome.storage.local.get(
      ["status", "nextVisitTime", "nextVisitUrl"],
      (result) => {
        updateStatusUI(
          result.status || "stopped",
          result.nextVisitTime,
          result.nextVisitUrl
        );
      }
    );
  }

  // Update the UI based on status
  function updateStatusUI(status, nextVisitTime, nextVisitUrl) {
    if (status === "running") {
      statusValue.textContent = "Running";
      statusValue.className = "running";
      startButton.disabled = true;
      stopButton.disabled = false;

      if (nextVisitTime && nextVisitUrl) {
        const visitTime = new Date(nextVisitTime);
        nextVisitTimeValue.textContent = visitTime.toLocaleTimeString();
        nextUrlValue.textContent = nextVisitUrl;
      } else {
        nextVisitTimeValue.textContent = "Scheduling...";
        nextUrlValue.textContent = "Scheduling...";
      }
    } else {
      statusValue.textContent = "Stopped";
      statusValue.className = "stopped";
      startButton.disabled = false;
      stopButton.disabled = true;
      nextVisitTimeValue.textContent = "N/A";
      nextUrlValue.textContent = "N/A";
    }
  }

  // Save button click
  saveButton.addEventListener("click", () => {
    const urls = urlList.value
      .split("\n")
      .map((url) => url.trim())
      .filter(
        (url) =>
          url.length > 0 &&
          (url.startsWith("http://") || url.startsWith("https://"))
      );

    if (urls.length === 0) {
      // Using a custom alert/message would be better, but for simplicity:
      urlList.style.borderColor = "red";
      urlList.placeholder =
        "Please enter at least one valid URL starting with http:// or https://";
      return;
    }

    urlList.style.borderColor = ""; // Reset border
    chrome.storage.local.set({ urls: urls }, () => {
      console.log("URLs saved");
      saveButton.textContent = "Saved!";
      setTimeout(() => {
        saveButton.textContent = "Save URLs";
      }, 1500);
    });
  });

  // Start button click
  startButton.addEventListener("click", () => {
    // Ensure URLs are saved before starting
    saveButton.click();

    // Check if there are URLs saved
    chrome.storage.local.get(["urls"], (result) => {
      if (!result.urls || result.urls.length === 0) {
        urlList.style.borderColor = "red";
        urlList.placeholder = "Please save some valid URLs before starting.";
        return;
      }
      // Send message to background script to start
      chrome.runtime.sendMessage({ command: "start" }, (response) => {
        if (response && response.status === "running") {
          updateStatusUI(
            response.status,
            response.nextVisitTime,
            response.nextVisitUrl
          );
        }
      });
    });
  });

  // Stop button click
  stopButton.addEventListener("click", () => {
    // Send message to background script to stop
    chrome.runtime.sendMessage({ command: "stop" }, (response) => {
      if (response && response.status === "stopped") {
        updateStatusUI(response.status, null, null);
      }
    });
  });

  // Listen for status updates from background script
  // This helps if the popup is open when an alarm fires
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.command === "updateStatus") {
      updateStatusUI(
        message.status,
        message.nextVisitTime,
        message.nextVisitUrl
      );
    }
  });

  // Load initial state
  loadState();
});
