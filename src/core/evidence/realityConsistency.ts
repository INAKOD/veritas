export interface EvidenceItem {
  id: string;
  type: "photo" | "video" | "audio" | "document" | "article";
  timestampIso?: string;
  location?: { lat: number; lon: number; label?: string };
  lightingAzimuthDeg?: number; // 0..360
  weather?: "sunny" | "rainy" | "cloudy" | "night" | "snow";
  audioEvent?: string;
  visualEvent?: string;
  claimedDate?: string;
}

export interface RealityContradiction {
  subsystem: "SPATIAL" | "TEMPORAL" | "AUDIO_VISUAL" | "PHYSICAL" | "DOCUMENTARY";
  severity: "HIGH" | "MEDIUM";
  itemsInvolved: string[];
  detail: string;
  alternativeExplanation: string;
}

export interface RealityConsistencyReport {
  consistent: boolean;
  consistencyScore: number; // 0..100
  contradictions: RealityContradiction[];
  checkedSubsystems: string[];
}

function haversineKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function angularDiffDeg(a: number, b: number): number {
  const diff = Math.abs(((a - b + 540) % 360) - 180);
  return diff;
}

/**
 * Veritas Reality Consistency Engine (5 subsystems: Spatial, Temporal,
 * Audio-Visual, Physical lighting/weather, Documentary).
 * Never claims absolute truth — explicitly lists contradictions AND alternative explanations.
 */
export function evaluateRealityConsistency(
  items: EvidenceItem[]
): RealityConsistencyReport {
  const contradictions: RealityContradiction[] = [];

  for (let i = 0; i < items.length; i++) {
    const a = items[i];

    // Audio-Visual mismatch inside same item
    if (
      a.audioEvent &&
      a.visualEvent &&
      a.audioEvent.toLowerCase() !== a.visualEvent.toLowerCase()
    ) {
      contradictions.push({
        subsystem: "AUDIO_VISUAL",
        severity: "HIGH",
        itemsInvolved: [a.id],
        detail: `Contradiction audio/visuel sur ${a.id} : audio="${a.audioEvent}" vs visuel="${a.visualEvent}".`,
        alternativeExplanation:
          "Bande-son doublée, montée ultérieurement ou bruit hors champ.",
      });
    }

    // Documentary date vs timestamp mismatch
    if (a.claimedDate && a.timestampIso) {
      const tsDate = a.timestampIso.slice(0, 10);
      if (a.claimedDate !== tsDate) {
        contradictions.push({
          subsystem: "DOCUMENTARY",
          severity: "MEDIUM",
          itemsInvolved: [a.id],
          detail: `Date déclarée (${a.claimedDate}) incohérente avec l'horodatage (${tsDate}) sur ${a.id}.`,
          alternativeExplanation:
            "Horloge de l'appareil mal réglée ou décalage de fuseau horaire.",
        });
      }
    }

    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];

      // Spatial + Temporal travel-speed impossibility
      if (a.location && b.location && a.timestampIso && b.timestampIso) {
        const dtHours =
          Math.abs(Date.parse(a.timestampIso) - Date.parse(b.timestampIso)) /
          3_600_000;
        const distKm = haversineKm(a.location, b.location);
        if (distKm > 50 && dtHours < distKm / 900) {
          contradictions.push({
            subsystem: "SPATIAL",
            severity: "HIGH",
            itemsInvolved: [a.id, b.id],
            detail: `Déplacement physiquement improbable : ${Math.round(distKm)} km en ${dtHours.toFixed(2)} h entre ${a.id} et ${b.id}.`,
            alternativeExplanation:
              "Deux opérateurs différents ou métadonnées GPS/horloge falsifiées.",
          });
        }
      }

      // Physical lighting / shadow direction conflict at close timestamps
      if (
        a.lightingAzimuthDeg !== undefined &&
        b.lightingAzimuthDeg !== undefined &&
        a.timestampIso &&
        b.timestampIso
      ) {
        const dtMinutes =
          Math.abs(Date.parse(a.timestampIso) - Date.parse(b.timestampIso)) /
          60_000;
        const angle = angularDiffDeg(
          a.lightingAzimuthDeg,
          b.lightingAzimuthDeg
        );
        if (dtMinutes <= 30 && angle > 45) {
          contradictions.push({
            subsystem: "PHYSICAL",
            severity: "HIGH",
            itemsInvolved: [a.id, b.id],
            detail: `Incohérence physique d'éclairage/ombres (${Math.round(angle)}° d'écart en ${Math.round(dtMinutes)} min) entre ${a.id} et ${b.id}.`,
            alternativeExplanation:
              "Source lumineuse artificielle locale ou orientation miroir de la caméra.",
          });
        }
      }

      // Weather conflict at same time window
      if (a.weather && b.weather && a.weather !== b.weather && a.timestampIso && b.timestampIso) {
        const dtMinutes =
          Math.abs(Date.parse(a.timestampIso) - Date.parse(b.timestampIso)) /
          60_000;
        if (dtMinutes <= 20) {
          contradictions.push({
            subsystem: "TEMPORAL",
            severity: "MEDIUM",
            itemsInvolved: [a.id, b.id],
            detail: `Conditions météo incompatibles (${a.weather} vs ${b.weather}) sur un même créneau (${Math.round(dtMinutes)} min) entre ${a.id} et ${b.id}.`,
            alternativeExplanation:
              "Médias capturés à des dates ou lieux différents puis regroupés.",
          });
        }
      }
    }
  }

  const penalty = contradictions.reduce(
    (acc, c) => acc + (c.severity === "HIGH" ? 30 : 15),
    0
  );
  const consistencyScore = Math.max(0, 100 - penalty);

  return {
    consistent: contradictions.length === 0,
    consistencyScore,
    contradictions,
    checkedSubsystems: [
      "SPATIAL",
      "TEMPORAL",
      "AUDIO_VISUAL",
      "PHYSICAL",
      "DOCUMENTARY",
    ],
  };
}
