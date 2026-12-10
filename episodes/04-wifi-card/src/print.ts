/**
 * What the Print button does. Safari on iPhone and iPad blocks a page that opens its print dialog
 * a second time ("prevent this page from…"), so there it opens the share sheet with the card as
 * an image instead: Print, AirDrop, Photos and Messages are all in it. Everywhere else it prints
 * the A6 card.
 */
import { isAppleMobile } from "./install";

export type PrintMethod = "share" | "print";

export function printMethod(env: { ua: string; touchPoints: number; canShareFiles: boolean }): PrintMethod {
  return env.canShareFiles && isAppleMobile(env.ua, env.touchPoints) ? "share" : "print";
}
