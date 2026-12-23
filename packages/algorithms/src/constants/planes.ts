/**
 * Standard Cephalometric Anatomical Reference Planes & Landmark Pairs.
 *
 * Conventions follow clinical orthodontic cephalometry:
 * - FH: Frankfort Horizontal Plane (Porion -> Orbitale)
 * - SN: Anterior Cranial Base Plane (Sella -> Nasion)
 * - OP: Functional/Bisected Occlusal Plane (mid(U6, L6) -> mid(U1, L1))
 * - MP: Mandibular Plane (Gonion tangent Go1 -> Menton)
 * - PP: Palatal Plane (PNS -> ANS)
 * - EP: Ricketts Esthetic Plane (Soft-tissue Pogonion Pog' -> Pronasale Prn)
 */
export const ANATOMICAL_PLANES = {
  /** Frankfort Horizontal Plane (Po -> Or) */
  FH: ["Po", "Or"] as const,
  /** Reversed Frankfort Horizontal Plane (Or -> Po) */
  HF: ["Or", "Po"] as const,
  /** Occlusal Plane defining points [U6, L6, U1, L1] */
  OP: ["U6", "L6", "U1", "L1"] as const,
  /** Mandibular Plane (Go1 -> Me) */
  MP: ["Go1", "Me"] as const,
  /** Upper Central Incisor Long Axis (U1 -> U1A) */
  U1Line: ["U1", "U1A"] as const,
  /** Lower Central Incisor Long Axis (L1 -> L1A) */
  L1Line: ["L1", "L1A"] as const,
  /** Palatal Plane (PNS -> ANS) */
  PP: ["PNS", "ANS"] as const,
  /** Ricketts Esthetic Plane (Pog' -> Prn) */
  EP: ["Pogprime", "Prn"] as const,
  /** A-Pog Plane (Pog -> A) */
  APo: ["Pog", "A"] as const,
  /** Nasion-Menton Line (N -> Me) */
  NMe: ["N", "Me"] as const,
  /** Nasion-B Plane (N -> B) */
  NB: ["N", "B"] as const,
  /** Facial Plane (N -> Pog) */
  NPog: ["N", "Pog"] as const,
  /** Reversed Facial Plane (Pog -> N) */
  PogN: ["Pog", "N"] as const,
  /** B-N Plane (B -> N) */
  BN: ["B", "N"] as const,
  /** B-A Line (B -> A) */
  BA: ["B", "A"] as const,
  /** Nasion-Sella Line (N -> S) */
  NS: ["N", "S"] as const,
  /** Nasion-A Plane (N -> A) */
  NA: ["N", "A"] as const,
  /** A-N Plane (A -> N) */
  AN: ["A", "N"] as const,
  /** Sella-Nasion Plane (S -> N) */
  SN: ["S", "N"] as const,
  /** Nasion-D Line (N -> D) */
  ND: ["N", "D"] as const,
  /** Posterior Ramus Line (Ar -> Go2) */
  ArGo2: ["Ar", "Go2"] as const,
} as const
