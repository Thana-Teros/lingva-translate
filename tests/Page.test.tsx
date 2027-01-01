import { render, screen, waitFor, act } from "./reactUtils";
import userEvent from "@testing-library/user-event";
import { localStorageSetMock } from "@mocks/localStorage";
import { routerMock } from "@mocks/next";
import {
    fullInfoMock,
    simpleInfoMock,
    pronunciationInfoMock,
    translationMock,
    audioMock,
    initialMock,
    initialAutoMock
} from "@mocks/data";
import Page, { ResponseType } from "@pages/[[...slug]]";

beforeEach(() => {
    routerMock.push.mockReset();
});

it("loads the layout correctly", async () => {
    render(<Page type={ResponseType.HOME} />);

    expect(screen.getByRole("link", { name: /aller au contenu/i })).toBeEnabled();
    expect(await screen.findByRole("img", { name: /logo/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /activer le thème/i })).toBeEnabled();
    expect(screen.getByRole("link", { name: /github/i })).toBeEnabled();
    expect(screen.getByText(/\xA9 2026 Thana-Teros et contributeurs/)).toBeVisible();
    expect(screen.getByText(/Original \xA9 2021 thedaviddelta et contributeurs/)).toBeVisible();
});

it("switches the page on translate button click", async () => {
    const user = userEvent.setup();
    render(<Page type={ResponseType.HOME} />);

    const query = screen.getByRole("textbox", { name: /texte à traduire/i });
    await waitFor(() => user.type(query, "Random query"));
    const translate = screen.getByRole("button", { name: /^traduire$/i });
    await waitFor(() => user.click(translate));

    expect(routerMock.push).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/chargement de la traduction/i)).toBeInTheDocument();
});

it("doesn't switch the page if nothing has changed", async () => {
    const user = userEvent.setup();
    render(<Page type={ResponseType.SUCCESS} initial={initialMock} translation={translationMock} info={simpleInfoMock} audio={audioMock} />);

    const translate = screen.getByRole("button", { name: /^traduire$/i });
    await waitFor(() => user.click(translate));

    expect(routerMock.push).not.toHaveBeenCalled();
    expect(screen.queryByText(/chargement de la traduction/i)).not.toBeInTheDocument();
});

it("stores auto state in localStorage", async () => {
    const user = userEvent.setup();
    render(<Page type={ResponseType.HOME} />);

    const switchAuto = screen.getByRole("button", { name: /traduction automatique/i });

    await waitFor(() => user.click(switchAuto));
    expect(localStorageSetMock).toHaveBeenLastCalledWith("isauto", "true");
    await waitFor(() => user.click(switchAuto));
    expect(localStorageSetMock).toHaveBeenLastCalledWith("isauto", "false");
});

it("switches the page on query change if auto is enabled", async () => {
    jest.useFakeTimers();

    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<Page type={ResponseType.HOME} />);

    const switchAuto = screen.getByRole("button", { name: /traduction automatique/i });
    await waitFor(() => user.click(switchAuto));
    const query = screen.getByRole("textbox", { name: /texte à traduire/i });
    await waitFor(() => user.type(query, "Random query"));

    await waitFor(() => expect(routerMock.push).not.toHaveBeenCalled());
    expect(screen.queryByText(/chargement de la traduction/i)).not.toBeInTheDocument();

    act(() => {
        jest.advanceTimersByTime(1000);
    });

    await waitFor(() => expect(routerMock.push).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/chargement de la traduction/i)).toBeInTheDocument();

    jest.useRealTimers();
});

it("switches the page on language change if auto is enabled", async () => {
    const user = userEvent.setup();
    render(<Page type={ResponseType.SUCCESS} translation={translationMock} initial={initialAutoMock} info={simpleInfoMock} audio={audioMock} />);

    const switchAuto = screen.getByRole("button", { name: /traduction automatique/i });
    await waitFor(() => user.click(switchAuto));

    const source = screen.getByRole("combobox", { name: /langue source/i });

    const sourceVal = "eo";
    await waitFor(() => user.selectOptions(source, sourceVal));
    expect(source).toHaveValue(sourceVal);

    await waitFor(() => expect(routerMock.push).toHaveBeenCalledTimes(1));
    expect(localStorageSetMock).toHaveBeenCalledWith("source", sourceVal);
});

it("doesn't switch the page on language change on the start page", async () => {
    const user = userEvent.setup();
    render(<Page type={ResponseType.HOME} />);

    const switchAuto = screen.getByRole("button", { name: /traduction automatique/i });
    await waitFor(() => user.click(switchAuto));

    const source = screen.getByRole("combobox", { name: /langue source/i });

    const sourceVal = "eo";
    await waitFor(() => user.selectOptions(source, sourceVal));
    expect(source).toHaveValue(sourceVal);

    await waitFor(() => expect(routerMock.push).not.toHaveBeenCalled());
});

it("switches languages & translations", async () => {
    const user = userEvent.setup();
    render(<Page type={ResponseType.SUCCESS} translation={translationMock} initial={initialMock} info={fullInfoMock} audio={audioMock} />);

    const switchAuto = screen.getByRole("button", { name: /traduction automatique/i });
    await waitFor(() => user.click(switchAuto));

    const btnSwitch = screen.getByRole("button", { name: /inverser les langues/i });
    await waitFor(() => user.click(btnSwitch));

    expect(screen.getByRole("combobox", { name: /langue source/i })).toHaveValue(initialMock.target);
    expect(screen.getByRole("combobox", { name: /langue cible/i })).toHaveValue(initialMock.source);
    expect(screen.getByRole("textbox", { name: /texte à traduire/i })).toHaveValue(translationMock);
    expect(screen.getByRole("textbox", { name: /résultat de la traduction/i })).toHaveValue(initialMock.query);

    await waitFor(() => expect(routerMock.push).toHaveBeenCalledTimes(1));
    expect(localStorageSetMock).toHaveBeenLastCalledWith("target", initialMock.source);
});

it("switches auto with detected language", async () => {
    const user = userEvent.setup();
    render(<Page type={ResponseType.SUCCESS} translation={translationMock} initial={initialAutoMock} info={fullInfoMock} audio={audioMock} />);

    const btnSwitch = screen.getByRole("button", { name: /inverser les langues/i });
    await waitFor(() => user.click(btnSwitch));

    expect(screen.getByRole("combobox", { name: /langue source/i })).toHaveValue(initialAutoMock.target);
    expect(screen.getByRole("combobox", { name: /langue cible/i })).toHaveValue(fullInfoMock.detectedSource);
    expect(screen.getByRole("textbox", { name: /texte à traduire/i })).toHaveValue(translationMock);
    expect(screen.getByRole("textbox", { name: /résultat de la traduction/i })).toHaveValue(initialAutoMock.query);
});

it("corrently shows query & translation pronunciations", async () => {
    render(<Page type={ResponseType.SUCCESS} translation={translationMock} initial={initialMock} info={pronunciationInfoMock} audio={audioMock} />);

    expect(screen.getByRole("combobox", { name: /langue source/i })).toHaveValue(initialMock.source);
    expect(screen.getByRole("combobox", { name: /langue cible/i })).toHaveValue(initialMock.target);
    expect(screen.getByRole("textbox", { name: /texte à traduire/i })).toHaveValue(initialMock.query);
    expect(screen.getByRole("textbox", { name: /résultat de la traduction/i })).toHaveValue(translationMock);

    expect(screen.getByText(pronunciationInfoMock.pronunciation.query!)).toBeVisible();
    expect(screen.getByText(pronunciationInfoMock.pronunciation.translation!)).toBeVisible();
});

it("translates & loads initials correctly", async () => {
    render(<Page type={ResponseType.SUCCESS} translation={translationMock} initial={initialMock} info={fullInfoMock} audio={audioMock} />);

    const source = screen.getByRole("combobox", { name: /langue source/i });
    expect(source).toHaveValue(initialMock.source);
    const target = screen.getByRole("combobox", { name: /langue cible/i });
    expect(target).toHaveValue(initialMock.target);
    const query = screen.getByRole("textbox", { name: /texte à traduire/i });
    expect(query).toHaveValue(initialMock.query);
    const translation = screen.getByRole("textbox", { name: /résultat de la traduction/i });
    expect(translation).toHaveValue(translationMock);
});

it("displays dictionary entries returned by the translation provider", async () => {
    render(<Page type={ResponseType.SUCCESS} translation={translationMock} initial={initialMock} info={fullInfoMock} audio={audioMock} />);
    expect(await screen.findByRole("heading", { name: "Dictionnaire" })).toBeVisible();
    expect(screen.getByText(fullInfoMock.definitions[0].list[0].definition)).toBeVisible();
    expect(screen.getByRole("heading", { name: "Définitions" })).toBeVisible();
});

it("loads audio & clipboard correctly", async () => {
    render(<Page type={ResponseType.SUCCESS} translation={translationMock} initial={initialMock} info={simpleInfoMock} audio={audioMock} />);

    const btnsAudio = screen.getAllByRole("button", { name: /^écouter$/i });
    btnsAudio.forEach(btn => expect(btn).toBeVisible());
    const btnCopy = screen.getByRole("button", { name: /copier dans le presse-papiers/i });
    expect(btnCopy).toBeEnabled();
});

it("shows alert correctly on error", async () => {
    const errorMsg = "Random error";
    render(<Page type={ResponseType.ERROR} initial={initialMock} errorMsg={errorMsg} />);

    const alert = screen.getByRole("alert");

    await waitFor(() => expect(alert).toBeVisible());
    expect(alert).toHaveTextContent(/erreur inattendue/i);
    expect(alert).toHaveTextContent(errorMsg);
});

it("routes one file through a common document and EPUB picker", async () => {
    const user = userEvent.setup();
    render(<Page type={ResponseType.HOME} />);
    await user.click(screen.getByRole("button", { name: "Traduire des fichiers" }));
    const picker = screen.getByLabelText("Fichier texte");
    expect(picker).toHaveAttribute("accept", ".txt,.srt,.vtt,.docx,.epub");
    expect(picker).not.toHaveAttribute("multiple");
    expect(screen.queryByText("Traduire un livre")).toBeNull();
    await user.upload(picker, new File(["invalid"], "test.epub"));
    expect(await screen.findByLabelText("Longueur maximale des passages")).toBeVisible();
    await user.click(await screen.findByText("Fermer le document et effacer la traduction"));
    await waitFor(() => expect(screen.getByLabelText("Fichier texte")).toBeInTheDocument());
});

it("offers Google only in the engine selector and waits for explicit translation", async () => {
    const user = userEvent.setup();
    const previous = global.fetch;
    const fetchMock = jest.fn(async () => ({ json: async () => ({ "google-scraper": "externe", ollama: "local" }) }));
    global.fetch = fetchMock as unknown as typeof fetch;
    try {
        render(<Page type={ResponseType.HOME} local />);
        const engine = await screen.findByRole("combobox", { name: "Moteur" });
        await screen.findByText("Google Traduction · en ligne");
        expect(engine).toHaveValue("libretranslate");
        expect(screen.queryByRole("checkbox", { name: /Google/i })).toBeNull();
        await user.selectOptions(engine, "google-scraper");
        expect(engine).toHaveValue("google-scraper");
        expect(screen.getByText(/Google reçoit/)).toBeVisible();
        expect(screen.queryByRole("checkbox", { name: /Google/i })).toBeNull();
        await user.selectOptions(engine, "ollama");
        expect(screen.queryByText(/Google reçoit/)).toBeNull();
        expect(engine).toHaveValue("ollama");
        await user.selectOptions(engine, "libretranslate");
        expect(engine).toHaveValue("libretranslate");
        expect(fetchMock).not.toHaveBeenCalledWith("/api/text", expect.anything());
    } finally { global.fetch = previous; }
});

it("allows more than 20000 characters by default", async () => {
    const { fireEvent } = await import("@testing-library/react");
    const previous = global.fetch;
    const fetchMock = jest.fn(async () => ({ json: async () => ({}) }));
    global.fetch = fetchMock as unknown as typeof fetch;
    try {
        render(<Page type={ResponseType.HOME} local />);
        const input = await screen.findByLabelText("Texte à traduire");
        const button = screen.getByRole("button", { name: "Traduire" });
        fireEvent.change(input, { target: { value: "a".repeat(20000) } });
        expect(button).toBeEnabled();
        const value = "a".repeat(20001);
        fireEvent.change(input, { target: { value } });
        expect(input).toHaveValue(value);
        expect(button).toBeEnabled();
        expect(document.querySelector('[data-count="20001"]')).toBeVisible();
        expect(fetchMock).not.toHaveBeenCalledWith("/api/text", expect.anything());
    } finally { global.fetch = previous; }
});
it("keeps all five configured engines independently selectable for text, documents and books", async () => {
    const user = userEvent.setup();
    const previous = global.fetch;
    const models = { "google-scraper": "externe", ollama: "local", lmstudio: "studio", custom: "api" };
    global.fetch = jest.fn(async (url: string) => ({ json: async () => url === "/api/dictation" ? { models: ["turbo"] } : models })) as unknown as typeof fetch;
    try {
        render(<Page type={ResponseType.HOME} local availableLanguages={{
            source: { auto: "Detect", en: "English", fr: "French" },
            target: { en: "English", fr: "French" }
        } as any} />);
        await screen.findByText("Google Traduction · en ligne");
        const select = screen.getByRole("combobox", { name: "Moteur" });
        const tabs = ["Traduire le texte", "Traduire des fichiers"];
        const choices = ["ollama", "custom", "lmstudio"];
        for (const [i, name] of tabs.entries()) {
            await user.click(screen.getByRole("button", { name }));
            for (const id of ["libretranslate", ...Object.keys(models), choices[i]]) {
                await user.selectOptions(select, id);
                expect(select).toHaveValue(id);
                expect(document.querySelectorAll("#target option")).toHaveLength(id === "libretranslate" ? 2 : i === 0 ? 133 : 9);
                if (id !== "libretranslate") expect(document.querySelector("#source option[value=ar]")).not.toBeNull();
            }
        }
        for (const [i, name] of tabs.entries()) {
            await user.click(screen.getByRole("button", { name }));
            expect(select).toHaveValue(choices[i]);
        }
        await user.click(screen.getByRole("button", { name: "Transcrire l’audio" }));
        const voiceEngine = screen.getByRole("combobox", { name: "Moteur" });
        for (const id of ["libretranslate", "ollama", "custom", "lmstudio"]) {
            await user.selectOptions(voiceEngine, id);
            expect(document.querySelectorAll("#voice-target option")).toHaveLength(id === "libretranslate" ? 2 : 9);
        }
    } finally { global.fetch = previous; }
}, 20000);

it("offers NLLB pairs independently of LibreTranslate and Google", async () => {
    const user = userEvent.setup();
    const previous = global.fetch;
    global.fetch = jest.fn(async () => ({ json: async () => ({ "nllb-3.3b": "NLLB-200", "google-scraper": "externe" }) })) as unknown as typeof fetch;
    try {
        render(<Page type={ResponseType.HOME} local availableLanguages={{
            source: { auto: "Detect", en: "English", fr: "French" },
            target: { en: "English", fr: "French" }
        } as any} />);
        await screen.findByText("NLLB-200 · 3,3B · local");
        const select = screen.getByRole("combobox", { name: "Moteur" });
        await user.selectOptions(select, "nllb-3.3b");
        const from = document.querySelector<HTMLSelectElement>("#source")!;
        const to = document.querySelector<HTMLSelectElement>("#target")!;
        expect(to.options.length).toBe(123);
        await user.selectOptions(from, "es");
        await user.selectOptions(to, "de");
        expect(from.value).toBe("es");
        expect(to.value).toBe("de");
        await user.selectOptions(select, "google-scraper");
        expect(to.options.length).toBe(133);
        await user.selectOptions(select, "libretranslate");
        expect(to.options.length).toBe(2);
        expect(from.value).toBe("auto");
    } finally { global.fetch = previous; }
});

it("offers the voice model, one translation engine and separate audio import without direct microphone access", async () => {
    const user = userEvent.setup();
    const previous = global.fetch;
    global.fetch = jest.fn(async () => ({ json: async () => ({ models: ["turbo"] }) })) as unknown as typeof fetch;
    try {
        render(<Page type={ResponseType.HOME} local />);
        await user.click(await screen.findByText("Transcrire l’audio"));
        expect(screen.getByRole("combobox", { name: "Modèle de transcription" })).toBeVisible();
        expect(screen.getByRole("combobox", { name: "Moteur" })).toBeVisible();
        expect(screen.getByLabelText("Fichier audio")).toBeEnabled();
        expect(screen.queryByRole("button", { name: "Enregistrer ou ouvrir un audio" })).toBeNull();
        await user.click(screen.getByText("Traduire le texte"));
        expect(screen.getByRole("combobox", { name: "Moteur" })).toBeVisible();
    } finally { global.fetch = previous; }
});

it("filters all modes and requires explicit selection of Google without sending text", async () => {
    const previous = global.fetch;
    const user = userEvent.setup();
    let options = { libretranslate: false, audio: false, books: true, files: true, speech: false, history: true, recovery: true };
    const fetchMock = jest.fn(async () => ({
        ok: true, headers: { get: (name: string) => name === "X-Lingva-Options" ? JSON.stringify(options) : "" },
        json: async () => ({ "google-scraper": "externe" })
    }));
    global.fetch = fetchMock as unknown as typeof fetch;
    try {
        render(<Page type={ResponseType.HOME} local speech />);
        const select = await screen.findByRole("combobox", { name: "Moteur" });
        await screen.findByText(/Aucun moteur local disponible/);
        expect(select).toHaveValue("");
        await user.selectOptions(select, "google-scraper");
        expect(select.querySelectorAll("option")).toHaveLength(1);
        expect(screen.queryByText("Transcrire l’audio")).toBeNull();
        expect(screen.queryByText("Historique temporaire")).toBeNull();
        expect(screen.queryByLabelText(/^écouter$/i)).toBeNull();
        await waitFor(() => expect(screen.getByRole("button", { name: /traduction automatique/i })).toHaveAttribute("aria-pressed", "true"));
        for (const name of ["Traduire des fichiers"]) {
            await user.click(screen.getByRole("button", { name }));
            expect(select).toHaveValue("google-scraper");
            expect(select.querySelectorAll("option")).toHaveLength(1);
        }
        options = { ...options, books: false, files: false };
        act(() => { window.dispatchEvent(new Event("lingva-engines")); });
        await waitFor(() => expect(screen.queryByText("Traduire des fichiers")).toBeNull());
        expect(screen.queryByText("Traduire des fichiers")).toBeNull();
        expect(screen.getByLabelText("Texte à traduire")).toBeVisible();
        expect(fetchMock).not.toHaveBeenCalledWith("/api/text", expect.anything());
    } finally { global.fetch = previous; }
});

it("automatically translates with Google without prompting", async () => {
    const previous = global.fetch;
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
    const api = jest.fn(async (url: string) => ({
        ok: true, headers: { get: () => "" }, json: async () => url === "/api/text" ? { audio: {}, info: null, translation: "Bonjour" } : { "google-scraper": "externe" }
    }));
    global.fetch = api as unknown as typeof fetch;
    try {
        const user = userEvent.setup();
        render(<Page type={ResponseType.HOME} local />);
        await user.selectOptions(await screen.findByRole("combobox", { name: "Moteur" }), "google-scraper");
        const auto = await screen.findByRole("button", { name: /traduction automatique/i });
        expect(auto).toHaveAttribute("aria-pressed", "true");
        await user.type(screen.getByRole("textbox", { name: /texte à traduire/i }), "hello");
        await waitFor(() => expect(api).toHaveBeenCalledWith("/api/text", expect.anything()), { timeout: 2500 });
        expect(auto).toHaveAttribute("aria-pressed", "true");
        expect(confirm).not.toHaveBeenCalled();
    } finally { confirm.mockRestore(); global.fetch = previous; }
});
