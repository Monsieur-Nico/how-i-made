/** The text inside a Wi-Fi QR code: WIFI:T:<type>;S:<name>;P:<password>;H:true;; No browser code. */

export type Security = "WPA" | "WEP" | "nopass";

export interface Network {
  ssid: string;
  password: string;
  /** WPA covers WPA, WPA2 and WPA3; nopass is an open network. */
  security: Security;
  hidden: boolean;
}

/** Backslash, semicolon, comma, colon and double quote mean something in the format, so each gets a backslash. */
export function escapeField(value: string): string {
  return value.replace(/[\\;,:"]/g, (c) => `\\${c}`);
}

export function wifiPayload({ ssid, password, security, hidden }: Network): string | null {
  if (!ssid.trim()) return null;
  const parts = [`T:${security}`, `S:${escapeField(ssid)}`];
  if (security !== "nopass") parts.push(`P:${escapeField(password)}`);
  if (hidden) parts.push("H:true");
  return `WIFI:${parts.join(";")};;`;
}
