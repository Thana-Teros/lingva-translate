import { installedModels } from "@utils/installedModels";
import { switches } from "@utils/featureSettings";
import type { NextApiRequest, NextApiResponse } from "next";
import { availableEngines, engineEnabled } from "@utils/translationEngines";
import { getAvailableLanguages } from "lingva-scraper";
import { nllbAvailable } from "@utils/nllb";


export default async function list(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET") return res.status(405).end();

    const engine = req.query?.languages;
    if (engine !== undefined) {
        if (!engineEnabled(engine)) return res.status(400).end();
        try { return res.json(await getAvailableLanguages(engine)); }
        catch { return res.status(503).json({ error: "Translation provider language list is unavailable" }); }
    }
    const available = availableEngines();
    const flags = switches();
    flags.libretranslate = flags.libretranslate && !!available.libretranslate;
    for (const id of Object.keys(available)) if (flags[id] === false) delete available[id];
    const whisper = flags.audio ? Object.keys(installedModels()) : [];
    flags.audio = whisper.length > 0;
    flags.speech = flags.speech && process.env.LINGVA_AUDIO_MODE !== "off";
    flags.dictionary = flags.dictionary && process.env.LINGVA_DICTIONARY_MODE !== "off";
    res.setHeader("X-Lingva-Options", JSON.stringify(flags));
    res.setHeader("X-Lingva-Whisper", whisper.join(","));
    for (const entry of await nllbAvailable()) if (flags[entry.engine]) available[entry.engine] = entry.name;
    res.json(available);
}
