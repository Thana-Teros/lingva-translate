import { LangCode, LanguageType, replaceExceptedCode, TranslationResult } from "lingva-scraper";
import { getPronunciationAudio } from "./speech";

export async function translationWithAudio(source: LangCode<"source">, target: LangCode<"target">,
    query: string, result: TranslationResult) {
    const detected = source === "auto" ? result.info?.detectedSource : source;
    const [original, translation] = await Promise.all([
        detected && detected !== "auto" ? getPronunciationAudio(replaceExceptedCode(LanguageType.TARGET, detected), query) : null,
        getPronunciationAudio(target, result.translation)
    ]);
    return { ...result, audio: { query: original, translation } };
}
