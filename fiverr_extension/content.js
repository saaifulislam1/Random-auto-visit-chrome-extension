// content.js
// This script is injected into the target page.

console.log("Auto-Visitor Content Script activated.");

// Total duration to run this script (e.g., 90 seconds)
// This should be less than the minimum visit time (1 min) to be safe,
// but we'll make it 1.5 min just in case.
const ACTIVITY_DURATION_MS = 90 * 1000; // 1.5 minutes
const SCROLL_INTERVAL_MS = 3000; // Scroll every 3 seconds
const MOUSE_MOVE_INTERVAL_MS = 1500; // Move mouse every 1.5 seconds

let pixelsScrolled = 0;
let direction = 1; // 1 for down, -1 for up

function simulateScroll() {
  const pageHeight = document.body.scrollHeight;
  const viewportHeight = window.innerHeight;
  const scrollAmount = viewportHeight * 0.5 * direction; // Scroll half the viewport

  window.scrollBy({
    top: scrollAmount,
    left: 0,
    behavior: "smooth",
  });

  pixelsScrolled += scrollAmount;

  // Change direction if scrolled to bottom or back to top
  if (direction === 1 && pixelsScrolled + viewportHeight >= pageHeight) {
    direction = -1; // Go up
  } else if (direction === -1 && pixelsScrolled <= 0) {
    pixelsScrolled = 0;
    direction = 1; // Go down
  }
}

function simulateMouse() {
  try {
    // Create a new mouse event
    const event = new MouseEvent("mousemove", {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: Math.random() * window.innerWidth,
      clientY: Math.random() * window.innerHeight,
    });
    // Dispatch the event on a random element or the body
    document.body.dispatchEvent(event);
  } catch (e) {
    console.error("Could not simulate mouse move:", e);
  }
}

// Start simulations
const scrollInterval = setInterval(simulateScroll, SCROLL_INTERVAL_MS);
const mouseInterval = setInterval(simulateMouse, MOUSE_MOVE_INTERVAL_MS);

// Stop simulations and close tab after a while
setTimeout(() => {
  console.log(
    "Auto-Visitor: Activity duration over. Stopping simulations and closing tab."
  );
  clearInterval(scrollInterval);
  clearInterval(mouseInterval);

  // This sends a message to the background script, which isn't implemented
  // in this version, but window.close() should work since the tab was
  // opened by a script (background.js).
  window.close();
}, ACTIVITY_DURATION_MS);
