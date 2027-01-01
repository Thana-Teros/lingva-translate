import { switches } from "@utils/featureSettings";
import { isNllb } from "@utils/nllbVersions";
import { nllbResponse } from "@utils/nllb";
import { textLimit } from "@utils/limits";
import { googleResponse } from "@utils/googleLegacy";
import { llmResponse } from "@utils/llm";
import type { NextApiRequest, NextApiResponse } from "next";
import { isValidCode, LanguageType, TranslationProviderError } from "lingva-scraper";
import { translationProvider } from "lingva-scraper/dist/providers";
import { getEnrichedTranslation } from "lingva-scraper/dist/server";
import { engineEnabled } from "@utils/translationEngines";
import { translationWithAudio } from "@utils/translationResponse";

export const config = { api: { bodyParser: { sizeLimit: "1mb" } } };

export default async function text(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "POST") return res.status(405).end();
    const { source, target, query, engine = translationProvider(), context } = req.body ?? {};
    if (!isNllb(engine) && !engineEnabled(engine)) return res.status(503).json({ error: "Translation provider is unavailable. Check the server configuration." });
    if (typeof query !== "string" || !query.trim() || query.length > textLimit(engine) ||
        typeof source !== "string" || typeof target !== "string" ||
        !isValidCode(source, LanguageType.SOURCE) || !isValidCode(target, LanguageType.TARGET))
        return res.status(400).json({ error: "Langues ou texte invalides." });
    const flags = switches();
    if (flags[engine] === false) return res.status(403).json({ error: "Moteur désactivé." });
    if (isNllb(engine)) return nllbResponse(res, source, target, query, engine);
    if (engine === "google-scraper")
        return googleResponse(res, source, target, query, true);
    if (engine !== "libretranslate" && engine !== "google-cloud")
        return llmResponse(res, engine, query, source, target, context, true, true);

    try {
        const result = await getEnrichedTranslation(source, target, query, engine);
        if (!flags.dictionary && result.info) delete result.info.dictionary;
        if (!flags.speech || req.body.deferAudio === true) return res.json({ ...result, audio: {} });
        res.json(await translationWithAudio(source, target, query, result));
    } catch (error) {
        res.status(502).json({ error: error instanceof TranslationProviderError ? error.message : "Traduction indisponible. Vérifiez la langue source et les modèles installés." });
    }
}
