import { translationProvider } from "lingva-scraper/dist/providers";
import { switches } from "./featureSettings";
import { engines } from "./engineSettings";

export const offline = () => process.env.LINGVA_OFFLINE === "1";

export function availableEngines(): Record<string, string> {
    const configured = translationProvider();
    const available: Record<string, string> = {};
    if (configured === "libretranslate" || process.env.LINGVA_LIBRETRANSLATE_URL)
        available.libretranslate = "LibreTranslate";
    if (offline()) return available;
    if (process.env.LINGVA_GOOGLE_API_KEY) available["google-cloud"] = "Google Cloud Translation";
    if (configured === "google-scraper" || switches()["google-scraper"])
        available["google-scraper"] = "Google Translate";
    for (const [id, config] of Object.entries(engines()))
        if (config.url && config.model) available[id] = config.model;
    return available;
}

export function engineEnabled(engine: unknown): engine is string {
    return typeof engine === "string" && Object.prototype.hasOwnProperty.call(availableEngines(), engine);
}
