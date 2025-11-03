// This script runs inside the Fiverr page

function simulateHumanActivity() {
  // 1. Decide *what* to do
  const action = Math.random(); // A number between 0 and 1

  if (action < 0.7) {
    // 70% chance to scroll
    const pageHeight = document.body.scrollHeight;
    // Scroll to a random spot in the top 80% of the page
    const randomY = Math.floor(Math.random() * pageHeight * 0.8);

    window.scrollTo({
      top: randomY,
      behavior: "smooth", // 'smooth' looks much more human than an instant jump
    });
    console.log("Content Script: Simulated a smooth scroll.");
  } else {
    // 30% chance to do nothing (simulating "reading")
    console.log("Content Script: Simulated 'reading' (no action).");
  }

  // 2. Schedule the *next* random activity
  // This will run again at a random time between 30 and 90 seconds
  const nextActionDelay = (Math.random() * 60 + 30) * 1000;
  setTimeout(simulateHumanActivity, nextActionDelay);
}

// Start the simulation after a small initial delay
setTimeout(simulateHumanActivity, 5000); // Wait 5 seconds after page load
