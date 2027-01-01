# Espace local

Créer un fichier privé `.env` avec `LINGVA_ADMIN_TOKEN` (générer la valeur avec `openssl rand -hex 32`). Utiliser HTTPS à distance et réserver les paramètres aux administrateurs.

Lancer `docker compose -p lingva -f compose.local.yml up -d --build` puis ouvrir http://127.0.0.1:3000. Le volume nommé `data` conserve réglages et modèles dans `/home/libretranslate/.local`. Garder le même nom de projet. Sauvegarder et migrer les anciens volumes avant de changer de montage. Éviter `down -v`, qui supprime les données.

Les réglages du serveur s’appliquent à tous. Préparer les ressources avant le démarrage hors ligne. Vérifier les licences des modèles et des voix. Les services externes reçoivent les passages soumis. LibreTranslate peut passer par l’anglais. NLLB traduit directement les paires prises en charge.

La limite par défaut est de 20 Mio par document, livre ou fichier audio. Les passages sont envoyés au serveur. La reprise EPUB reste possible dans l’onglet ouvert. Aucun historique de traduction ni sauvegarde des passages dans IndexedDB.

Sous Linux, `bash scripts/compose-auto.sh` sélectionne une configuration compatible. Sur la machine Intel de test, Whisper Turbo a gagné en rapidité avec OpenVINO. Argos, NLLB et Piper restent sur CPU avec ce matériel. CUDA et ROCm nécessitent une validation sur carte physique.


## Whisper et Intel

Conserver les poids CTranslate2 de secours. Turbo utilise `OpenVINO/whisper-large-v3-turbo-int8-ov` dans `share/openvino-turbo`. La sélection est locale, sans téléchargement automatique. Le premier chargement GPU peut être plus lent.
## Dictionnaire au clic

Dans « Traduire le texte », cliquez sur un mot du texte ou de sa traduction. Une seule fiche apparaît sous les deux panneaux. Le sens de recherche suit le panneau choisi. La consultation utilise les dictionnaires locaux Wiktionary extraits par Kaikki et ne déclenche aucune nouvelle traduction. La couverture dépend des entrées disponibles.

Pour bénéficier des formes fléchies et des traductions inverses sur une installation existante, réinstallez les dictionnaires des deux langues dans Paramètres → Dictionnaires. Les anciens index restent lisibles. Le démarrage ne télécharge rien.
