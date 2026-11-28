/**
 * The app's entry point with the made-up shows and episodes added. Built in
 * place of main.tsx by a development build with BOTTLENOSE_SAMPLES set (see
 * scripts/build.ts); never part of a production build.
 */
// In this order: the samples go in before the app starts and reads what's
// saved on the device.
import "./install_samples.ts";
import "./main.tsx";
