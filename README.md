# DataSport V2.1

Application web PWA (Desktop + iPhone) auto-hébergée, au design sobre inspiré de Whoop, dédiée à l'athlète d'endurance polyvalent (**Course, Vélo par Puissance, Natation, Musculation, Mobilité**). Construite sur **Next.js 16 App Router**, **SQLite WAL + Drizzle ORM** (source unique de migrations, 17 tables normalisées, zéro table morte) et **composants modulaires `< 250` lignes**.

## Fonctionnalités V2.1

* **Identité DataSport & Design Whoop** : mode sombre obsidienne par défaut (bascule Clair optionnelle), logo monochrome « courbe de données → infini », anneaux circulaires de récupération / charge / DEJ, barre iPhone 5 icônes (`Calendrier · Prépa · Nutrition · Analyse · Coach`) + icône Réglages en haut, Sidebar Desktop 7 liens.
* **Calendrier (`/`) & Export `.fit` montre** : vue hebdomadaire `Lun → Dim`, bandeau `J-XX`, 3 anneaux Whoop (Récupération, Charge semaine, DEJ jour), Check-in matinal, éditeur structuré unifié `WorkoutStep[]`, tonnage muscu, templates, duplication `S → S+1`, streams paresseux, et export binaire `.fit` structuré pour Garmin/Coros.
* **Plans & Blocs (`/plans`)** : création de plans (`standby` / `validated` / `archived`), blocs par phase, séances unifiées `WorkoutStep[]`, projection PMC simulée et validation 1-clic vers le calendrier.
* **Plan de course GPX (`/race`)** : import `.gpx`, profil altimétrique, splits km par km avec pente (Minetti course / physique Puissance vélo), 3 niveaux (`Confort / Réaliste / Ambitieux`), 3 stratégies d'allure, plan de ravitaillement intra-course lié en 1 clic à `/nutrition`.
* **Nutrition & DEJ v4.1 (`/nutrition`)** : saisie manuelle **100 % par calories** (+ glucides effort), anneau circulaire DEJ + **diagramme circulaire des Glucides / Lipides / Protéines recommandés par jour**, **TEF moyenné (Mode A)** vs **TEF réelle (Mode B)**, analyse **Photo & Composition IA** (Gemini Free Tier), **vélo 100 % par Puissance** (catégorie Cyclisme retirée du Compendium MET), protocole péri-entraînement, Radar RED-S et **Simulateur libre DEJ (`1j / 7j`)**.
* **Analyse & Volume (`/analytics`)** : anneaux CTL / TSB / Base Z1, PMC + projection `+14j`, volume multi-sports empilé cliquable, distribution 3 zones (`7j / 28j / 90j` + TID), découplage aérobie, Foster & Charge 3D, **PRs automatiques**, **suggestions de seuils (`FTP` / `VDOT`)**, **détection d'interférences endurance/muscu (`±1j`)** et Radar RED-S.
* **Coach IA Gemini natif (`/coach`)** : chat persisté en base (`coach_conversations` / `coach_messages`) avec contexte DataSport auto-injecté, modèles Google AI Studio Free Tier (`gemini-3.8-flash` avec fallback 429 auto sur `gemini-3.5-flash-lite`) et bouton 1-clic « Ajouter au calendrier » sur les séances proposées.
* **Import multi-sources & Sauvegardes** : `.fit` tolérant Coros CRC, `.fit.gz`, `.zip`, `.gpx`, `.tcx`, `/api/import` uniforme pour Raccourcis iOS, Strava OAuth2 + Webhook, et backup à chaud `.db` / `.json` (zéro fuite de clé API).

## Démarrage local

```bash
cp .env.example .env
npm install
npm run db:migrate
npm run db:seed   # optionnel : données de démonstration
npm run dev
```

## Vérifications qualité

```bash
npm run typecheck    # TypeScript strict
npm test             # 30 tests Vitest (DEJ 0,01 kcal, FIT encoder, GPX race, PRs, zones, metrics...)
npm run audit:lines  # Vérifie que chaque composant reste <= 250 lignes
npm run build        # Build Next.js standalone
```

## Webhook Strava temps réel (Tailscale Funnel)

1. Créer une application API sur [strava.com/settings/api](https://www.strava.com/settings/api) (`Authorization Callback Domain` = domaine privé ou `localhost`).
2. Exposer **uniquement** le chemin webhook en HTTPS public :
   ```bash
   tailscale funnel --bg --set-path /api/integrations/strava/webhook http://127.0.0.1:3000/api/integrations/strava/webhook
   ```
3. Renseigner `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `STRAVA_WEBHOOK_VERIFY_TOKEN` et `STRAVA_WEBHOOK_CALLBACK_URL` dans `.env`.
4. Dans **Réglages → Intégrations**, connecter Strava (OAuth2) puis cliquer **Activer le Webhook**.
