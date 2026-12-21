// Words for lengths of time.

/** A day's daylight: "9 h 15 min". */
export function formatLength(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}

/** A gain or a loss: "+2 min 31 s", "−1 min 30 s". */
export function formatGain(ms: number): string {
  const sign = ms < 0 ? "−" : "+";
  const seconds = Math.round(Math.abs(ms) / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return sign + [m ? `${m} min` : "", s || !m ? `${s} s` : ""].filter(Boolean).join(" ");
}
