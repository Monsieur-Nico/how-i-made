/**
 * Lets visitors keep this page as an app on their phone or computer:
 * an offline worker, plus an "Install app" button where the browser offers one
 * and a short Add to Home Screen hint on iPhone and iPad, which don't.
 */
export type InstallMode = "hidden" | "ios-hint" | "prompt";

export function installMode(env: { ua: string; standalone: boolean; touchPoints: number }): InstallMode {
  if (env.standalone) return "hidden";
  // iPadOS reports itself as a Mac; only the iPad has a touch screen.
  const ios = /iPhone|iPad|iPod/.test(env.ua) || (/Macintosh/.test(env.ua) && env.touchPoints > 1);
  return ios ? "ios-hint" : "prompt";
}

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function setupInstall(el: HTMLElement) {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  const mode = installMode({
    ua: navigator.userAgent,
    standalone:
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    touchPoints: navigator.maxTouchPoints,
  });

  if (mode === "ios-hint") {
    el.innerHTML = `<p>Keep it on your phone: tap <b>Share</b>, then <b>Add to Home Screen</b>.</p>`;
    el.hidden = false;
    return;
  }
  if (mode === "hidden") return;

  el.innerHTML = `<button type="button">Install app</button><p>Opens from your home screen and works offline.</p>`;
  const button = el.querySelector("button")!;
  let offer: InstallPrompt | null = null;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    offer = e as InstallPrompt;
    el.hidden = false;
  });
  window.addEventListener("appinstalled", () => (el.hidden = true));
  button.addEventListener("click", async () => {
    if (!offer) return;
    const current = offer;
    offer = null;
    el.hidden = true;
    await current.prompt();
  });
}
