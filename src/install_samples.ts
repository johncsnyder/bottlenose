/** Importing this adds the sample data to the app (see main_samples.tsx). */
import { SAMPLES } from "./sample_data.ts";
import { installSamples } from "./state.ts";

installSamples(SAMPLES);
