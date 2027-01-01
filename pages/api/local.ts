import { switches } from "@utils/featureSettings";
import { isNllb } from "@utils/nllbVersions";
import { nllbResponse } from "@utils/nllb";
import { textLimit } from "@utils/limits";
import { googleResponse } from "@utils/googleLegacy";
import { llmResponse } from "@utils/llm";
import type { NextApiRequest, NextApiResponse } from "next";
import { isValidCode, LanguageType } from "lingva-scraper";
import { translationProvider } from "lingva-scraper/dist/providers";
import { getTranslationWithDetection } from "lingva-scraper/dist/server";
import { engineEnabled } from "@utils/translationEngines";

export const config = { api: { bodyParser: { sizeLimit: "1mb" } } };

export default async function translate(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "POST") return res.status(405).end();
    const { source, target, text, engine = translationProvider(), context, useContext } = req.body ?? {};
    if (!isNllb(engine) && !engineEnabled(engine)) return res.status(503).json({ error: "Translation provider is unavailable. Check the server configuration." });
    if (typeof text !== "string" || !text.trim() || text.length > textLimit(engine) ||
        typeof source !== "string" || typeof target !== "string" ||
        !isValidCode(source, LanguageType.SOURCE) || !isValidCode(target, LanguageType.TARGET))
        return res.status(400).json({ error: "Langues ou texte invalides." });

    const flags = switches();
    if (["files", "audio", "books"].includes(req.body.feature) && !flags[req.body.feature])
        return res.status(403).json({ error: "Fonction désactivée." });
    if (flags[engine] === false) return res.status(403).json({ error: "Moteur désactivé." });
    if (isNllb(engine)) return nllbResponse(res, source, target, text, engine);
    if (engine === "google-scraper")
        return googleResponse(res, source, target, text);
    if (engine !== "libretranslate" && engine !== "google-cloud")
        return llmResponse(res, engine, text, source, target, context, useContext !== false, false, req.body.feature === "books");

    const pieces = text.split(/(\r\n|\r|\n)/);
    if (pieces.filter(part => /\p{L}/u.test(part)).length > 100)
        return res.status(413).json({ error: "Limite de 100 lignes à traduire." });
    try {
        for (let i = 0; i < pieces.length; i += 2) {
            const line = pieces[i];
            if (!/\p{L}/u.test(line)) continue;
            if (res.destroyed) return;
            const result = await getTranslationWithDetection(source, target, line.trim(), engine);
            pieces[i] = line.replace(/\S.*\S|\S/s, () => result.translation.trim());
        }
        return res.json({ translation: pieces.join("") });
    } catch {
        return res.status(502).json({ error: "Vérifiez les modèles LibreTranslate et choisissez la langue source manuellement." });
    }
}
