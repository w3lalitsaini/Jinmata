export function showToast(message, type = "success", durationMs = 3400) {
  const msg = String(message || "").trim();
  if (!msg) return { dismiss() {}, update() {} };

  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    container.setAttribute("aria-live", "polite");
    container.setAttribute("aria-atomic", "false");
    document.body.appendChild(container);
  }

  // Deduplicate identical active toast
  const existing = Array.from(container.querySelectorAll(".toast")).find(
    (n) => n.dataset.key === `${type}:${msg}`
  );
  if (existing) {
    return {
      dismiss: () => existing.remove(),
      update: () => {}
    };
  }

  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.dataset.key = `${type}:${msg}`;
  el.setAttribute("role", type === "error" ? "alert" : "status");

  const span = document.createElement("span");
  span.textContent = msg;

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "toast-close";
  closeBtn.setAttribute("aria-label", "Dismiss notification");
  closeBtn.textContent = "×";
  closeBtn.onclick = () => el.remove();

  el.appendChild(span);
  el.appendChild(closeBtn);
  container.appendChild(el);

  let timer = null;
  if (type !== "loading" && durationMs > 0) {
    timer = setTimeout(() => el.remove(), durationMs);
  }

  return {
    dismiss() {
      if (timer) clearTimeout(timer);
      el.remove();
    },
    update(newMsg, newType = "success") {
      if (timer) clearTimeout(timer);
      el.className = `toast ${newType}`;
      el.dataset.key = `${newType}:${newMsg}`;
      span.textContent = newMsg;
      timer = setTimeout(() => el.remove(), 3400);
    }
  };
}
