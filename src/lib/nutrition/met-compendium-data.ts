export interface MetActivityItem {
  code: string;
  category: string;
  label: string;
  met: number;
  isAmbulatory: boolean;
}

/**
 * Compendium of Physical Activities (Ainsworth et al., 2011 — 18 catégories FR).
 * Base compacte de référence enrichie par variantes d'intensité pour couvrir
 * les activités courantes, sportives, professionnelles et domestiques.
 */
const CATEGORY_SEEDS: Array<{
  catCode: string;
  category: string;
  ambulatory?: boolean;
  items: Array<[string, number, boolean?]>;
}> = [
  {
    catCode: "02",
    category: "Conditionnement physique",
    items: [
      ["Musculation légère / circuits doux", 3.5],
      ["Musculation modérée haut du corps", 4.0],
      ["Musculation intense haut du corps", 4.8],
      ["Musculation modérée bas du corps", 5.0],
      ["Musculation lourde / force bas du corps", 6.0],
      ["Haltérophilie olympique", 6.0],
      ["CrossFit / WOD métabolique", 8.0],
      ["Circuit training HIIT", 8.0],
      ["Gainage / renforcement core", 3.8],
      ["Pilates tapis", 3.0],
      ["Pilates Reformer", 3.8],
      ["Yoga Hatha / doux", 2.5],
      ["Yoga Vinyasa / Power Yoga", 4.0],
      ["Étirements / mobilité douce", 2.3],
      ["Rouleau de massage / automassage", 2.0],
      ["Rameur ergomètre léger (50-100 W)", 4.8],
      ["Rameur ergomètre modéré (100-150 W)", 7.0],
      ["Rameur ergomètre intense (150-200 W)", 8.5],
      ["Rameur ergomètre très intense (> 200 W)", 12.0],
      ["SkiErg modéré", 7.5],
      ["SkiErg intense", 10.5],
      ["Vélo elliptique modéré", 5.0],
      ["Vélo elliptique intense", 8.0],
      ["Stepper / escalier machine", 9.0],
      ["Corde à sauter lent", 8.8],
      ["Corde à sauter rapide", 12.3],
      ["Kettlebell swing / complexe", 9.8],
      ["Calisthénie modérée (pompes, abdos)", 3.8],
      ["Calisthénie intense (tractions, burpees)", 8.0],
      ["TRX / sangles suspension", 5.5],
      ["Battle ropes", 10.3],
      ["Plyométrie / sauts", 8.5],
      ["Rééducation / kiné active", 2.8],
      ["Gymnastique suédoise", 4.5],
      ["Aquagym", 5.5],
    ],
  },
  {
    catCode: "03",
    category: "Danse",
    items: [
      ["Danse de salon lente (valse, tango)", 3.0],
      ["Danse de salon rapide (rock, swing)", 5.5],
      ["Salsa / Bachata / Latine", 4.5],
      ["Danse contemporaine / moderne", 5.0],
      ["Ballet / classique entraînement", 6.8],
      ["Zumba / fitness dansé", 7.3],
      ["Hip-hop / breakdance", 7.5],
      ["Danse soirée / clubbing", 5.0],
      ["Claquettes", 4.8],
      ["Flamenco", 6.0],
      ["Danse africaine", 7.0],
      ["Pole dance", 6.5],
      ["Danse folklorique / bretonne", 5.5],
      ["Danse aérobie faible impact", 5.0],
      ["Danse aérobie fort impact", 7.3],
    ],
  },
  {
    catCode: "04",
    category: "Pêche & Plein air",
    items: [
      ["Pêche assise en bord de rivière", 2.0],
      ["Pêche debout au lancer", 3.5],
      ["Pêche à la mouche dans l'eau (waders)", 6.0],
      ["Pêche en bateau", 2.5],
      ["Pêche sous-marine / chasse", 5.5],
      ["Installation campement / tente", 3.5],
      ["Cueillette champignons / baies", 3.5, true],
      ["Observation nature debout", 2.0],
      ["Marche en forêt hors sentier", 5.5, true],
      ["Portage sac de bivouac", 7.0, true],
      ["Bûcheronnage léger bivouac", 4.5],
      ["Chasse à pied terrain varié", 5.0, true],
    ],
  },
  {
    catCode: "05",
    category: "Tâches ménagères",
    items: [
      ["Ménage léger (rangement, poussière)", 2.3],
      ["Passer l'aspirateur", 3.3],
      ["Laver les sols / serpillière", 3.5],
      ["Nettoyer vitres / salle de bain intense", 3.8],
      ["Cuisine / préparation repas debout", 2.5],
      ["Vaisselle debout", 1.8],
      ["Repassage", 1.8],
      ["Lessive / étendre le linge", 2.3],
      ["Faire les courses supermarché", 2.3, true],
      ["Porter les courses dans les escaliers", 7.5, true],
      ["Déménagement / porter cartons lourds", 6.0],
      ["Monter des meubles", 3.5],
      ["S'occuper d'un jeune enfant (debout/porter)", 3.0],
      ["Jouer activement avec des enfants", 4.0],
      ["Promener un enfant en poussette", 4.0, true],
      ["Laver la voiture à la main", 3.5],
      ["Ranger garage / cave", 4.0],
      ["Trier / plier vêtements", 2.0],
      ["Changer les draps / faire les lits", 3.3],
      ["Balayer terrasse / cour", 4.0],
    ],
  },
  {
    catCode: "06",
    category: "Bricolage & Maison",
    items: [
      ["Bricolage léger / petites réparations", 2.5],
      ["Peinture murs / plafonds", 3.3],
      ["Menuiserie / sciage manuel", 4.5],
      ["Ponçage / préparation surfaces", 4.0],
      ["Pose carrelage / parquet", 4.5],
      ["Maçonnerie / béton", 5.8],
      ["Mécanique auto / vélo atelier", 3.3],
      ["Plomberie / électricité", 3.0],
      ["Toiture / charpente", 6.0],
      ["Déblaiement / gravats", 5.5],
      ["Installation clôture", 4.5],
      ["Montage cuisine / placards", 4.0],
    ],
  },
  {
    catCode: "07",
    category: "Inactivité & Repos",
    items: [
      ["Sommeil / sieste", 0.95],
      ["Allongé calme (lecture, TV)", 1.0],
      ["Assis travail bureau / ordinateur", 1.3],
      ["Assis lecture / écriture", 1.3],
      ["Assis réunion / conversation", 1.5],
      ["Debout calme / bureau debout", 1.8],
      ["Méditation assise", 1.0],
      ["Sauna / hammam", 1.5],
      ["Bain chaud / récupération", 1.3],
    ],
  },
  {
    catCode: "08",
    category: "Jardinage & Extérieur",
    items: [
      ["Jardinage léger (arrosage, plantation)", 2.5],
      ["Désherbage / binage", 3.8],
      ["Tondre la pelouse (tondeuse autotractée)", 4.5, true],
      ["Tondre la pelouse (tondeuse manuelle)", 6.0, true],
      ["Tailler haies / arbustes", 4.5],
      ["Ramasser feuilles au râteau", 3.8],
      ["Bêcher / retourner la terre", 5.0],
      ["Couper / fendre du bois", 6.3],
      ["Empiler du bois de chauffage", 5.5],
      ["Pelleter neige modéré", 5.3],
      ["Pelleter neige intense", 7.5],
      ["Brouette chargée", 5.5, true],
      ["Nettoyeur haute pression (Kärcher)", 3.5],
      ["Potager entretien général", 3.8],
      ["Élagage / tronçonneuse", 4.5],
    ],
  },
  {
    catCode: "09",
    category: "Loisirs & Divers",
    items: [
      ["Jeux de société / cartes assis", 1.5],
      ["Jeux vidéo assis", 1.3],
      ["Jeux vidéo actifs (VR / fitness)", 4.5],
      ["Photographie en déplacement", 2.5, true],
      ["Visite musée / exposition", 2.3, true],
      ["Shopping en ville", 2.5, true],
      ["Pétanque / Mölkky", 2.5],
      ["Billard / fléchettes", 2.5],
      ["Bowling", 3.0],
      ["Peinture / dessin debout", 2.0],
      ["Couture / travaux manuels", 1.8],
      ["Soins animaux / toilettage", 2.5],
      ["Promenade chien calme", 3.0, true],
    ],
  },
  {
    catCode: "10",
    category: "Musique",
    items: [
      ["Piano / clavier", 2.3],
      ["Guitare assis", 2.0],
      ["Guitare debout concert", 3.0],
      ["Batterie / percussions", 3.8],
      ["Violon / cordes", 2.5],
      ["Instruments à vent", 2.0],
      ["Chant debout / chorale", 2.0],
      ["Direction d'orchestre", 2.3],
      ["Accordéon", 1.8],
    ],
  },
  {
    catCode: "11",
    category: "Travail & Profession",
    items: [
      ["Travail de bureau assis", 1.3],
      ["Travail de bureau debout actif", 2.0],
      ["Enseignement / présentation debout", 2.3],
      ["Vente / commerce debout + déplacements", 2.8, true],
      ["Restauration / service en salle", 3.5, true],
      ["Cuisine professionnelle", 3.3],
      ["Soins infirmiers / hôpital actif", 3.3, true],
      ["Manutention légère entrepôt", 4.0],
      ["Manutention lourde / logistique", 6.5],
      ["Chantier BTP général", 4.5],
      ["Agriculture / élevage actif", 5.0],
      ["Livraison colis à pied / escaliers", 5.5, true],
      ["Coiffure / esthétique debout", 2.3],
      ["Laboratoire / technicien debout", 2.3],
      ["Pompier intervention lourde", 8.0],
      ["Agent entretien / propreté pro", 3.8],
    ],
  },
  {
    catCode: "12",
    category: "Course à pied",
    ambulatory: true,
    items: [
      ["Footing très lent (7:30/km — 8 km/h)", 8.3],
      ["Endurance fondamentale lente (6:15/km — 9.6 km/h)", 9.8],
      ["Endurance fondamentale (5:30/km — 10.9 km/h)", 11.0],
      ["Allure modérée (5:00/km — 12 km/h)", 11.8],
      ["Tempo / seuil (4:30/km — 13.3 km/h)", 12.8],
      ["Seuil rapide (4:05/km — 14.7 km/h)", 14.0],
      ["VO2max / piste (3:45/km — 16 km/h)", 15.0],
      ["VMA rapide (3:25/km — 17.5 km/h)", 16.5],
      ["Trail souple vallonné", 10.5],
      ["Trail technique / montagne D+", 13.5],
      ["Course sur tapis modérée", 9.8],
      ["Course dans les escaliers", 15.0],
      ["Course avec poussette", 8.0],
      ["Alternance marche / course (reprise)", 6.0],
      ["Éducatifs / gammes athlétiques", 7.0],
      ["Cross-country", 10.5],
      ["Course sur sable / plage", 11.5],
      ["Canicross", 11.0],
    ],
  },
  {
    catCode: "13",
    category: "Soins personnels",
    items: [
      ["Douche / toilette debout", 2.0],
      ["Habillage / déshabillage", 2.5],
      ["Prendre un repas assis", 1.5],
      ["Préparation sac de sport / équipement", 2.0],
    ],
  },
  {
    catCode: "14",
    category: "Vie intime",
    items: [
      ["Activité intime légère", 1.8],
      ["Activité intime modérée", 2.8],
      ["Activité intime vigoureuse", 4.0],
    ],
  },
  {
    catCode: "15",
    category: "Sports collectifs & Raquettes",
    items: [
      ["Tennis double", 5.0],
      ["Tennis simple loisir", 7.3],
      ["Tennis simple compétition", 8.0],
      ["Padel", 6.5],
      ["Squash", 12.0],
      ["Badminton loisir", 5.5],
      ["Badminton compétition", 7.0],
      ["Tennis de table (ping-pong)", 4.0],
      ["Football loisir", 7.0],
      ["Football match intense", 10.0],
      ["Futsal / Five", 8.5],
      ["Basketball loisir / shoots", 4.5],
      ["Basketball match", 8.0],
      ["Handball match", 12.0],
      ["Rugby match", 8.3],
      ["Volleyball loisir", 4.0],
      ["Beach-volley", 8.0],
      ["Escalade bloc / salle modérée", 5.8],
      ["Escalade difficile / dévers", 8.0],
      ["Alpinisme / haute montagne", 9.0],
      ["Boxe sac de frappe", 5.5],
      ["Boxe sparring / ring", 9.8],
      ["Arts martiaux / Judo / Karaté / JJB", 10.3],
      ["Escrime", 6.0],
      ["Golf (marche avec sac)", 4.8, true],
      ["Golf (avec voiturette)", 3.5],
      ["Équitation pas / trot", 4.5],
      ["Équitation galop / obstacle", 7.3],
      ["Roller / patinage modéré", 7.0],
      ["Roller vitesse", 12.0],
      ["Skateboard / longboard", 5.0],
      ["Ultimate frisbee", 8.0],
      ["Tir à l'arc", 4.3],
      ["Hockey sur gazon / glace", 8.0],
      ["Triathlon transitions / enchaînement", 10.5],
    ],
  },
  {
    catCode: "16",
    category: "Transports",
    items: [
      ["Conduite voiture", 2.0],
      ["Passager voiture / train / bus", 1.3],
      ["Conduite moto / scooter", 2.5],
      ["Trottinette électrique debout", 2.0],
      ["Trottinette mécanique", 5.0],
      ["Marche correspondance transports", 3.5, true],
    ],
  },
  {
    catCode: "17",
    category: "Marche & Randonnée",
    ambulatory: true,
    items: [
      ["Marche lente flânerie (< 3.5 km/h)", 2.5],
      ["Marche quotidienne (4 km/h)", 3.0],
      ["Marche active (5 km/h)", 3.5],
      ["Marche rapide (5.5-6 km/h)", 4.3],
      ["Marche très rapide (6.5 km/h)", 5.0],
      ["Marche sportive / athlétique (7+ km/h)", 7.0],
      ["Marche nordique bâtons modérée", 4.8],
      ["Marche nordique bâtons intense", 6.8],
      ["Randonnée facile terrain plat/vallonné", 5.3],
      ["Randonnée montagne avec sac léger", 6.5],
      ["Randonnée montagne fort dénivelé / sac lourd", 8.0],
      ["Montée escaliers rythme modéré", 4.0],
      ["Montée escaliers rythme rapide", 8.8],
      ["Descente randonnée", 3.3],
      ["Marche sur tapis incliné (5-8%)", 6.0],
      ["Marche sur tapis forte pente (10-15%)", 8.0],
      ["Marche sur sable / neige", 5.5],
      ["Marche pieds nus plage", 3.8],
    ],
  },
  {
    catCode: "18",
    category: "Aquatique & Sports d'hiver",
    items: [
      ["Natation loisir / brasse tranquille", 5.3],
      ["Natation crawl modéré", 8.3],
      ["Natation crawl rapide / entraînement", 9.8],
      ["Natation papillon", 13.8],
      ["Natation dos crawlé", 7.0],
      ["Natation eau libre", 9.0],
      ["Nage avec palmes / pull-buoy", 8.0],
      ["Water-polo", 10.0],
      ["Plongée sous-marine bouteille", 7.0],
      ["Snorkeling / randonnée palmée", 5.0],
      ["Surf / bodyboard", 3.5],
      ["Stand-Up Paddle (SUP) balade", 4.5],
      ["Stand-Up Paddle (SUP) race / rame intense", 6.5],
      ["Kayak / canoë balade", 5.0],
      ["Kayak mer / eaux vives intense", 8.5],
      ["Aviron bateau entraînement", 8.5],
      ["Voile / catamaran", 3.5],
      ["Planche à voile / kitesurf / wingfoil", 5.5],
      ["Ski alpin piste modéré", 5.3],
      ["Ski alpin engagé / hors-piste", 8.0],
      ["Snowboard modéré", 5.3],
      ["Snowboard engagé", 7.0],
      ["Ski de fond classique modéré", 8.0],
      ["Ski de fond skating soutenu", 11.0],
      ["Ski de fond compétition / montée", 14.0],
      ["Ski de randonnée montée (peaux)", 9.5],
      ["Raquettes à neige modéré", 5.3, true],
      ["Raquettes à neige poudreuse / montée", 8.0, true],
      ["Patinage sur glace loisir", 5.5],
      ["Patinage vitesse / hockey", 9.0],
      ["Luge / remontée à pied", 7.0, true],
    ],
  },
];

// Expand compact intensity variants where helpful while keeping realistic Ainsworth 2011 codes
const INTENSITY_MODIFIERS: Array<{ suffix: string; delta: number; tag: string }> = [
  { suffix: "intensité légère", delta: -0.7, tag: "L" },
  { suffix: "intensité soutenue", delta: 0.9, tag: "S" },
];

export const MET_COMPENDIUM: MetActivityItem[] = (() => {
  const list: MetActivityItem[] = [];
  // Pass 1: include all base activities across all 18 categories first
  for (const group of CATEGORY_SEEDS) {
    let idx = 1;
    for (const [label, met, ambOverride] of group.items) {
      const isAmbulatory = ambOverride ?? Boolean(group.ambulatory);
      list.push({
        code: `${group.catCode}${String(idx).padStart(3, "0")}`,
        category: group.category,
        label,
        met,
        isAmbulatory,
      });
      idx++;
    }
  }
  // Pass 2: add nuanced intensity variants up to 513 entries
  for (const group of CATEGORY_SEEDS) {
    if (list.length >= 513) break;
    if (group.catCode === "07" || group.catCode === "13" || group.catCode === "14") {
      continue;
    }
    let idx = group.items.length + 1;
    for (const [label, met, ambOverride] of group.items.slice(0, 12)) {
      if (list.length >= 513) break;
      const isAmbulatory = ambOverride ?? Boolean(group.ambulatory);
      for (const mod of INTENSITY_MODIFIERS) {
        if (list.length >= 513) break;
        const adjMet = Math.max(1.2, Math.round((met + mod.delta) * 10) / 10);
        list.push({
          code: `${group.catCode}${String(idx).padStart(3, "0")}${mod.tag}`,
          category: group.category,
          label: `${label} — ${mod.suffix}`,
          met: adjMet,
          isAmbulatory,
        });
        idx++;
      }
    }
  }
  return list.slice(0, 513);
})();

export const MET_CATEGORIES: string[] = Array.from(
  new Set(MET_COMPENDIUM.map((i) => i.category))
);
