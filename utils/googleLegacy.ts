import { splitPassages, passageLimit } from "./limits";
import type { NextApiResponse } from "next";
import { getLegacyGoogleTranslation, LangCode, TranslationInfo, TranslationProviderError } from "lingva-scraper";
import { enrichTranslation } from "lingva-scraper/dist/server";
import { engineEnabled } from "./translationEngines";
import { translationWithAudio } from "./translationResponse";

export async function googleResponse(res: NextApiResponse, source: LangCode<"source">,
    target: LangCode<"target">, text: string, withDetails = false) {
    if (!engineEnabled("google-scraper"))
        return res.status(503).json({ error: "Google historique est désactivé sur ce serveur." });

    const pieces = splitPassages(text, passageLimit("google-scraper"));
    let translation = "";
    let info: TranslationInfo | null = null;
    try {
        for (const piece of pieces) {
            if (res.destroyed) return;
            if (!/\p{L}/u.test(piece)) { translation += piece; continue; }
            const result = await getLegacyGoogleTranslation(source, target, piece.trim());
            if (!info) info = result.info;
            translation += piece.replace(piece.trim(), () => result.translation);
        }
        if (withDetails) {
            const detected = info?.detectedSource;
            const metadata = pieces.length === 1 ? info : { pronunciation: {}, definitions: [], examples: [], similar: [], extraTranslations: [], detectedSource: detected };
            const result = await enrichTranslation(source, target, text, { translation, info: metadata });
            return res.json(await translationWithAudio(source, target, text, result));
        }
        return res.json({ translation, info: null, audio: {} });
    } catch (error) {
        const status = error instanceof TranslationProviderError ? error.status : undefined;
        if (status === 429 || status === 403)
            return res.status(status).json({ error: "Google refuse ou limite les requêtes (" + status + "). Réessayez plus tard ou sélectionnez LibreTranslate." });
        return res.status(502).json({ error: "Google historique indisponible. Aucun autre moteur n’a été utilisé." });
    }
}
