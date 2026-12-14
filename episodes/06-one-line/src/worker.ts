// Does the heavy part off the main thread, so the page stays responsive while it draws.
import { draw } from "./line";

export interface DrawRequest {
  id: number;
  rgba: Uint8ClampedArray;
  w: number;
  h: number;
  dots: number;
}

self.onmessage = (event: MessageEvent<DrawRequest>) => {
  const { id, rgba, w, h, dots } = event.data;
  const result = draw(rgba, w, h, dots);
  (self as unknown as Worker).postMessage({ id, w, h, ...result }, [result.dots.buffer, result.order.buffer]);
};
