import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStep } from "@/lib/schemas/workout";
import { formatPace, formatSwimPace } from "@/lib/utils";
import type {
  LocalPhysiologySnapshot,
  PlanPhase,
  SessionPurpose,
  TrainingMethod,
  TriathlonFormat,
} from "./plan-types";

export interface BuiltSessionTemplate {
  sport: SportType;
  title: string;
  min: number;
  intensity: "easy" | "tempo" | "hard" | "strength";
  notes: string;
  structure: WorkoutStep[];
  purposeCategory: SessionPurpose;
  purposeExplanation: string;
  daySlot?: "AM" | "PM";
}

export function makeSteps(
  parts: Array<{
    type: "warmup" | "active" | "recovery" | "cooldown";
    min: number;
    zone: "Z1" | "Z2" | "Z3";
    label?: string;
  }>
): WorkoutStep[] {
  return parts
    .filter((p) => p.min > 0)
    .map((p) => ({
      type: p.type,
      durationSec: Math.round(p.min * 60),
      targetZone: p.zone,
      label: p.label,
    }));
}

export function estimateSessionTss(
  durationMin: number,
  intensity: "easy" | "tempo" | "hard" | "strength"
): number {
  const factor =
    intensity === "hard"
      ? 1.2
      : intensity === "tempo"
        ? 0.96
        : intensity === "strength"
          ? 0.58
          : 0.7;
  return Math.max(15, Math.round(durationMin * factor));
}

export function buildZoneReference(
  sport: SportType,
  phys: LocalPhysiologySnapshot
): string {
  if (sport === "bike") {
    return `Z1 < ${phys.bikeLt1Watts}W · Z2 ${phys.bikeLt1Watts}-${phys.bikeLt2Watts}W · Z3 > ${phys.bikeLt2Watts}W`;
  }
  if (sport === "swim") {
    return `CSS ${formatSwimPace(phys.swimCssSec100m)} (Z1 > ${formatSwimPace(phys.swimCssSec100m + 6)})`;
  }
  return `Z1 > ${formatPace(phys.runLt1PaceSec)} · Z2 ${formatPace(phys.runLt2PaceSec)}-${formatPace(phys.runLt1PaceSec)} · Z3 < ${formatPace(phys.runLt2PaceSec)}`;
}

export function buildFullAthleteZoneText(phys: LocalPhysiologySnapshot): string {
  return `Course : ${buildZoneReference("run", phys)} | Vélo : ${buildZoneReference("bike", phys)} | Natation : ${buildZoneReference("swim", phys)}`;
}

/** Progressive key quality workout calibrated to phase, method, sport and week progression. */
export function buildQualitySession(params: {
  sport: "run" | "bike" | "swim";
  phase: PlanPhase;
  method: TrainingMethod;
  weekIndex: number;
  durationMin: number;
  isTrail: boolean;
  raceName: string;
  phys: LocalPhysiologySnapshot;
  slotKind?: "primary" | "secondary_lt1" | "secondary_lt2";
}): BuiltSessionTemplate {
  const { sport, phase, method, weekIndex, isTrail, phys } = params;
  const min = Math.max(35, Math.round(params.durationMin));
  const prog = weekIndex % 4; // 0..3 cycle progression
  const zoneHint = buildZoneReference(sport, phys);
  const warmMin = Math.min(18, Math.max(10, Math.round(min * 0.22)));
  const coolMin = Math.min(14, Math.max(8, Math.round(min * 0.16)));
  const bodyMin = Math.max(14, min - warmMin - coolMin);

  if (sport === "swim") {
    const css = formatSwimPace(phys.swimCssSec100m);
    if (phase === "taper") {
      return {
        sport: "swim",
        title: "Natation rappel allure CSS (fraîcheur)",
        min: Math.min(45, min),
        intensity: "tempo",
        notes: `Échauffement technique + 4×100m à ${css} (r=20s) · ${zoneHint}`,
        structure: makeSteps([
          { type: "warmup", min: 12, zone: "Z1", label: "Échauffement & éducatifs" },
          { type: "active", min: 12, zone: "Z2", label: "4×100m allure CSS" },
          { type: "cooldown", min: 10, zone: "Z1", label: "Souple dos/crawl" },
        ]),
        purposeCategory: "race_specific",
        purposeExplanation:
          "Maintien des appuis et de la sensation d'eau à allure spécifique sans engendrer de fatigue musculaire avant l'objectif.",
      };
    }
    const reps = 4 + prog;
    return {
      sport: "swim",
      title:
        phase === "base"
          ? `Natation éducatifs & endurance aérobie`
          : `Natation seuil CSS (${reps}×200m)`,
      min,
      intensity: phase === "base" ? "easy" : "tempo",
      notes:
        phase === "base"
          ? `Travail d'amplitude, respiration bilatérale et continuité Z1 · ${zoneHint}`
          : `${reps}×200m à allure CSS (${css}), récupération 20s entre blocs · ${zoneHint}`,
      structure: makeSteps([
        { type: "warmup", min: warmMin, zone: "Z1", label: "Échauffement & éducatifs" },
        {
          type: "active",
          min: Math.round(bodyMin * 0.78),
          zone: phase === "base" ? "Z1" : "Z2",
          label: phase === "base" ? "Blocs aérobies techniques" : `${reps}×200m CSS`,
        },
        { type: "recovery", min: Math.round(bodyMin * 0.22), zone: "Z1", label: "Récupérations courtes" },
        { type: "cooldown", min: coolMin, zone: "Z1", label: "Récupération active" },
      ]),
      purposeCategory: phase === "base" ? "technique" : "lt2_threshold",
      purposeExplanation:
        phase === "base"
          ? "Amélioration de l'économie de nage, du gainage hydrodynamique et de la capacité aérobie de base."
          : "Élévation de la vitesse critique de nage (CSS) pour tenir une allure régulière et économique en course.",
    };
  }

  // Taper for run/bike
  if (phase === "taper") {
    return {
      sport,
      title: "Rappel d'allure court & fraîcheur",
      min: Math.min(50, min),
      intensity: "tempo",
      notes: `3×4 min à allure cible, récup complète 3 min Z1 · ${zoneHint}`,
      structure: makeSteps([
        { type: "warmup", min: 15, zone: "Z1", label: "Échauffement progressif" },
        { type: "active", min: 12, zone: "Z2", label: "3×4' allure cible" },
        { type: "recovery", min: 6, zone: "Z1", label: "Récupération ample" },
        { type: "cooldown", min: 10, zone: "Z1", label: "Retour au calme" },
      ]),
      purposeCategory: "race_specific",
      purposeExplanation:
        "Activation neuromusculaire courte pour conserver la tonicité et les repères d'allure tout en maximisant la surcompensation.",
    };
  }

  // Recovery week quality = light tempo / neuromuscular strides
  if (phase === "recovery") {
    return {
      sport,
      title:
        sport === "bike"
          ? "Vélo vélocité & rappel tempo Z1-Z2"
          : "Footing relâché + lignes droites dynamiques",
      min: Math.min(55, min),
      intensity: "easy",
      notes:
        sport === "bike"
          ? `Cadence 95-100 rpm, 2×6 min en bas de Z2 facile · ${zoneHint}`
          : `Endurance facile Z1 + 6×15s progressives (récup 45s) · ${zoneHint}`,
      structure: makeSteps([
        { type: "warmup", min: 15, zone: "Z1", label: "Mise en route souple" },
        { type: "active", min: Math.max(12, min - 25), zone: "Z1", label: "Endurance & rappels souples" },
        { type: "cooldown", min: 10, zone: "Z1", label: "Retour au calme" },
      ]),
      purposeCategory: "recovery",
      purposeExplanation:
        "Semaine d'assimilation : évacuation de la fatigue cumulée tout en maintenant un léger stimulus neuromusculaire.",
    };
  }

  // Double Threshold specific sessions (AM LT1 controlled / PM LT2 sub-threshold)
  if (method === "double_threshold") {
    const isLt1 = params.slotKind === "secondary_lt1" || (params.slotKind !== "secondary_lt2" && weekIndex % 2 === 0);
    if (isLt1) {
      const blocks = 3 + (prog % 3); // 3 to 5 blocks
      const blockLen = sport === "bike" ? 12 : 8 + (prog >= 2 ? 2 : 0);
      const work = Math.min(bodyMin - 4, blocks * blockLen);
      return {
        sport,
        title:
          sport === "bike"
            ? `Seuil LT1 contrôlé (${blocks}×${blockLen} min)`
            : `Seuil aérobie LT1 (${blocks}×${blockLen} min)`,
        min,
        intensity: "tempo",
        notes: `Effort strictement maîtrisé autour de LT1 (~2 mmol/L, sensations fluides) · ${zoneHint}`,
        structure: makeSteps([
          { type: "warmup", min: warmMin, zone: "Z1", label: "Échauffement progressif" },
          { type: "active", min: Math.max(12, work), zone: "Z2", label: `${blocks}×${blockLen}' seuil LT1` },
          { type: "recovery", min: Math.max(4, bodyMin - work), zone: "Z1", label: "Récup 2' trot/souple" },
          { type: "cooldown", min: coolMin, zone: "Z1", label: "Retour au calme" },
        ]),
        purposeCategory: "lt1_threshold",
        purposeExplanation:
          "Travail au seuil aérobie (LT1) : accumule du temps de soutien élevé sans dérive lactique ni fatigue nerveuse excessive, pilier du modèle Double Seuil.",
      };
    }

    const reps = sport === "bike" ? 4 + (prog % 2) : 6 + (prog % 3) * 2;
    const repLabel = sport === "bike" ? `${reps}×8 min` : `${reps}×3 min (ou 1000m)`;
    const work = Math.round(bodyMin * 0.72);
    return {
      sport,
      title:
        sport === "bike"
          ? `Seuil LT2 fractionné (${repLabel})`
          : `Seuil lactique LT2 contrôlé (${repLabel})`,
      min,
      intensity: "tempo",
      notes: `Allure juste sous LT2 (ne jamais finir au sprint, récup courte 60s) · ${zoneHint}`,
      structure: makeSteps([
        { type: "warmup", min: warmMin, zone: "Z1", label: "Échauffement Z1" },
        { type: "active", min: work, zone: "Z2", label: `${repLabel} LT2 contrôlé` },
        { type: "recovery", min: Math.max(4, bodyMin - work), zone: "Z1", label: "Récup 60s Z1" },
        { type: "cooldown", min: coolMin, zone: "Z1", label: "Retour au calme" },
      ]),
      purposeCategory: "lt2_threshold",
      purposeExplanation:
        "Développement du seuil lactique (LT2) par fractions courtes à récupération brève pour maximiser le volume utile tout en contrôlant la lactatémie.",
    };
  }

  // Polarized model: prioritize high-intensity Z3 (VO2max / VMA / hills) in build & specific
  if (method === "polarized") {
    if (phase === "specific" && weekIndex % 2 === 1) {
      const work = Math.round(bodyMin * 0.74);
      return {
        sport,
        title: isTrail
          ? "Spécifique Trail : côtes & relances soutenues"
          : `Allure spécifique ${params.raceName.slice(0, 26)}`,
        min,
        intensity: "tempo",
        notes: `Blocs calés sur l'allure/puissance course · ${zoneHint}`,
        structure: makeSteps([
          { type: "warmup", min: warmMin, zone: "Z1", label: "Échauffement Z1" },
          { type: "active", min: work, zone: "Z2", label: "Blocs allure spécifique" },
          { type: "recovery", min: Math.max(4, bodyMin - work), zone: "Z1", label: "Récupérations Z1" },
          { type: "cooldown", min: coolMin, zone: "Z1", label: "Retour au calme" },
        ]),
        purposeCategory: "race_specific",
        purposeExplanation:
          "Spécificité gestuelle et métabolique à l'allure cible de compétition pour stabiliser le coût énergétique le jour J.",
      };
    }

    const reps = 4 + prog; // 4 -> 5 -> 6 -> 7 reps
    const work = Math.round(bodyMin * 0.56);
    const rec = Math.max(6, bodyMin - work);
    return {
      sport,
      title:
        sport === "bike"
          ? `Intervalles VO2max / PMA (${reps}×3 min Z3)`
          : isTrail
            ? `Puissance en côte VO2max (${reps + 2}×2 min Z3)`
            : `Vitesse / VO2max (${reps}×3 min Z3)`,
      min,
      intensity: "hard",
      notes: `Haute intensité franche en Z3 (> LT2), récup active complète en Z1 · ${zoneHint}`,
      structure: makeSteps([
        { type: "warmup", min: warmMin, zone: "Z1", label: "Échauffement progressif + gammes" },
        { type: "active", min: work, zone: "Z3", label: `${reps}×3' Z3 (VO2max)` },
        { type: "recovery", min: rec, zone: "Z1", label: "Récupération Z1" },
        { type: "cooldown", min: coolMin, zone: "Z1", label: "Retour au calme" },
      ]),
      purposeCategory: "speed_vo2",
      purposeExplanation:
        "Stimulation maximale de la consommation d'oxygène (VO2max / VMA) et de la puissance cardiaque, marqueur clé du modèle polarisé 80/20.",
    };
  }

  // Pyramidal model: progressive Z2 Tempo/Sweet-Spot & LT2 with periodic Z3 touch
  const isVo2Touch = phase === "build" && weekIndex % 3 === 2;
  if (isVo2Touch) {
    const reps = 5 + (prog % 3);
    const work = Math.round(bodyMin * 0.55);
    return {
      sport,
      title:
        sport === "bike"
          ? `Rappel PMA Z3 (${reps}×3 min)`
          : `Rappel vitesse / VMA Z3 (${reps}×2 min 30)`,
      min,
      intensity: "hard",
      notes: `Touche haute intensité du modèle pyramidal · ${zoneHint}`,
      structure: makeSteps([
        { type: "warmup", min: warmMin, zone: "Z1", label: "Échauffement Z1" },
        { type: "active", min: work, zone: "Z3", label: `${reps} fractions Z3` },
        { type: "recovery", min: Math.max(5, bodyMin - work), zone: "Z1", label: "Récupération Z1" },
        { type: "cooldown", min: coolMin, zone: "Z1", label: "Retour au calme" },
      ]),
      purposeCategory: "speed_vo2",
      purposeExplanation:
        "Rappel ponctuel de vitesse maximale aérobie (sommet de la pyramide) pour maintenir la cylindrée et la réactivité musculaire.",
    };
  }

  const blockCount = phase === "base" ? 2 + (prog % 2) : 3 + (prog % 2);
  const blockLen = sport === "bike" ? 12 + prog * 2 : 8 + prog * 2;
  const work = Math.min(bodyMin - 4, Math.round(bodyMin * 0.72));
  return {
    sport,
    title:
      phase === "specific"
        ? `Allure spécifique ${params.raceName.slice(0, 26)} (${blockCount}×${blockLen} min)`
        : sport === "bike"
          ? `Sweet-Spot / Seuil Z2 (${blockCount}×${blockLen} min)`
          : `Tempo / Seuil Z2 (${blockCount}×${blockLen} min)`,
    min,
    intensity: "tempo",
    notes: `Maintien régulier entre LT1 et LT2 sans dérive cardiaque excessive · ${zoneHint}`,
    structure: makeSteps([
      { type: "warmup", min: warmMin, zone: "Z1", label: "Échauffement Z1" },
      { type: "active", min: Math.max(12, work), zone: "Z2", label: `${blockCount}×${blockLen}' Z2` },
      { type: "recovery", min: Math.max(4, bodyMin - work), zone: "Z1", label: "Récup active Z1" },
      { type: "cooldown", min: coolMin, zone: "Z1", label: "Retour au calme" },
    ]),
    purposeCategory: phase === "specific" ? "race_specific" : "lt2_threshold",
    purposeExplanation:
      phase === "specific"
        ? "Consolidation de l'endurance à l'allure compétition pour retarder l'apparition de la fatigue en fin d'épreuve."
        : "Travail intermédiaire (cœur du modèle pyramidal) visant à repousser le seuil lactique et augmenter la vitesse de croisière soutenable.",
  };
}

/** Builds a long aerobic endurance session (with optional race-specific finish or triathlon brick). */
export function buildLongSession(params: {
  sport: "run" | "bike";
  phase: PlanPhase;
  durationMin: number;
  isTrail: boolean;
  isTriathlon: boolean;
  triFormat?: TriathlonFormat | null;
  phys: LocalPhysiologySnapshot;
}): BuiltSessionTemplate {
  const { sport, phase, isTrail, isTriathlon, triFormat, phys } = params;
  const min = Math.max(45, Math.round(params.durationMin));
  const zoneHint = buildZoneReference(sport, phys);
  const withSpecificFinish =
    (phase === "specific" || (phase === "build" && min >= 85)) && min >= 70;
  const finishMin = withSpecificFinish ? Math.min(25, Math.round(min * 0.22)) : 0;

  if (isTriathlon && sport === "bike" && (phase === "build" || phase === "specific") && min >= 75) {
    const tempoPart = phase === "specific" ? Math.round(min * 0.25) : 0;
    return {
      sport: "bike",
      title: `Sortie longue vélo + transition Brique (${triFormat ?? "Tri"})`,
      min,
      intensity: tempoPart > 0 ? "tempo" : "easy",
      notes: `Position aéro, nutrition 60-80 g glucides/h, enchaîner 15-20 min footing souple · ${zoneHint}`,
      structure:
        tempoPart > 0
          ? makeSteps([
              { type: "active", min: min - tempoPart - 10, zone: "Z1", label: "Endurance vélo Z1" },
              { type: "active", min: tempoPart, zone: "Z2", label: "Allure vélo course Z2" },
              { type: "cooldown", min: 10, zone: "Z1", label: "Moulinage pré-T2" },
            ])
          : makeSteps([{ type: "active", min, zone: "Z1", label: "Endurance vélo continue Z1" }]),
      purposeCategory: "brick",
      purposeExplanation:
        "Développement de l'endurance cycliste spécifique triathlon, validation de la stratégie nutritionnelle et préparation neuromusculaire à la transition T2.",
    };
  }

  return {
    sport,
    title:
      sport === "bike"
        ? withSpecificFinish
          ? "Sortie longue vélo + final tempo Z2"
          : "Sortie longue endurance vélo Z1"
        : isTrail
          ? "Sortie longue trail vallonnée (D+)"
          : withSpecificFinish
            ? "Sortie longue + final allure cible"
            : "Sortie longue endurance fondamentale",
    min,
    intensity: withSpecificFinish ? "tempo" : "easy",
    notes: isTrail
      ? `Gestion des côtes en marche active/trot, test ravitaillement · ${zoneHint}`
      : `Majorité en Z1 confortable (aisance respiratoire) · ${zoneHint}`,
    structure: withSpecificFinish
      ? makeSteps([
          { type: "active", min: min - finishMin - 10, zone: "Z1", label: "Endurance aérobie Z1" },
          { type: "active", min: finishMin, zone: "Z2", label: "Final allure spécifique Z2" },
          { type: "cooldown", min: 10, zone: "Z1", label: "Retour au calme" },
        ])
      : makeSteps([{ type: "active", min, zone: "Z1", label: "Endurance fondamentale Z1" }]),
    purposeCategory: withSpecificFinish ? "race_specific" : "aerobic",
    purposeExplanation: withSpecificFinish
      ? "Développement de la résistance musculaire sur la durée et apprentissage du maintien d'allure cible sur jambes pré-fatiguées."
      : "Développement du socle aérobie (capillarisation, oxydation lipidique, solidité tendineuse) en restant strictement sous le seuil LT1.",
  };
}

export function buildEasyOrCrossSession(params: {
  sport: "run" | "bike" | "swim";
  durationMin: number;
  isRecoverySlot: boolean;
  withStrides?: boolean;
  isCrossTraining?: boolean;
  phys: LocalPhysiologySnapshot;
}): BuiltSessionTemplate {
  const { sport, isRecoverySlot, withStrides, isCrossTraining, phys } = params;
  const min = Math.max(30, Math.round(params.durationMin));
  const zoneHint = buildZoneReference(sport, phys);

  if (sport === "swim") {
    return {
      sport: "swim",
      title: isCrossTraining
        ? "Natation croisée décharge & souplesse"
        : "Natation technique & endurance Z1",
      min,
      intensity: "easy",
      notes: `Éducatifs (rattrapé, pull-buoy) + séries longues souples · ${zoneHint}`,
      structure: makeSteps([
        { type: "warmup", min: 10, zone: "Z1", label: "Échauffement & éducatifs" },
        { type: "active", min: Math.max(15, min - 15), zone: "Z1", label: "Endurance aérobie Z1" },
        { type: "cooldown", min: 5, zone: "Z1", label: "Relâchement" },
      ]),
      purposeCategory: isRecoverySlot ? "recovery" : "technique",
      purposeExplanation: isRecoverySlot
        ? "Décharge articulaire complète en apesanteur pour favoriser la récupération active sans impact."
        : "Amélioration de l'efficacité de glisse et du volume aérobie haut du corps sans stress mécanique sur les jambes.",
    };
  }

  if (sport === "bike") {
    return {
      sport: "bike",
      title: isCrossTraining
        ? "Vélo sport croisé aérobie Z1"
        : isRecoverySlot
          ? "Vélo récupération active (vélocité)"
          : "Vélo endurance fondamentale Z1",
      min,
      intensity: "easy",
      notes: `Cadence fluide 85-95 rpm, rester strictement en Z1 · ${zoneHint}`,
      structure: makeSteps([{ type: "active", min, zone: "Z1", label: "Endurance Z1 souple" }]),
      purposeCategory: isRecoverySlot ? "recovery" : "aerobic",
      purposeExplanation: isCrossTraining
        ? "Augmentation du volume cardiovasculaire total sans impact ostéo-articulaire, idéal pour protéger les tendons tout en développant le moteur aérobie."
        : isRecoverySlot
          ? "Drainage musculaire et activation douce de la circulation sans solliciter les réserves de glycogène."
          : "Renforcement de la base aérobie et de l'endurance musculaire cycliste sous LT1.",
    };
  }

  return {
    sport: "run",
    title: isRecoverySlot
      ? "Footing récupération très souple Z1"
      : withStrides
        ? "Footing Z1 + 6 lignes droites"
        : "Endurance fondamentale Z1",
    min,
    intensity: "easy",
    notes: withStrides
      ? `Allure très confortable + 6×15s rapides et relâchées en fin de séance (récup 45s) · ${zoneHint}`
      : `Aisance respiratoire complète (pouvoir parler en phrases entières) · ${zoneHint}`,
    structure: makeSteps([{ type: "active", min, zone: "Z1", label: "Endurance fondamentale Z1" }]),
    purposeCategory: isRecoverySlot ? "recovery" : "aerobic",
    purposeExplanation: isRecoverySlot
      ? "Séance de récupération active à très basse intensité pour accélérer l'assimilation entre deux séances clés."
      : withStrides
        ? "Développement aérobie de base complété par des lignes droites courtes pour entretenir la biomécanique et la vitesse gestuelle sans fatigue."
        : "Construction de la base aérobie (densité mitochondriale et économie de course) en restant sous le premier seuil ventilatoire LT1.",
  };
}

export function buildStrengthSession(params: {
  isTrail: boolean;
  isTriathlon: boolean;
  phase: PlanPhase;
  variantIndex: number;
}): BuiltSessionTemplate {
  const { isTrail, isTriathlon, phase, variantIndex } = params;
  const isTaperOrRec = phase === "taper" || phase === "recovery";
  const min = isTaperOrRec ? 25 : 40;
  const title = isTaperOrRec
    ? "Mobilité, gainage léger & activation"
    : isTrail
      ? variantIndex % 2 === 0
        ? "Renforcement Trail : excentrique & stabilité"
        : "PPG Trail : force unilatérale & gainage"
      : isTriathlon
        ? variantIndex % 2 === 0
          ? "Renfo Triathlon : gainage, épaules & hanches"
          : "Force fonctionnelle bas du corps & posture"
        : variantIndex % 2 === 0
          ? "Renforcement musculaire & prévention blessures"
          : "Gainage, pied-cheville & force unilatérale";

  return {
    sport: "strength",
    title,
    min,
    intensity: "strength",
    notes: isTaperOrRec
      ? "Circuit court sans charge lourde : mobilité hanches/chevilles, gainage dynamique."
      : "Squats bulgares, soulevé de terre unilatéral, mollets, gainage latéral/frontal (3 séries propres).",
    structure: makeSteps([
      { type: "warmup", min: 5, zone: "Z1", label: "Mobilité articulaire" },
      { type: "active", min: min - 10, zone: "Z1", label: "Circuit force / PPG" },
      { type: "cooldown", min: 5, zone: "Z1", label: "Étirements doux" },
    ]),
    purposeCategory: "strength",
    purposeExplanation: isTaperOrRec
      ? "Entretien de la posture et de la mobilité articulaire sans induire de courbatures."
      : "Amélioration de la raideur tendineuse, de l'économie gestuelle et de la prévention des blessures sous charge d'endurance.",
  };
}
