// background.js (Service Worker)

const ALARM_NAME = "visitAlarm";

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.command === "start") {
    startCycle(sendResponse);
    return true; // Indicates asynchronous response
  } else if (request.command === "stop") {
    stopCycle(sendResponse);
    return true; // Indicates asynchronous response
  }
});

async function startCycle(sendResponse) {
  console.log("Starting cycle...");
  await chrome.storage.local.set({ status: "running" });
  const details = await scheduleNextVisit();
  sendResponse({
    status: "running",
    nextVisitTime: details ? details.nextVisitTime : null,
    nextVisitUrl: details ? details.nextVisitUrl : null,
  });
}

async function stopCycle(sendResponse) {
  console.log("Stopping cycle...");
  await chrome.alarms.clear(ALARM_NAME);
  await chrome.storage.local.set({
    status: "stopped",
    nextVisitTime: null,
    nextVisitUrl: null,
  });
  // Send status update to popup if it's open
  updatePopupStatus("stopped", null, null);
  if (sendResponse) {
    sendResponse({ status: "stopped" });
  }
}

// Listen for the alarm
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    executeVisit();
  }
});

async function scheduleNextVisit() {
  try {
    const { status, urls } = await chrome.storage.local.get(["status", "urls"]);

    if (status !== "running" || !urls || urls.length === 0) {
      console.log("Not running or no URLs, stopping.");
      stopCycle(null);
      return null;
    }

    // Pick a random URL
    const nextVisitUrl = urls[Math.floor(Math.random() * urls.length)];

    // ===============================================
    // NEW CHAOTIC TIME ALGORITHM
    // ===============================================
    // Most visits will be 1-3 minutes, with occasional
    // random spikes up to 15 minutes.
    const minTime = 1; // 1 minute
    const maxTime = 15; // 15 minutes

    // Use Math.pow to skew the random number.
    // A power of 2 or 3 makes it *much* more likely to get
    // a low number (e.g., 0.1) than a high one (e.g., 0.9).
    // This creates a "burst" pattern (mostly short delays, rare long ones).
    const skewedRandom = Math.pow(Math.random(), 3);

    const randomDelayInMinutes = minTime + skewedRandom * (maxTime - minTime);
    const nextVisitTime = Date.now() + randomDelayInMinutes * 60000;
    // ===============================================

    // Create the alarm
    chrome.alarms.create(ALARM_NAME, { delayInMinutes: randomDelayInMinutes });

    // Save state
    await chrome.storage.local.set({ nextVisitTime, nextVisitUrl });

    // Send status update to popup if it's open
    updatePopupStatus("running", nextVisitTime, nextVisitUrl);

    console.log(
      `Scheduled visit to ${nextVisitUrl} in ${randomDelayInMinutes.toFixed(
        2
      )} minutes.`
    );
    return { nextVisitTime, nextVisitUrl };
  } catch (error) {
    console.error("Error scheduling next visit:", error);
    return null;
  }
}

async function executeVisit() {
  try {
    // ===============================================
    // NEW CHAOTIC "GO/NO-GO" DECISION
    // ===============================================
    // There's only a 75% chance we'll *actually* visit.
    // 25% of the time, we "get distracted" and skip.
    const visitProbability = 0.75;

    if (Math.random() < visitProbability) {
      // --- We decided to VISIT ---
      const { nextVisitUrl, status } = await chrome.storage.local.get([
        "nextVisitUrl",
        "status",
      ]);

      if (status !== "running" || !nextVisitUrl) {
        console.log("Alarm fired but not running or no URL.");
      } else {
        console.log(`Executing visit to: ${nextVisitUrl}`);

        // Create the tab (in the background)
        chrome.tabs.create({ url: nextVisitUrl, active: false }, (tab) => {
          // After tab is created, inject the content script
          chrome.scripting.executeScript(
            {
              target: { tabId: tab.id },
              files: ["content.js"],
            },
            () => {
              if (chrome.runtime.lastError) {
                console.error(
                  "Error injecting script:",
                  chrome.runtime.lastError.message
                );
              } else {
                console.log("Injected content script.");
              }
            }
          );
        });
      }
    } else {
      // --- We decided to SKIP ---
      console.log("Chaos Mode: Decided to SKIP this cycle.");
    }

    // ===============================================

    // REGARDLESS of visit or skip, schedule the next alarm
    // to continue the loop.
    await scheduleNextVisit();
  } catch (error) {
    console.error("Error executing visit:", error);
    // Reschedule even if there was an error
    await scheduleNextVisit();
  }
}

// Function to send status updates to the popup
function updatePopupStatus(status, nextVisitTime, nextVisitUrl) {
  chrome.runtime
    .sendMessage({
      command: "updateStatus",
      status: status,
      nextVisitTime: nextVisitTime,
      nextVisitUrl: nextVisitUrl,
    })
    .catch((err) => {
      // Suppress "Receiving end does not exist" error (popup is just closed)
      if (err.message.includes("Receiving end does not exist")) {
        // This is expected if the popup isn't open
      } else {
        console.error("Error sending message to popup:", err);
      }
    });
}
