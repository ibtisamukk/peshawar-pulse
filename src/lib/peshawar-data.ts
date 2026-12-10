import type { CategoryId, CategoryMeta, Neighborhood } from "./types";

export const CATEGORIES: CategoryMeta[] = [
  {
    id: "road_damage",
    label: "Road Damage",
    shortLabel: "Roads",
    color: "#ea580c",
    bgClass: "bg-orange-50",
    textClass: "text-orange-700",
    borderClass: "border-orange-200",
    dotColor: "#ea580c",
  },
  {
    id: "garbage",
    label: "Garbage & Sanitation",
    shortLabel: "Garbage",
    color: "#d97706",
    bgClass: "bg-amber-50",
    textClass: "text-amber-800",
    borderClass: "border-amber-200",
    dotColor: "#d97706",
  },
  {
    id: "streetlight",
    label: "Broken Streetlights",
    shortLabel: "Lights",
    color: "#7c3aed",
    bgClass: "bg-violet-50",
    textClass: "text-violet-700",
    borderClass: "border-violet-200",
    dotColor: "#7c3aed",
  },
  {
    id: "water",
    label: "Water Supply",
    shortLabel: "Water",
    color: "#0284c7",
    bgClass: "bg-sky-50",
    textClass: "text-sky-700",
    borderClass: "border-sky-200",
    dotColor: "#0284c7",
  },
  {
    id: "traffic",
    label: "Traffic Congestion",
    shortLabel: "Traffic",
    color: "#e11d48",
    bgClass: "bg-rose-50",
    textClass: "text-rose-700",
    borderClass: "border-rose-200",
    dotColor: "#e11d48",
  },
  {
    id: "power",
    label: "Power Outage",
    shortLabel: "Power",
    color: "#2563eb",
    bgClass: "bg-blue-50",
    textClass: "text-blue-700",
    borderClass: "border-blue-200",
    dotColor: "#2563eb",
  },
  {
    id: "other",
    label: "Other Civic Issue",
    shortLabel: "Other",
    color: "#059669",
    bgClass: "bg-emerald-50",
    textClass: "text-emerald-700",
    borderClass: "border-emerald-200",
    dotColor: "#059669",
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<CategoryId, CategoryMeta>;

// Real geographic coordinates across Peshawar
export const PESHAWAR_NEIGHBORHOODS: Neighborhood[] = [
  {
    name: "Hayatabad",
    zone: "West Township",
    lat: 33.9912,
    lng: 71.4485,
    description: "Phases 1–7 residential & industrial corridors",
  },
  {
    name: "Board Bazaar",
    zone: "University Rd Corridor",
    lat: 33.9998,
    lng: 71.4805,
    description: "BRT transit hub & commercial junction",
  },
  {
    name: "University Town",
    zone: "Central West",
    lat: 34.0005,
    lng: 71.4985,
    description: "University Rd, cafes & campus surroundings",
  },
  {
    name: "Tehkal",
    zone: "University Rd",
    lat: 34.0022,
    lng: 71.5125,
    description: "Busy arterial link along University Road",
  },
  {
    name: "Warsak Road",
    zone: "North West",
    lat: 34.0345,
    lng: 71.5185,
    description: "Northern residential spine & schools corridor",
  },
  {
    name: "Peshawar Cantt",
    zone: "Central",
    lat: 34.0052,
    lng: 71.5392,
    description: "Cantonment, Mall Rd & civic offices",
  },
  {
    name: "Saddar",
    zone: "Central Commercial",
    lat: 34.0012,
    lng: 71.5455,
    description: "Main commercial district & markets",
  },
  {
    name: "Qissa Khwani",
    zone: "Walled City",
    lat: 34.0095,
    lng: 71.5735,
    description: "Historic Old City bazaars & Chowk Yadgar",
  },
  {
    name: "Gulbahar",
    zone: "East Central",
    lat: 34.0172,
    lng: 71.5922,
    description: "GT Road east & residential neighborhoods",
  },
  {
    name: "Dalazak Road",
    zone: "North East",
    lat: 34.0342,
    lng: 71.5845,
    description: "Northern Ring Road connector",
  },
  {
    name: "Ring Road",
    zone: "South Bypass",
    lat: 33.9725,
    lng: 71.5345,
    description: "High-speed southern orbital & interchanges",
  },
  {
    name: "Kohat Road",
    zone: "South",
    lat: 33.9628,
    lng: 71.5655,
    description: "Southern highway entrance & markets",
  },
];

// Geographic bounds covering Peshawar metro for crisp SVG map projection
export const MAP_BOUNDS = {
  minLat: 33.948,
  maxLat: 34.052,
  minLng: 71.425,
  maxLng: 71.618,
};

export function projectToMap(lat: number, lng: number): { x: number; y: number } {
  const xPct =
    ((lng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng)) * 100;
  const yPct =
    (1 - (lat - MAP_BOUNDS.minLat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat)) *
    100;
  return {
    x: Math.max(4, Math.min(96, xPct)),
    y: Math.max(6, Math.min(94, yPct)),
  };
}

export function unprojectFromMap(xPct: number, yPct: number): {
  lat: number;
  lng: number;
} {
  const lng =
    MAP_BOUNDS.minLng + (xPct / 100) * (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng);
  const lat =
    MAP_BOUNDS.minLat +
    (1 - yPct / 100) * (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat);
  return {
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
  };
}

export function findNearestNeighborhood(lat: number, lng: number): Neighborhood {
  let nearest = PESHAWAR_NEIGHBORHOODS[0];
  let bestDist = Infinity;
  for (const n of PESHAWAR_NEIGHBORHOODS) {
    const d = Math.hypot(n.lat - lat, n.lng - lng);
    if (d < bestDist) {
      bestDist = d;
      nearest = n;
    }
  }
  return nearest;
}

export function getSeverityLevel(confirmations: number, status: string) {
  if (status === "resolved") {
    return {
      label: "Resolved",
      tier: "resolved" as const,
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dotClass: "bg-emerald-600",
      ringColor: "#059669",
    };
  }
  if (confirmations >= 6) {
    return {
      label: "Urgent hotspot",
      tier: "critical" as const,
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      dotClass: "bg-rose-600",
      ringColor: "#e11d48",
    };
  }
  if (confirmations >= 3) {
    return {
      label: "Confirmed active",
      tier: "verified" as const,
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      dotClass: "bg-amber-600",
      ringColor: "#d97706",
    };
  }
  return {
    label: "Reported",
    tier: "new" as const,
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    dotClass: "bg-sky-600",
    ringColor: "#0284c7",
  };
}

export function timeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 15) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
