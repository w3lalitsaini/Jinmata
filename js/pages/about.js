import { api } from "../core/api.js";
import { initNavbar } from "../components/navbar.js";
import { initFooter } from "../components/footer.js";

async function initAbout() {
  await initNavbar("/about");
  initFooter();
  try {
    const res = await api.get("/settings");
    const about = res.data.settings?.about;
    if (about?.storyTitle) document.getElementById("about-title").textContent = about.storyTitle;
    if (about?.storyText) document.getElementById("about-story").textContent = about.storyText;
    if (about?.philosophyText) document.getElementById("about-philosophy").textContent = about.philosophyText;
  } catch {
    // Keep default copy
  }
}

initAbout();
