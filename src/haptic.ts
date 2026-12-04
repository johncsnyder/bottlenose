/**
 * Touch feedback (a short buzz, or a tap), in the Android and iOS apps: the
 * phone's own, given by native code (HapticPlugin.java, HapticPlugin.swift),
 * since a web view on an iPhone can give none. On the web, nothing.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";

const plugin = Capacitor.isNativePlatform()
  ? registerPlugin<{ grab(): Promise<void> }>("Haptic")
  : undefined;

/** Something has been taken hold of (a queue item, by its handle). */
export function hapticGrab(): void {
  plugin?.grab().catch(() => {});
}
