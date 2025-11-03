// ==== HUMAN-LIKE SMART AUTO VISITOR ====

// Returns a "human-like" random interval (in minutes)
function getSmarterInterval() {
  const chance = Math.random();

  if (chance < 0.6) {
    // 60% chance of a short interval
    return 3 + Math.random() * 5; // 3–8 min
  } else if (chance < 0.9) {
    // 30% chance of a medium interval
    return 8 + Math.random() * 6; // 8–14 min
  } else {
    // 10% chance of a longer break (as if distracted)
    return 14 + Math.random() * 8; // 14–22 min
  }
}

// Simple in-memory visit history (not persisted)
let visitHistory = {};

// Smart URL picker – avoids revisiting the same page too soon
async function pickUrlSmartly(urls) {
  const now = Date.now();
  const oneHour = 60 * 60 * 1000;

  // Filter URLs not visited in the last hour
  const safeUrls = urls.filter(
    (url) => !visitHistory[url] || now - visitHistory[url] > oneHour
  );

  const chosen =
    safeUrls.length > 0
      ? safeUrls[Math.floor(Math.random() * safeUrls.length)]
      : urls[Math.floor(Math.random() * urls.length)];

  visitHistory[chosen] = now;
  return chosen;
}

// Simulate human behavior inside the page (scrolls, waits, etc.)
function simulateHumanBehavior() {
  const randomDelay = (min, max) =>
    new Promise((r) => setTimeout(r, Math.random() * (max - min) + min));

  const randomScroll = () => {
    const scrollAmount = Math.random() * document.body.scrollHeight * 0.8;
    window.scrollTo({ top: scrollAmount, behavior: "smooth" });
  };

  (async () => {
    // Wait a few seconds before doing anything
    await randomDelay(2000, 7000);
    randomScroll();

    // Maybe scroll again or pause longer
    if (Math.random() > 0.5) {
      await randomDelay(4000, 9000);
      randomScroll();
    }

    // Maybe hover or move randomly
    if (Math.random() > 0.7) {
      const evt = new MouseEvent("mousemove", {
        clientX: Math.random() * window.innerWidth,
        clientY: Math.random() * window.innerHeight,
      });
      document.dispatchEvent(evt);
    }
  })();
}

// Main task: visit a random page
async function visitRandomPage() {
  const data = await chrome.storage.local.get(["urls", "isRunning"]);

  if (!data.isRunning || !data.urls || data.urls.length === 0) {
    console.log("Stopping: Not running or no URLs.");
    await chrome.alarms.clear("visitPage");
    await chrome.storage.local.set({ nextVisit: null });
    return;
  }

  // Pick a random URL smartly
  const randomUrl = await pickUrlSmartly(data.urls);

  // Reuse existing Fiverr tab or open a new one
  let [tab] = await chrome.tabs.query({ url: "*://*.fiverr.com/*" });

  if (tab) {
    chrome.tabs.update(tab.id, { url: randomUrl, active: false });
  } else {
    tab = await chrome.tabs.create({ url: randomUrl, active: false });
  }

  // Inject human-like scrolling/interaction after page loads
  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: simulateHumanBehavior,
  });

  // Schedule next visit
  const delayInMinutes = getSmarterInterval();
  const nextVisitTime = Date.now() + delayInMinutes * 60000;

  chrome.alarms.create("visitPage", { when: nextVisitTime });
  await chrome.storage.local.set({ nextVisit: nextVisitTime });

  console.log(
    `Visited: ${randomUrl}\nNext visit in ${delayInMinutes.toFixed(1)} min.`
  );
}

// Handle messages from popup (Start / Stop)
chrome.runtime.onMessage.addListener((message) => {
  if (message.command === "start") {
    console.log("Starting service...");
    chrome.storage.local.set({ isRunning: true });
    chrome.alarms.create("visitPage", { delayInMinutes: 0.1 }); // start soon
  } else if (message.command === "stop") {
    console.log("Stopping service...");
    chrome.storage.local.set({ isRunning: false, nextVisit: null });
    chrome.alarms.clear("visitPage");
  }
});

// Triggered when an alarm fires
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "visitPage") {
    visitRandomPage();
  }
});

// Clear alarms when browser starts if not running
chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.get("isRunning", (data) => {
    if (!data.isRunning) chrome.alarms.clearAll();
  });
});
