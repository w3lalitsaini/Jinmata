import { api } from "../core/api.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { showToast } from "../components/toast.js";

async function initContact() {
  await initEdNavbar("/contact");
  initEdFooter();

  try {
    const res = await api.get("/settings");
    const c = res.data.settings?.contact;
    if (c) {
      if (c.address) document.getElementById("contact-address").textContent = c.address;
      if (c.businessPhone) document.getElementById("contact-phone").textContent = c.businessPhone;
      if (c.businessEmail) document.getElementById("contact-email").textContent = c.businessEmail;
      if (c.openingHours) document.getElementById("contact-hours").textContent = c.openingHours;
      if (c.googleMapsEmbedUrl) document.getElementById("contact-map").src = c.googleMapsEmbedUrl;
    }
  } catch {
    // Keep defaults
  }

  document.getElementById("contact-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('button[type="submit"]');
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Sending Message...";
    try {
      await api.post("/contact", {
        name: f.name.value,
        email: f.email.value,
        phone: f.phone.value,
        subject: f.subject.value || "General Inquiry",
        message: f.message.value
      });
      showToast("Message sent! We will get back to you soon.");
      f.reset();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  });
}

initContact();
