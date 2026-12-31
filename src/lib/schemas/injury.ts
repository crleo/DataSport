import { z } from "zod";

export const BODY_PART_VALUES = [
  "foot",
  "ankle",
  "achilles",
  "calf",
  "shin",
  "knee",
  "hamstring",
  "quad",
  "hip",
  "glute",
  "lower_back",
  "upper_body",
  "other",
] as const;

export type BodyPart = (typeof BODY_PART_VALUES)[number];

export const BODY_PART_LABELS: Record<BodyPart, string> = {
  foot: "Pied / Voûte",
  ankle: "Cheville",
  achilles: "Tendon d'Achille",
  calf: "Mollet",
  shin: "Tibia / Périostite",
  knee: "Genou",
  hamstring: "Ischio-jambier",
  quad: "Quadriceps",
  hip: "Hanche / Aine",
  glute: "Fessier",
  lower_back: "Lombaires",
  upper_body: "Haut du corps",
  other: "Autre zone",
};

export const INJURY_SIDE_VALUES = ["left", "right", "bilateral", "center"] as const;
export type InjurySide = (typeof INJURY_SIDE_VALUES)[number];

export const INJURY_SIDE_LABELS: Record<InjurySide, string> = {
  left: "Gauche",
  right: "Droite",
  bilateral: "Bilatéral",
  center: "Central",
};

export const INJURY_STATUS_VALUES = ["active", "monitoring", "resolved"] as const;
export type InjuryStatus = (typeof INJURY_STATUS_VALUES)[number];

export const INJURY_STATUS_LABELS: Record<InjuryStatus, string> = {
  active: "Active",
  monitoring: "À surveiller",
  resolved: "Résolue",
};

export const injuryFormSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  bodyPart: z.enum(BODY_PART_VALUES),
  side: z.enum(INJURY_SIDE_VALUES).default("bilateral"),
  severity: z.coerce.number().int().min(1).max(5),
  status: z.enum(INJURY_STATUS_VALUES).default("active"),
  notes: z.string().max(400).optional().nullable(),
});

export type InjuryFormInput = z.infer<typeof injuryFormSchema>;
