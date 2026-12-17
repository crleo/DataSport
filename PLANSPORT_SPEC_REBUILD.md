# Spécification Fonctionnelle, Technique & Audit de Refonte — PlanSport (`VeloxLog`)

> **Objectif de ce document** : fournir une cartographie exhaustive, factuelle et précise de l'application **PlanSport (`veloxlog`)** telle qu'elle existe aujourd'hui, accompagnée d'un audit honnête de sa dette technique et de pistes de simplification, afin de **reconstruire l'application de zéro** sur des bases plus propres, modulaires, maintenables et centrées sur l'essentiel.

---

## 1. Vision produit & Pile technique actuelle

**PlanSport** est une application web PWA (Desktop + iPhone) auto-hébergée (PC local ou NAS Synology via Docker + Tailscale) dédiée à un athlète d'endurance polyvalent (**Course à pied, Vélo, Natation, Musculation, Mobilité**). Elle unifie :
1. La **planification & le suivi d'entraînement** (modèle physiologique polarisé à **3 zones : `< LT1` / `LT1–LT2` / `> LT2`**).
2. L'**import multi-sources** (`.fit`, `.gpx`, `.tcx`, Raccourcis iOS Coros, Strava OAuth + Webhook).
3. La **préparation d'objectifs** (Plans par blocs + Plan de course GPX avec pacing & ravitaillement).
4. L'**analyse physiologique avancée** (PMC CTL/ATL/TSB, ACWR, Foster sRPE/Monotonie, Découplage aérobie, PRs & suggestions de seuils).
5. Le **suivi nutritionnel & métabolique (`DEJ v4.1`)** basé sur le principe **« Zéro double-comptage »** + analyse IA de repas (photo & texte) + Radar RED-S / LEA.
6. Un **Export Coaching IA (`.md`)** structuré sans verrouillage fournisseur + import de séances JSON proposées par un LLM externe.

### Stack actuelle (`veloxlog`)
* **Framework** : Next.js 16 (App Router, Turbopack, mode `standalone`), React 19, TypeScript.
* **UI / Graphiques** : Tailwind CSS v4, `lucide-react`, `recharts` v3, thème Clair/Sombre, PWA (`manifest.ts`).
* **Base de données** : SQLite local (`better-sqlite3` en mode WAL) + ORM `drizzle-orm` (fichier `data/training.db`).
* **Parsers / Encoders sport** : `@garmin/fitsdk` (décodage `.fit` + encodage `.fit` structuré pour montre), `fast-xml-parser` (`.gpx` / `.tcx`).
* **IA multimodale** : Gemini API (`@google/genai` / Interactions API, `gemini-3.8-flash`).
* **Déploiement** : Docker multi-arch (`linux/amd64` + `linux/arm64`) compilé via GitHub Actions → GHCR, déployable H24 sur NAS Synology + Tailscale.

---

## 2. Architecture des vues & Navigation actuelle

Toute l'application est actuellement rendue sur **une seule route `/` (`DashboardClient.tsx`)** pilotée par `?tab=...&week=YYYY-MM-DD`, avec une barre latérale Desktop et une barre inférieure à 5 icônes sur iPhone :

| Onglet (`AppTab`) | Rôle | Sous-vues / Fonctionnalités clés |
| :--- | :--- | :--- |
| **`calendar`** *(Calendrier)* | Vue principale hebdomadaire (`Lun → Dim`) | Résumé volume/TSS de la semaine, bandeau compte à rebours objectif (`J-XX`), carte repliable **Check-in récupération du jour**, cartes jour avec séances + **badge DEJ kcal cliquable**, duplication de semaine, modale détail séance + graphiques de streams, modale création/édition séance & templates. |
| **`plans`** *(Plans & blocs)* | Macro-planification d'une préparation | Création de plans ciblant une course (`standby` / `validated` / `archived`), découpage en **blocs** (Base, Spécifique, Affûtage…), placement de séances dans le plan, projection PMC simulée, validation qui pousse les séances vers le calendrier principal. |
| **`race`** *(Plan de course)* | Stratégie de course GPX (Course ou Vélo) | Import d'un tracé `.gpx` (profil altimétrique, segments km par km avec pente), estimation temps cible (`Confort / Réaliste / Ambitieux`), stratégie d'allure (`even_effort`, `negative_split`, `conservative_finish`), plan de **nutrition intra-course** (`g glucides/h`, gels, boissons) lié au calendrier/nutrition. |
| **`nutrition`** *(Nutrition & DEJ)* | Suivi métabolique & énergétique complet | 3 sous-vues : **1. Jour & Apports** (ruban Lun–Dim, KPI DEJ, apports hybrides macros + kcal directes, favoris, photo IA, texte IA, plan péri-entraînement, pas nets auto-déduits, séances synchronisées + 513 activités MET) · **2. Semaine & Tendances** (bilan sur jours écoulés `<= today`, graphes 7/28j `DEJ vs EI vs Poids`, Radar RED-S) · **3. Audit, Constantes & Simulateur** (détail mathématique brut/net, constantes v4 éditables, bac à sable libre `D ∈ {1, 7}`). |
| **`analytics`** *(Analyse & zones)* | Laboratoire physiologique | Courbe PMC (`CTL / ATL / TSB / ACWR`), charge 3D (Métabolique TRIMP/sRPE, Mécanique km/D+/tonnage, Neuromusculaire), distribution **3 zones** sur 7j / 28j / 90j + polarisation (TID), découplage aérobie (`Pw:Hr` / `Pa:Hr`), monotonie & contrainte de Foster, conflits d'interférence endurance/muscu, historique PRs & suggestions automatiques de seuils (`LT2`, `FTP`, `VDOT`). |
| **`volume`** *(Volume)* | Suivi de volume hebdomadaire | Graphique empilé par sport (heures, km, D+, TSS) sur la semaine + historique multi-semaines cliquable. |
| **`coach`** *(Export IA `.md`)* | Générateur de briefing Markdown pour LLM externe | Choix de fenêtre (`7j`, `semaine dernière`, `semaine affichée`, `14j`, `28j`), 7 presets de prompts (dont *Audit Nutrition & RED-S*), checkboxes par section, téléchargement/copie `.md`, et **import en 1 clic** d'une séance générée par l'IA au format ` ```plansport-workout ` JSON. |
| **Modales globales** | Outils transversaux | **Profil & 3 zones (`SettingsModal`)** (seuils, VDOT, historique seuils, clés API, Strava OAuth, export backup SQLite/JSON), **Import dropzone** (`.fit`/`.gpx`/`.tcx`), **Page `/login`** (connexion / inscription multi-comptes). |

---

## 3. Inventaire détaillé des modules métier & algorithmes

### 3.1 Authentification, Multi-utilisateurs & Sécurité (`src/lib/auth.ts`, `src/middleware.ts`)
* Hachage mot de passe `scrypt` + sel aléatoire + `timingSafeEqual`.
* Sessions par cookie HttpOnly (`velox_session`, 30 jours, token stocké en SHA-256 dans `sessions`).
* Clés API personnelles par utilisateur (`user_api_keys`, préfixe + hash SHA-256) pour l'endpoint `/api/import` (Raccourcis iOS), avec rétro-compatibilité `VELOX_API_KEY`.
* Middleware Next.js protégeant les routes applicatives et API (hors `/login`, `/api/auth/*`, `/api/import`, `/api/integrations/strava/webhook`).

### 3.2 Modèle physiologique 3 Zones & Estimation (`src/lib/zones.ts`, `src/lib/metrics.ts`)
* **3 zones unifiées** (Seiler / Faude / Daniels) :
  * `Z1` (`< LT1`) : Endurance fondamentale / récupération.
  * `Z2` (`LT1 – LT2`) : Tempo / Allure spécifique / Sweet Spot.
  * `Z3` (`> LT2`) : Haute intensité / VO2max / Anaérobie.
* Déclinées sur 4 échelles configurables : FC Course, FC Vélo, Allure Course (`sec/km`), Puissance Vélo (`Watts`), plus CSS Natation (`sec/100m`).
* Estimation physiologique (VDOT, LT1/LT2) à partir d'une course récente (`recentRaceDistanceM`, `recentRaceTimeSec`).
* **Calculs de charge (`metrics.ts`)** :
  * Vélo : `Normalized Power (NP)` (moyenne glissante 30s puissance 4) → `TSS` & `IF`.
  * Course : `rTSS` avec ajustement pente **NGP** (Normalized Graded Pace).
  * Repli FC : `hrTSS` (`avgHr / LTHR`).
  * Estimation durée / distance / TSS des séances planifiées structurées (`WorkoutStep[]` récursifs avec répétitions).
  * Historisation des seuils (`threshold_history`) pour recalculer l'analytique avec les seuils valides **à la date de chaque séance** (`resolveSettingsAtDate`).

### 3.3 Import, Déduplication & Intégrations (`import-actions.ts`, `fit-parser.ts`, `xml-track-parser.ts`, `strava.ts`, `fit-workout-encoder.ts`)
* **Import fichiers** : `.fit` (via `@garmin/fitsdk`), `.gpx` et `.tcx` (via `fast-xml-parser`). Extraction des métriques globales + séries temporelles (`workout_streams` : `t, hr, power, pace, speed, elevation, cadence`).
* **Déduplication** : par empreinte SHA-256 (`fileHash`) et par proximité temporelle/sport (`import-dedup.ts`) entre sources (Strava vs `.fit` Coros).
* **Rapprochement automatique Planifié ↔ Réalisé** : si exactement 1 séance `planned` existe le même jour dans le même sport, elle est automatiquement fusionnée en `completed` en conservant les champs planifiés pour comparer prévu vs réalisé.
* **Strava OAuth2 + Webhook** : connexion/déconnexion, refresh token auto, synchro manuelle, réception temps réel via `/api/integrations/strava/webhook`.
* **Export `.fit` vers montre** (`fit-workout-encoder.ts`) : transforme une séance structurée (`WorkoutStep[]`) en fichier binaire `.fit` transférable sur montre Garmin/Coros.
* **Bibliothèque d'exercices & Templates** : exercices Musculation/Mobilité (`exercises`) et modèles de séances réutilisables (`workout_templates`).

### 3.4 Analytique & Records (`analytics.ts`, `records.ts`, `workout-analytics-backfill.ts`)
* Pré-calcul stocké dans `workouts.analyticsJson` (`WORKOUT_ANALYTICS_VERSION = 2`) pour éviter de re-parcourir les streams à chaque chargement.
* **PMC** : `CTL` ($\tau = 42\text{ j}$), `ATL` ($\tau = 7\text{ j}$), `TSB` (`CTL[t-1] - ATL[t-1]`), `ACWR` (`ATL / CTL`) + projection future sur les séances planifiées.
* **Charge 3D** : Métabolique (`TRIMP`, `sRPE`, `TSS`), Mécanique (`km course`, `D+`, `tonnage muscu`), Neuromusculaire (`minutes Z3`, `séries lourdes`).
* **Découplage aérobie** (`EF 1re moitié vs 2e moitié` en Puissance/FC ou Vitesse/FC).
* **Monotonie & Contrainte de Foster** (alerte si monotonie `> 2.0`), détection d'interférences endurance intense / musculation (`±1j`).
* **Records personnels (PRs)** : extraction sur courbes de puissance / allures clés + suggestions automatiques de mise à jour des seuils.

### 3.5 Module Suivi Nutritionnel & DEJ `v4.1` (`src/lib/nutrition/*`)
Architecture mathématique fondée sur le principe **« Zéro double-comptage »** (validée par tests unitaires `npm run test:dej` à `0,01 kcal` près) :
* **Métabolisme de Base (`MB`)** : équation de Black et al. (1996) avec âge révolu (`DATEDIF`).
* **Posture hors sport (`E_posture`)** : découplée du TEF et des pas (`sédentaire = 1,10` par défaut).
* **Pas quotidiens (`NEAT` net)** : `0 pas` par défaut + **déduction automatique optionnelle** des pas estimés des séances de course et de marche/randonnée MET pour pouvoir recopier le compteur brut de la montre/iPhone sans double-comptage.
* **Dépenses sportives NETTES** ($\text{Brut} - \text{MB}_h \times \text{Durée}_h$) synchronisées automatiquement depuis le calendrier (`completed` prioritaires, `planned` en prévisionnel pour anticiper ses repas) :
  * **Course** : Hybride NET = moyenne `(Margaria net + Keytel FC net) / 2` avec repli automatique.
  * **Cyclisme** : travail mécanique $W_{\text{kJ}} / (4{,}1855 \cdot \eta)$ ($\eta = 0{,}23$) moins $\text{MB}_h \cdot t_h$, ou estimation via FC/FTP si sans capteur.
  * **Musculation** : inférence Haut/Bas & Modérée/Intense (`3.5 / 4.8 / 5.0 / 6.0 MET`) + **EPOC $+5\,\%$** sur Bas du corps Intense.
  * **Autres activités MET** : référentiel statique complet des **513 activités / 18 catégories** (Compendium 2011 FR) avec recherche plein texte.
* **TEF exact (Effet Thermique des Aliments)** :
  * **Mode A (`Maintien / Point fixe`)** : $\text{DEJ} = S / (1 - \tau)$ ($\tau \approx 8{,}48\,\%$, zéro circularité).
  * **Mode B (`Suivi réel` hybride)** : $25\,\%$ Protéines, $7{,}5\,\%$ Glucides repas, $3{,}5\,\%$ Glucides effort, $2{,}5\,\%$ Lipides, **plus** support des **calories directes sans macros (`directKcal`)** valorisées automatiquement au taux pondéré $\tau$.
* **Saisie & Assistance IA** :
  * Compteurs directs + ajout rapide (`Par Calories` ou `Par Macros`) + **Repas favoris** (`nutrition_favorites`) + import 1-clic de `G_effort` depuis un Plan de course.
  * **Analyse Photo IA (`/api/nutrition/analyze-photo`)** : photo iPhone compressée côté client (`<canvas>` JPEG, non stockée en base) → Gemini Vision → estimation modifiable (ajoutable en macros ou kcal seules).
  * **Analyse Texte IA (`/api/nutrition/analyze-text`)** : description libre d'un repas → estimation structurée.
* **Recommandations dynamiques, Péri-entraînement & Radar RED-S** :
  * Macros cibles dynamiques (`targetProtGKg = 1.8`, plancher lipidique `max(1.1 g/kg, 20 % DEJ)`, glucides restants) + offset optionnel (`Maintien 0`, déficit léger, carb-loading).
  * **Protocole péri-entraînement (`peri-workout.ts`)** : glucides pré / intra (`g/h`, hydratation `ml/h`) / post + protéines post-séance.
  * **Radar croisé RED-S (`reds-radar.ts`)** : croise Disponibilité Énergétique (`EA`), bilan calorique 7j/14j, `TSB`/`ACWR` et biomarqueurs Check-in (sommeil, HRV, FC repos).
  * **Bilan hebdomadaire** filtré strictement sur les **jours déjà écoulés (`<= today`)**.

### 3.6 Check-in récupération (`daily_wellness`) & Sauvegardes (`/api/backup`)
* Saisie matinale rapide (`Sommeil`, `Qualité`, `FC repos`, `HRV`, `Énergie`, `Douleurs`, `Poids`, `Pas`, `Notes`).
* Le poids du Check-in alimente automatiquement la DEJ du jour (dernier poids connu `<= date`, sinon profil).
* Sauvegarde à chaud en `.db` SQLite (`.backup()`) ou export complet `.json`.

---

## 4. Modèle de données SQLite actuel (19 tables)

* **Identité & Connexions** : `users`, `sessions`, `user_api_keys`, `oauth_connections`
* **Profil & Seuils** : `user_settings`, `threshold_history`, `nutrition_settings`
* **Entraînement** : `workouts`, `workout_streams`, `exercises`, `workout_templates`
* **Planification & Course** : `training_plans`, `plan_blocks`, `plan_workouts`, `race_plans`
* **Suivi quotidien** : `daily_wellness`, `daily_nutrition`, `nutrition_favorites`
* **Héritage IA (obsolète/partiel)** : `ai_settings`, `ai_conversations`, `ai_messages` *(+ table `gear` créée dans `init-db.mjs` mais absente du schéma Drizzle)*

---

## 5. Audit critique : problèmes d'implémentation & dette technique à corriger

Voici les défauts structurels identifiés dans le code actuel, qui expliquent l'effet « brouillon / surchargé » et doivent être corrigés dès la conception de la v2 :

1. **Monolithes UI massifs & page unique `/` surchargée**
   * `page.tsx` charge en une seule requête serveur les données de **tous les onglets** (90 jours de séances, streams, analytics, PRs, plans, courses, wellness, nutrition) même quand l'utilisateur veut juste consulter son calendrier ou saisir un repas !
   * 8 composants dépassent 1 000 lignes (`NutritionView.tsx` = 2 552 lignes, `PlansPreparationView.tsx` = 1 830, `NutritionAuditAndSimulator.tsx` = 1 682, `DataAnalysisView.tsx` = 1 648, `SettingsModal.tsx` = 1 393, `WorkoutStructureBuilder.tsx` = 1 379, `RacePlanView.tsx` = 1 340, `WorkoutDetailModal.tsx` = 1 113).
   * **Correction v2** : passer à de vraies **routes Next.js dédiées** (`/`, `/nutrition`, `/analytics`, `/plans`, `/race`, `/export`, `/settings`) avec un layout partagé + chargement serveur ciblé par page, et découper chaque écran en composants `< 250 lignes`.

2. **Double système de migration & schéma incohérent**
   * Les tables et colonnes sont maintenues à **trois endroits** : `src/db/schema.ts`, `src/db/ensure-tables.ts` (SQL brut + `ALTER TABLE` au runtime) et `scripts/init-db.mjs` (SQL brut dupliqué pour Docker).
   * Tables mortes à supprimer : `ai_conversations`, `ai_messages`, `gear` (et simplifier `ai_settings`).
   * **Correction v2** : une **source de vérité unique** avec migrations Drizzle versionnées (`drizzle-kit migrate` exécuté au démarrage du conteneur), et `userId` systématique dès le jour 1 sur toutes les tables (ou choix assumé d'une app mono-utilisateur ultra-simple avec mot de passe unique si le multi-compte n'est pas nécessaire).

3. **Deux modèles incompatibles pour les séances structurées**
   * Le Calendrier utilise `WorkoutStep[]` (`src/lib/types.ts`) tandis que les Plans d'entraînement utilisent `StructuredBlock[]` (`src/lib/physiology/plannerEngine.ts`), créant des conversions fragiles.
   * **Correction v2** : un seul schéma unifié `WorkoutStep[]` partagé entre Calendrier, Templates, Plans et Export `.fit`.

4. **Redondance fonctionnelle & dispersion UX**
   * Les onglets `Volume` et `Analyse & zones` se chevauchent ; `Nutrition & DEJ` empile beaucoup de sous-panneaux sur une même vue (saisie, favoris, photo IA, texte IA, péri-entraînement, 513 MET, Donut, 8 barres, simulateur, audit, constantes).
   * Les paramètres sont éclatés entre `SettingsModal` (seuils, poids, Strava, clés API, backup) et l'onglet `Audit & Constantes` de Nutrition (taille, sexe, date de naissance, constantes DEJ).
   * **Correction v2** : regrouper tous les réglages dans une vraie page `/settings` par onglets, fusionner `Volume` dans `Analyse`, et garder l'écran quotidien `Nutrition` ultra-épuré (saisie rapide en haut, KPIs/macros visibles sans scroller 5 écrans, détails avancés dans un tiroir/onglet dédié).

5. **Bugs & fragilités techniques identifiés**
   * **Parser `.fit` trop strict** (`fit-parser.ts` ligne 55) : `decoder.checkIntegrity()` rejette certains fichiers `.fit` exportés par Coros (CRC non standard) alors que `decoder.isFIT()` est valide et que `decoder.read()` extrait parfaitement la séance. À assouplir (tenter `read()` si `isFIT()` est vrai, ne rejeter que si aucune donnée utilisable n'est extraite) et ajouter un support transparent `.fit.gz` / `.zip`.
   * **Réponse `/api/import` incohérente pour iOS Raccourcis** : en succès, la clé JSON s'appelle `message`, mais en erreur elle s'appelle `error` (sans `message`), ce qui rend les erreurs silencieuses dans un raccourci iOS lisant `message`. Toujours renvoyer `{ ok, status, message, error? }`.
   * **Duplication Gemini API** : `analyze-photo/route.ts` et `analyze-text/route.ts` dupliquent la logique d'appel et de parsing JSON (et mélangent `fetch` direct et `@google/genai`). Factoriser dans un seul helper `src/lib/ai/gemini-client.ts` utilisant strictement le SDK courant `@google/genai` (sans paramètres dépréciés `temperature`/`top_p`/`top_k`).
   * **Tests quasi absents hors DEJ** : seul `dej-engine.test.ts` existe ; ajouter des tests unitaires sur `metrics.ts`, `zones.ts`, `analytics.ts`, `fit-parser.ts` et `import-dedup.ts`.

---

## 6. Recommandation de découpage « Essentiel vs Optionnel » pour la v2

Pour reconstruire une application **plus claire, plus rapide et moins brouillon**, voici la priorisation recommandée pour travailler point par point avec Gemini :

### Noyau Essentiel (V2.0 — à reconstruire en priorité, ultra-propre)
1. **Socle & Auth propre** : Next.js App Router multi-pages, SQLite + Drizzle migrations uniques, authentification simple, backup SQLite/JSON.
2. **Profil unifié & Modèle 3 Zones (`< LT1 / LT1–LT2 / > LT2`)** : seuils + anthropométrie (poids, taille, sexe, naissance, posture) au même endroit.
3. **Calendrier Hebdomadaire + Check-in quotidien** : séances planifiées/réalisées, Check-in rapide (sommeil, FC repos, HRV, poids, pas), import fiable **Strava + `.fit`/`.gpx` + Raccourci iOS** (avec parser `.fit` tolérant Coros).
4. **Suivi Nutritionnel & DEJ `v4.1` épuré** : moteur exact « Zéro double-comptage », synchronisation séances, pas à `0` + déduction pas sport, saisie rapide (Kcal directes, Macros, Favoris, Photo/Texte IA), bilan hebdo sur jours écoulés uniquement.
5. **Analyse synthétique (fusion Volume + Analyse)** : PMC (`CTL/ATL/TSB`), distribution 3 zones, découplage aérobie, volume hebdo et radar RED-S.
6. **Export Coaching IA (`.md`)** : génération du briefing complet (entraînement + récupération + nutrition) + import JSON d'une séance proposée.

### Modules Secondaires (V2.1 — à n'ajouter qu'une fois le noyau irréprochable)
* **Plans & Blocs** (unifié sur `WorkoutStep[]`).
* **Plan de course GPX** (pacing altimétrique + ravitaillement).
* **Export `.fit` structuré vers montre** & **Simulateur libre DEJ**.

---

## 7. Prompt suggéré pour démarrer la refonte avec Gemini

> *« Voici la spécification complète et l'audit critique de mon application actuelle PlanSport. Je souhaite la reconstruire de zéro avec une architecture Next.js App Router multi-pages propre, modulaire et minimaliste (composants < 250 lignes, zéro table morte, source unique de migrations Drizzle). Avant d'écrire la moindre ligne de code, propose-moi : (1) le périmètre exact de la V2.0 essentielle, (2) l'arborescence des routes et des dossiers, (3) le schéma de base de données normalisé, et (4) un plan de construction incrémental étape par étape. »*
