import { api } from "../core/api.js";
import { initEdNavbar } from "../components/ed-navbar.js";
import { initEdFooter } from "../components/ed-footer.js";
import { getCurrentUser } from "../core/auth.js";
import { showToast } from "../components/toast.js";
import { escapeHtml } from "../utils/sanitize.js";

async function initReservation() {
  await initEdNavbar("/reservation");
  initEdFooter();

  const user = await getCurrentUser();
  if (user) {
    document.getElementById("r-name").value = user.name || "";
    document.getElementById("r-email").value = user.email || "";
    document.getElementById("r-phone").value = user.phone || "";
  }

  const dateInput = document.getElementById("r-date");
  const today = new Date().toISOString().slice(0, 10);
  dateInput.min = today;
  dateInput.value = today;

  async function loadSlots() {
    const slotsEl = document.getElementById("res-slots");
    document.getElementById("r-slot").value = "";
    try {
      const res = await api.get(`/reservations/availability?date=${encodeURIComponent(dateInput.value)}`);
      const slots = res.data.availability || [];
      slotsEl.innerHTML = slots
        .map(
          (s) => `
        <button type="button" class="slot-btn" data-slot="${escapeHtml(s.timeSlot)}" ${!s.isAvailable ? "disabled" : ""}>
          <div style="font-weight:600;">${escapeHtml(s.timeSlot)}</div>
          <div style="font-size:0.74rem;color:var(--stone);">${s.remainingSeats} seats left</div>
        </button>
      `
        )
        .join("");
    } catch (err) {
      slotsEl.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
    }
  }

  dateInput.addEventListener("change", loadSlots);
  document.getElementById("res-slots").addEventListener("click", (e) => {
    const btn = e.target.closest(".slot-btn");
    if (!btn || btn.disabled) return;
    document.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
    document.getElementById("r-slot").value = btn.dataset.slot;
  });

  document.getElementById("reservation-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.timeSlot.value) {
      showToast("Please select a time slot", "error");
      return;
    }
    const btn = f.querySelector('button[type="submit"]');
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Confirming Reservation...";
    try {
      const res = await api.post("/reservations", {
        customerName: f.customerName.value,
        email: f.email.value,
        phone: f.phone.value,
        date: f.date.value,
        timeSlot: f.timeSlot.value,
        guests: Number(f.guests.value),
        specialRequests: f.specialRequests.value
      });
      showToast(`Reservation ${res.data.reservation.reservationCode} submitted!`);
      f.reset();
      dateInput.value = today;
      await loadSlots();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  });

  await loadSlots();
}

initReservation();
