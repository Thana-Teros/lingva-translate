# Lingva Translate

<img src="public/logo.svg" width="128" align="right">

[![Version 0.3.3](https://img.shields.io/badge/version-0.3.3-20B2AA)](https://github.com/Thana-Teros/lingva-translate/tree/v0.3.3)
[![Docker build](https://github.com/Thana-Teros/lingva-translate/actions/workflows/docker.yml/badge.svg)](https://github.com/Thana-Teros/lingva-translate/actions/workflows/docker.yml)
[![License](https://img.shields.io/github/license/Thana-Teros/lingva-translate)](./LICENSE)

Free and open-source translation web application with configurable translation engines, automatic language detection, text-to-speech and dictionary information. This fork of [thedaviddelta/lingva-translate](https://github.com/thedaviddelta/lingva-translate) restores translation, pronunciation and dictionary support while keeping the Lingva interface and its REST and GraphQL APIs.

## Integration branch

This branch integrates contributions from [Balrog57](https://github.com/Balrog57) and the corresponding Lingva Scraper correction. Its development version is `0.4.0-integration.1`; the latest stable release is still 0.3.3.

Testing uses the separate image `ghcr.io/thana-teros/lingva-translate:integration-balrog57`, which is published after the branch's Docker workflow succeeds. The existing Compose service, environment variables, port 3000 and model volume work with the integration image. To test it, change the image tag in the existing Compose file to `integration-balrog57`, then run `docker compose pull` and `docker compose up -d`. The `latest` and stable version tags are reserved for stable releases.

New features include a localized interface, private-by-default POST translation from the home page, separate tabs for text, TXT/DOCX/SRT/VTT, EPUB and audio, optional Whisper transcription, additional LLM translation engines, offline startup and an optional administrator-controlled resource manager. Historical URLs and REST/GraphQL APIs use the deployment provider and remain supported.

### Optional integration settings

| Environment variable | Purpose |
| --- | --- |
| `LINGVA_ENABLE_GOOGLE_SCRAPER` | `1` enables explicit selection of the historical Google provider. The existing `LINGVA_TRANSLATION_PROVIDER=google-scraper` setting also enables it. The web interface asks before sending text to that provider. |
| `LINGVA_GOOGLE_API_KEY` | Adds official Google Cloud Translation to the engine selector. The default provider is still selected by `LINGVA_TRANSLATION_PROVIDER`. |
| `LINGVA_OLLAMA_URL`, `LINGVA_OLLAMA_MODEL`, `LINGVA_OLLAMA_KEY` | Optional Ollama server URL and model (default `qwen3.5:4b`), with an optional server-side bearer key. |
| `LINGVA_LMSTUDIO_URL`, `LINGVA_LMSTUDIO_MODEL`, `LINGVA_LMSTUDIO_KEY` | Optional LM Studio OpenAI-compatible API base URL (usually ending in `/v1`), model and key. |
| `LINGVA_CUSTOM_URL`, `LINGVA_CUSTOM_MODEL`, `LINGVA_CUSTOM_KEY` | Optional OpenAI-compatible translation API base URL (usually ending in `/v1`), model and key. |
| `LINGVA_OFFLINE` | `1` requires the integrated LibreTranslate engine and preinstalled requested models and dictionaries. External translation and reformulation providers are disabled. |
| `LINGVA_MANUAL_DOWNLOADS` | `1` permits administrator-initiated downloads even in offline mode. Leave unset for offline-only operation. |
| `NEXT_PUBLIC_LINGVA_MANAGER` | `1` enables the resource and engine manager. Use HTTPS and a strong `LINGVA_ADMIN_TOKEN` of at least 24 characters. |
| `LINGVA_ADMIN_TOKEN` | Server-side administrator credential. The manager protects configured required resources, including `LT_LOAD_ONLY` and default languages. |
| `LINGVA_SETTINGS_DIR` | Persistent server settings directory. Defaults to `/home/libretranslate/.local`; protect this volume because saved API keys are stored there. |
| `LINGVA_DOCUMENT_MIB` | Maximum source document size in MiB, defaults to 20. DOCX and EPUB additionally have decompressed size/entry limits. |
| `LINGVA_WHISPER_MODEL` | Optional local faster-whisper model directory, mounted in the container, for the default `tiny` transcription profile. |
| `LINGVA_WHISPER_MODELS` | Optional directory containing `base`, `small` and `turbo` faster-whisper model subdirectories. |

The integration image includes the Whisper runtime. Speech-to-text is optional and requires a separate local faster-whisper model directory with `model.bin`, `tokenizer.json` and `config.json`. No Whisper model is downloaded automatically. Microphone capture requires HTTPS or a local browser origin. When the integrated LibreTranslate engine is selected, document translation uses the same automatic language detection as text translation. Mixed formatting in documents and books may require review of translated passages.

For strictly offline testing, first prepare the required local models and dictionaries online. Restart with `LINGVA_OFFLINE=1`, preserve the volume and disconnect network access. For optional model management, set an explicit `LT_LOAD_ONLY` list to define the resources required at startup. Existing remote settings can remain stored, but cannot be used while offline.

## Features

- **Translation:** choose self-hosted LibreTranslate, official Google Cloud Translation Basic or the legacy anonymous Google scraper. The available language list depends on the selected provider.
- **Automatic detection:** LibreTranslate uses its language detector, supplemented by [TinyLD](https://github.com/komodojp/tinyld) for unambiguous short phrases. If detection fails, select the source language manually.
- **Pronunciation:** offline speech synthesis with eSpeak NG and MP3 encoding with LAME, with WAV as a fallback. Available languages and pronunciation quality depend on the installed voices. Speech is limited to 200 characters per request.
- **Dictionary:** local Wiktionary-derived dictionaries or online English Wiktionary lookups, with definitions, examples, synonyms, phonetic pronunciation and alternative translations when available.
- **Web interface and APIs:** source and target language selectors, light and dark themes, and REST and GraphQL endpoints using the same configured backend.

The application uses Next.js, React, TypeScript and Chakra UI. Its server-side translation and enrichment logic is provided by the maintained [Lingva Scraper fork](https://github.com/Thana-Teros/lingva-scraper), packaged with the application.

## Deployment

The public Docker image is available from [GitHub Container Registry](https://github.com/users/Thana-Teros/packages/container/package/lingva-translate) for Linux amd64. Its current published version is `ghcr.io/thana-teros/lingva-translate:0.3.3`; `latest` tracks published versions. The single-container deployment continues to expose port `3000` by default.

### Select a translation provider

| Provider | Configuration | Requirements |
| --- | --- | --- |
| LibreTranslate (Docker default) | `libretranslate` | Local Argos models; initial network access for missing downloads. No per-request API charges. |
| Google Cloud Translation Basic | `google-cloud` | Internet connection and Google Cloud API key; [pricing and quotas](https://cloud.google.com/translate/pricing) apply. No local translation models. |
| Legacy Google scraper | `google-scraper` | Internet connection; the anonymous Google service can return HTTP 429 or CAPTCHA pages. |

The translation provider is selected with `LINGVA_TRANSLATION_PROVIDER`. Each request uses the selected engine. Audio and dictionary modes can be chosen independently. The local translation, audio and dictionary modes process queries on the server once their required data is installed. The remote modes send the relevant query to their respective services.

### Docker Compose — local translation and dictionary

Save the following as `compose.yaml`. Replace `lingva.example.com` with your instance's actual domain.

```yaml
services:
  lingva:
    container_name: lingva
    image: ghcr.io/thana-teros/lingva-translate:0.3.3
    restart: unless-stopped
    environment:
      - site_domain=lingva.example.com
      - force_default_theme=light
      - default_source_lang=auto
      - default_target_lang=fr
      - LINGVA_TRANSLATION_PROVIDER=libretranslate
      - LINGVA_AUDIO_MODE=local
      - LINGVA_DICTIONARY_MODE=local
      - LINGVA_DICTIONARY_LANGUAGES=en,fr
    ports:
      - "3000:3000"
    volumes:
      - lingva-models:/home/libretranslate/.local

volumes:
  lingva-models:
```

By default, the container attempts to install all available translation models, prioritizing English, French and the configured default languages. To reduce initial download time and storage, add `LT_LOAD_ONLY=en,fr,de,es` to the environment, adjusting the list to your needs. English and configured default languages are included automatically. LibreTranslate runs on a private loopback address inside the same container.

### Docker Compose — Google Cloud translation and online dictionary

Enable [Cloud Translation Basic](https://cloud.google.com/translate/docs/setup) in your Google Cloud project and restrict the API key to the Translation API. Set `LINGVA_GOOGLE_API_KEY` in your deployment environment or in a private `.env` file next to `compose.yaml`. Keep the key server-side.

```yaml
services:
  lingva:
    container_name: lingva
    image: ghcr.io/thana-teros/lingva-translate:0.3.3
    restart: unless-stopped
    environment:
      - site_domain=lingva.example.com
      - force_default_theme=light
      - default_source_lang=auto
      - default_target_lang=fr
      - LINGVA_TRANSLATION_PROVIDER=google-cloud
      - LINGVA_GOOGLE_API_KEY=${LINGVA_GOOGLE_API_KEY}
      - LINGVA_AUDIO_MODE=local
      - LINGVA_DICTIONARY_MODE=wiktionary
    ports:
      - "3000:3000"
    volumes:
      - lingva-models:/home/libretranslate/.local

volumes:
  lingva-models:
```

This configuration downloads neither translation models nor local dictionary indexes. The persistent volume can also be used when switching to a local mode later.

### Start or update

Run these commands from the Compose directory, after selecting your desired configuration and image tag.

```sh
docker compose pull
docker compose up -d
docker compose logs -f lingva
```

Open `http://localhost:3000` on the Docker host (or your configured domain). The initial preparation of the translation models can take a substantial amount of time. The logs show model downloads and engine readiness. Local dictionary indexes are prepared in the background, so translations can be available before dictionary lookup finishes.

To update an existing installation, keep the same volume, change the image tag in Compose and run the commands above. Existing partially populated model volumes are repaired at startup, missing optional models are retried on restart, and the application checks that required languages are available before starting. The entrypoint prepares volume ownership if necessary, then runs the services as an unprivileged user.

### Docker Run

The same local configuration is also available using Docker directly.

```sh
docker run -d --name lingva --restart unless-stopped -p 3000:3000 -e site_domain=lingva.example.com -e default_source_lang=auto -e default_target_lang=fr -e LINGVA_TRANSLATION_PROVIDER=libretranslate -e LINGVA_AUDIO_MODE=local -e LINGVA_DICTIONARY_MODE=local -e LINGVA_DICTIONARY_LANGUAGES=en,fr -v lingva-models:/home/libretranslate/.local ghcr.io/thana-teros/lingva-translate:0.3.3
```

### Configuration reference

| Environment variable | Docker default | Description |
| --- | --- | --- |
| `site_domain` | — | Public domain for canonical URLs and metadata. Alias `NEXT_PUBLIC_SITE_DOMAIN`. |
| `force_default_theme` | System preference | `light` or `dark`. Alias `NEXT_PUBLIC_FORCE_DEFAULT_THEME`. |
| `default_source_lang` | `auto` | Initial source language. Alias `NEXT_PUBLIC_DEFAULT_SOURCE_LANG`. |
| `default_target_lang` | `en` | Initial target language. Alias `NEXT_PUBLIC_DEFAULT_TARGET_LANG`. |
| `PORT` | `3000` | Internal HTTP port. Adjust the container-side port mapping accordingly. |
| `LINGVA_TRANSLATION_PROVIDER` | `libretranslate` | `libretranslate`, `google-cloud` or `google-scraper`. |
| `LT_LOAD_ONLY` | All available models | Comma-separated model languages, e.g. `en,fr,de,es`. Applies to the integrated LibreTranslate engine. |
| `LINGVA_LIBRETRANSLATE_URL` | Integrated engine | Optional URL of an existing LibreTranslate service. The container skips its integrated translation engine when this is set. |
| `LINGVA_LIBRETRANSLATE_API_KEY` | — | Optional API key for an external LibreTranslate service. |
| `LIBRETRANSLATE_STARTUP_TIMEOUT` | `3600` | Seconds to wait for the integrated engine to become ready after model preparation. |
| `LINGVA_GOOGLE_API_KEY` | — | Required for `google-cloud`. |
| `LINGVA_AUDIO_MODE` | `local` | `local`, `legacy` or `off`. Legacy speech uses the anonymous Google endpoint and may be rate limited; set `LINGVA_ENABLE_LEGACY_AUDIO=true` when using it with a non-legacy translation provider. |
| `LINGVA_DICTIONARY_MODE` | `local` | `local`, `wiktionary` or `off`. |
| `LINGVA_DICTIONARY_LANGUAGES` | `en,fr` | Comma-separated local dictionary editions. |
| `LINGVA_DICTIONARY_DIR` | `/home/libretranslate/.local/share/lingva-dictionaries` | Directory for local dictionary indexes. Keep it on persistent storage. |

### Dictionary modes

Local dictionaries use [Kaikki/Wiktextract](https://kaikki.org/dictionary/rawdata.html) data from the corresponding Wiktionary editions. English uses the compact Simple English edition. The French download is approximately 700 MB compressed; additional editions vary in size. Supported local editions are `cs,de,el,en,es,fr,id,it,ja,ko,ms,nl,pl,pt,ru,th,tr,vi,zh`.

The online mode queries English Wiktionary for short terms (up to three words), can return English glosses for many source languages, and requires internet access. Dictionary metadata depends on the available entry. The application includes source and license attribution, and dictionary data retains its source license. Frequency `0` indicates unavailable frequency information.

## Public APIs

Both APIs use the instance's configured provider, audio mode and dictionary mode. Examples assume `http://localhost:3000`.

### REST API v1

All endpoints below use `GET`. Encode text in the URL with `encodeURIComponent` or an equivalent URI encoder.

| Endpoint | Response |
| --- | --- |
| `/api/v1/:source/:target/:query` | `{ "translation": "...", "info": { ... } }`; `info` is optional. Use `auto` for source detection. |
| `/api/v1/audio/:lang/:query` | `{ "audio": [...] }`; a JSON array of audio bytes (MP3 or WAV for local audio). |
| `/api/v1/languages` | `{ "languages": [{ "code": "fr", "name": "French" }, ...] }` |
| `/api/v1/languages/source` | Supported source languages. |
| `/api/v1/languages/target` | Supported target languages. |

```sh
curl 'http://localhost:3000/api/v1/auto/en/je%20t%27aime'
curl 'http://localhost:3000/api/v1/audio/fr/Bonjour'
curl 'http://localhost:3000/api/v1/languages/target'
```

Translation `info` can include `detectedSource`, `typo`, `pronunciation`, `definitions`, `examples`, `similar`, `extraTranslations` and `dictionary` data. Errors return an `error` string with an HTTP status, such as `400` for invalid arguments, `404` for an unknown path, `405` for an unsupported method, `503` for unavailable translation provider or language list, and `500` for unavailable audio.

### GraphQL API

Send GraphQL queries to `/api/graphql` with a JSON POST body containing the `query` string. For example, the following query requests a translation, detected language and available dictionary information.

```graphql
query {
  translation(source: "auto", target: "en", query: "je t'aime") {
    source {
      lang { code name }
      detected { code name }
      pronunciation
      definitions { type list { definition example field synonyms } }
      examples
      similar
      dictionary { provider source license language }
    }
    target {
      lang { code name }
      text
      pronunciation
      extraTranslations { type list { word article frequency meanings } }
    }
  }
}
```

Audio and languages can be requested separately.

```graphql
query {
  audio(lang: "fr", query: "Bonjour") { lang { code name } audio }
  languages(type: TARGET) { code name }
}
```

`SOURCE` and `TARGET` filter the language list. Omit the argument to list all available languages. The translation's `source` and `target` also expose an `audio` field when pronunciation is needed. The schema is defined in [pages/api/graphql.ts](./pages/api/graphql.ts).

## Development

For application development, use Node.js 22 and Yarn Classic. The application includes the compiled Lingva Scraper 1.3.2 package in `vendor/`.

```sh
yarn install --frozen-lockfile
yarn test --runInBand
yarn build
```

Explicitly set `LINGVA_TRANSLATION_PROVIDER` and its required configuration in your server environment before running `yarn dev` or `yarn start`. For a standalone Node.js installation, provide an external LibreTranslate service or Google Cloud API key, and install eSpeak NG, LAME and Python 3 as needed for local speech and dictionaries. The Docker image includes these system dependencies and the integrated LibreTranslate engine.

The [Docker workflow](./.github/workflows/docker.yml) tests the UI, translation, language detection, audio and dictionary modes before publishing release images. See [VERSIONS.md](./VERSIONS.md) for the version history and published image digests.

## Related projects

+ [Lingva Scraper](https://github.com/Thana-Teros/lingva-scraper) - Translation, pronunciation and dictionary library used by this fork
+ [SimplyTranslate](https://codeberg.org/SimpleWeb/SimplyTranslate-Web) - Very simple translation front-end with multi-engine support
+ [LibreTranslate](https://github.com/LibreTranslate/LibreTranslate) - FOSS translation service that uses the open [Argos](https://github.com/argosopentech/argos-translate) engine
+ [Lentil for Android](https://github.com/yaxarat/lingvaandroid) - Unofficial native client for Android that uses Lingva's public API
+ [Arna Translate](https://github.com/MahanRahmati/translate) - Unofficial cross-platform native client that uses Lingva's public API
+ [Translate-UT](https://github.com/walking-octopus/translate-ut) - Unofficial native client for Ubuntu Touch that uses Lingva's public API


## Contributors

Maintained since 2026 by [Thana-Teros](https://github.com/Thana-Teros). Thanks to the original contributors ([emoji key](https://allcontributors.org/docs/en/emoji-key)):

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tr>
    <td align="center"><a href="https://thedaviddelta.com/"><img src="https://avatars.githubusercontent.com/u/6679900?v=4?s=100" width="100px;" alt=""/><br /><sub><b>David</b></sub></a><br /><a href="#a11y-TheDavidDelta" title="Accessibility">️️️️♿️</a> <a href="https://github.com/TheDavidDelta/lingva-translate/commits?author=TheDavidDelta" title="Code">💻</a> <a href="https://github.com/TheDavidDelta/lingva-translate/commits?author=TheDavidDelta" title="Documentation">📖</a> <a href="#design-TheDavidDelta" title="Design">🎨</a> <a href="https://github.com/TheDavidDelta/lingva-translate/commits?author=TheDavidDelta" title="Tests">⚠️</a></td>
    <td align="center"><a href="https://github.com/mhmdanas"><img src="https://avatars.githubusercontent.com/u/32234660?v=4?s=100" width="100px;" alt=""/><br /><sub><b>Mohammed Anas</b></sub></a><br /><a href="https://github.com/TheDavidDelta/lingva-translate/commits?author=mhmdanas" title="Code">💻</a></td>
    <td align="center"><a href="https://PussTheCat.org/"><img src="https://avatars.githubusercontent.com/u/47571719?v=4?s=100" width="100px;" alt=""/><br /><sub><b>TheFrenchGhosty</b></sub></a><br /><a href="https://github.com/TheDavidDelta/lingva-translate/commits?author=TheFrenchGhosty" title="Documentation">📖</a></td>
  </tr>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

This project follows the [all-contributors](https://github.com/all-contributors/all-contributors) specification. Contributions of any kind welcome!


## License

[![](https://www.gnu.org/graphics/agplv3-with-text-162x68.png)](https://www.gnu.org/licenses/agpl-3.0.html)

Copyright © 2026 [Thana-Teros](https://github.com/Thana-Teros) & contributors.

Original copyright © 2021 [thedaviddelta](https://github.com/thedaviddelta) & contributors.

This project is [GNU AGPLv3](./LICENSE) licensed.

## Local speech and files

Choose one TXT, DOCX, SRT, VTT or EPUB file, then start translation. Audio files wait for transcription. Select Whisper Large v3 Turbo or TinyASR on the server and install the required language packs in settings. Piper supports progressive playback with a female and a male voice for each of the nine interface languages. Local NLLB translation uses the 3.3B model.
