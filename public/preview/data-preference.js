/* Device-local display preference only. Never store personal data here. */
(() => {
  let preference = null;
  try { preference = localStorage.getItem("salespilot:data-saver:v1"); } catch {}
  const enabled = preference === "on" || (preference !== "off" && Boolean(navigator.connection?.saveData));
  document.documentElement.dataset.spDataSaver = enabled ? "on" : "off";
})();
