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

    // Calculate random time: 1 to 3 minutes
    const minTime = 1;
    const maxTime = 3;
    const randomDelayInMinutes = Math.random() * (maxTime - minTime) + minTime;
    const nextVisitTime = Date.now() + randomDelayInMinutes * 60000;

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
    const { nextVisitUrl, status } = await chrome.storage.local.get([
      "nextVisitUrl",
      "status",
    ]);

    if (status !== "running" || !nextVisitUrl) {
      console.log("Alarm fired but not running or no URL.");
      await scheduleNextVisit(); // Reschedule
      return;
    }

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

    // Schedule the *next* visit to continue the loop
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
