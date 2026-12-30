import { existsSync, renameSync, writeFileSync } from "fs";
import path from "path";
import { fields, serverFields, ServerValues, validateServer } from "./serverFields";

const root = () => process.env.LINGVA_SETTINGS_DIR || "/home/libretranslate/.local";
export function runningSettings() {
    return validateServer(Object.fromEntries(fields.map(key =>
        [key, Number(process.env[key] || serverFields[key][1])])) as ServerValues);
}
export function saveServer(input: ServerValues) {
    const values = validateServer(input);
    if (values.LINGVA_OFFLINE && !runningSettings().LINGVA_OFFLINE && process.env.LINGVA_DICTIONARY_MODE === "local") {
        const directory = process.env.LINGVA_DICTIONARY_DIR || path.join("/home/libretranslate/.local", "share/lingva-dictionaries");
        const languages = (process.env.LINGVA_DICTIONARY_LANGUAGES || "en,fr").split(",").map(code => code.trim()).filter(Boolean);
        if (!languages.every(code => /^[a-z]+$/.test(code) && existsSync(path.join(directory, code + ".sqlite3"))))
            throw Error("Missing dictionaries");
    }
    const file = path.join(root(), "server.json");
    writeFileSync(file + ".tmp", JSON.stringify(values), { mode: 0o600 });
    renameSync(file + ".tmp", file);
}
