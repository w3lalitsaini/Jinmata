export function openModal(html) {
  let overlay = document.getElementById("modal-overlay");
  let box = document.getElementById("modal-box");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "modal-overlay";
    overlay.className = "overlay";
    document.body.appendChild(overlay);
  }
  if (!box) {
    box = document.createElement("div");
    box.id = "modal-box";
    box.className = "modal";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    document.body.appendChild(box);
  }
  box.innerHTML = html;
  overlay.classList.remove("hidden");
  box.classList.remove("hidden");
  overlay.onclick = closeModal;
}

export function closeModal() {
  const overlay = document.getElementById("modal-overlay");
  const box = document.getElementById("modal-box");
  if (overlay) overlay.classList.add("hidden");
  if (box) {
    box.classList.add("hidden");
    box.innerHTML = "";
  }
}
