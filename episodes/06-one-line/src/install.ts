/**
 * Lets visitors keep this page as an app on their phone or computer:
 * an offline worker, a banner at the bottom of the screen and a card under the page.
 * Android and desktop browsers get an Install button; iPhone and iPad, which have no
 * install prompt, get the Share → Add to Home Screen steps with Safari's own icons.
 */
export type InstallMode = "hidden" | "ios-hint" | "prompt";

/** iPhone, iPad or iPod. iPadOS reports itself as a Mac; only the iPad has a touch screen. */
export function isAppleMobile(ua: string, touchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

export function installMode(env: { ua: string; standalone: boolean; touchPoints: number }): InstallMode {
  if (env.standalone) return "hidden";
  return isAppleMobile(env.ua, env.touchPoints) ? "ios-hint" : "prompt";
}

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Safari's Share icon: a box with an arrow pointing up out of it. */
const SHARE_ICON = `<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"/></svg>`;
/** Safari's Add to Home Screen icon: a plus in a rounded square. */
const ADD_ICON = `<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>`;
const IOS_STEPS = `Tap ${SHARE_ICON} <b>Share</b>, then ${ADD_ICON} <b>Add to Home Screen</b>.`;

export function setupInstall(card: HTMLElement, name: string) {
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
  if (mode === "hidden") return;

  const ios = mode === "ios-hint";
  const dismissedKey = `install-dismissed:${location.pathname}`;
  const dismissed = () => {
    try {
      return localStorage.getItem(dismissedKey) === "1";
    } catch {
      return false;
    }
  };
  const icon = `<img src="./icon-192.png" alt="" width="48" height="48" />`;

  card.innerHTML = `
    ${icon}
    <div class="install-text">
      <p class="install-title">Keep it on your phone</p>
      <p>${ios ? IOS_STEPS : "Opens from your home screen and works offline."}</p>
    </div>
    ${ios ? "" : `<button type="button" class="primary">Install app</button>`}`;

  const banner = document.createElement("section");
  banner.className = "install-banner";
  banner.setAttribute("aria-label", "Get the app");
  banner.hidden = true;
  banner.innerHTML = `
    ${icon}
    <div class="install-text">
      <p class="install-title">${name}</p>
      <p>${ios ? IOS_STEPS : "Install the app. It works offline."}</p>
    </div>
    ${ios ? "" : `<button type="button" class="primary">Install</button>`}
    <button type="button" class="install-close" aria-label="Not now">×</button>`;
  document.body.append(banner);

  const showBanner = (show: boolean) => {
    banner.hidden = !show;
    document.body.classList.toggle("has-install-banner", show);
  };
  banner.querySelector(".install-close")!.addEventListener("click", () => {
    try {
      localStorage.setItem(dismissedKey, "1");
    } catch {
      // Private browsing: the banner simply comes back next visit.
    }
    showBanner(false);
  });

  if (ios) {
    card.hidden = false;
    showBanner(!dismissed());
    return;
  }

  let offer: InstallPrompt | null = null;
  const hideAll = () => {
    card.hidden = true;
    showBanner(false);
  };
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    offer = e as InstallPrompt;
    card.hidden = false;
    showBanner(!dismissed());
  });
  window.addEventListener("appinstalled", hideAll);
  for (const button of [card, banner].map((el) => el.querySelector<HTMLButtonElement>("button.primary")!)) {
    button.addEventListener("click", async () => {
      if (!offer) return;
      const current = offer;
      offer = null;
      hideAll();
      await current.prompt();
    });
  }
}
