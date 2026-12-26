import { Capacitor, registerPlugin } from "@capacitor/core";

export const isAndroid = Capacitor.getPlatform() === "android";
export const AndroidActions = registerPlugin("AndroidActions");
export const localModel = registerPlugin("LocalModel");

export function haptic(success = false) {
  if (isAndroid) AndroidActions.feedback({ success }).catch(() => {});
}
