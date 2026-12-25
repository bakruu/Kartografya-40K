type Rgb = readonly [number, number, number];

/** Colors and amounts that turn the shared planet shaders into one kind of world. */
export interface PlanetPreset {
  /** Water, from deep to shallow. */
  deep: Rgb;
  shallow: Rgb;
  /** Land, from lowlands to mountains to peaks. */
  low: Rgb;
  high: Rgb;
  peak: Rgb;
  /** 0 = no seas, 1 = almost all water. */
  seaLevel: number;
  /** How far polar ice reaches toward the equator, 0 to 1. */
  ice: number;
  /** City or lava light on the night side. */
  lightColor: Rgb;
  lightAmount: number;
  /** Terrain frequency: higher means smaller continents. */
  scale: number;
  clouds: number;
  cloudColor: Rgb;
  atmosphere: Rgb;
  atmosphereStrength: number;
}

/** Keys match `planetTypes` in src/content/schemas.ts; a unit test keeps them in step. */
export const planetPresets = {
  hive: {
    deep: [0.05, 0.06, 0.06],
    shallow: [0.12, 0.13, 0.11],
    low: [0.3, 0.27, 0.22],
    high: [0.42, 0.38, 0.32],
    peak: [0.55, 0.52, 0.47],
    seaLevel: 0.18,
    ice: 0.05,
    lightColor: [1.0, 0.7, 0.32],
    lightAmount: 1,
    scale: 2.4,
    clouds: 0.35,
    cloudColor: [0.62, 0.56, 0.46],
    atmosphere: [0.85, 0.65, 0.4],
    atmosphereStrength: 0.8,
  },
  forge: {
    deep: [0.12, 0.04, 0.02],
    shallow: [0.2, 0.07, 0.03],
    low: [0.48, 0.18, 0.08],
    high: [0.62, 0.3, 0.15],
    peak: [0.75, 0.5, 0.35],
    seaLevel: 0,
    ice: 0.04,
    lightColor: [1.0, 0.42, 0.12],
    lightAmount: 0.85,
    scale: 2.8,
    clouds: 0.12,
    cloudColor: [0.7, 0.45, 0.3],
    atmosphere: [1.0, 0.5, 0.25],
    atmosphereStrength: 0.6,
  },
  temperate: {
    deep: [0.02, 0.07, 0.2],
    shallow: [0.06, 0.25, 0.4],
    low: [0.16, 0.33, 0.13],
    high: [0.4, 0.36, 0.24],
    peak: [0.82, 0.82, 0.8],
    seaLevel: 0.55,
    ice: 0.18,
    lightColor: [1.0, 0.78, 0.45],
    lightAmount: 0.3,
    scale: 1.9,
    clouds: 0.6,
    cloudColor: [1, 1, 1],
    atmosphere: [0.35, 0.6, 1.0],
    atmosphereStrength: 1,
  },
  desert: {
    deep: [0.3, 0.16, 0.08],
    shallow: [0.45, 0.25, 0.12],
    low: [0.72, 0.48, 0.26],
    high: [0.6, 0.32, 0.18],
    peak: [0.84, 0.68, 0.5],
    seaLevel: 0,
    ice: 0,
    lightColor: [1.0, 0.75, 0.45],
    lightAmount: 0.08,
    scale: 2.2,
    clouds: 0.06,
    cloudColor: [0.9, 0.8, 0.65],
    atmosphere: [1.0, 0.7, 0.45],
    atmosphereStrength: 0.55,
  },
  ice: {
    deep: [0.04, 0.1, 0.18],
    shallow: [0.15, 0.3, 0.4],
    low: [0.75, 0.82, 0.88],
    high: [0.6, 0.68, 0.78],
    peak: [0.95, 0.97, 1.0],
    seaLevel: 0.28,
    ice: 1,
    lightColor: [0.8, 0.9, 1.0],
    lightAmount: 0.12,
    scale: 2.1,
    clouds: 0.45,
    cloudColor: [0.95, 0.97, 1.0],
    atmosphere: [0.6, 0.85, 1.0],
    atmosphereStrength: 0.8,
  },
  ocean: {
    deep: [0.01, 0.05, 0.18],
    shallow: [0.04, 0.3, 0.45],
    low: [0.75, 0.7, 0.5],
    high: [0.25, 0.4, 0.2],
    peak: [0.5, 0.48, 0.42],
    seaLevel: 0.85,
    ice: 0.1,
    lightColor: [1.0, 0.8, 0.5],
    lightAmount: 0.15,
    scale: 2.6,
    clouds: 0.65,
    cloudColor: [1, 1, 1],
    atmosphere: [0.3, 0.6, 1.0],
    atmosphereStrength: 1.05,
  },
  jungle: {
    deep: [0.02, 0.08, 0.1],
    shallow: [0.05, 0.22, 0.2],
    low: [0.07, 0.24, 0.06],
    high: [0.12, 0.3, 0.08],
    peak: [0.35, 0.36, 0.25],
    seaLevel: 0.35,
    ice: 0,
    lightColor: [0.7, 1.0, 0.5],
    lightAmount: 0.05,
    scale: 2.3,
    clouds: 0.75,
    cloudColor: [0.88, 0.95, 0.85],
    atmosphere: [0.45, 0.85, 0.5],
    atmosphereStrength: 0.95,
  },
  barren: {
    deep: [0.15, 0.15, 0.15],
    shallow: [0.22, 0.22, 0.22],
    low: [0.38, 0.37, 0.35],
    high: [0.5, 0.49, 0.47],
    peak: [0.68, 0.67, 0.65],
    seaLevel: 0,
    ice: 0,
    lightColor: [1, 1, 1],
    lightAmount: 0,
    scale: 3.2,
    clouds: 0,
    cloudColor: [1, 1, 1],
    atmosphere: [0.6, 0.6, 0.6],
    atmosphereStrength: 0.15,
  },
  volcanic: {
    deep: [0.05, 0.03, 0.03],
    shallow: [0.1, 0.05, 0.04],
    low: [0.16, 0.12, 0.1],
    high: [0.24, 0.2, 0.17],
    peak: [0.35, 0.3, 0.27],
    seaLevel: 0.2,
    ice: 0,
    lightColor: [1.0, 0.3, 0.06],
    lightAmount: 1,
    scale: 3,
    clouds: 0.3,
    cloudColor: [0.3, 0.27, 0.25],
    atmosphere: [1.0, 0.35, 0.15],
    atmosphereStrength: 0.7,
  },
} as const satisfies Record<string, PlanetPreset>;

export type PlanetType = keyof typeof planetPresets;
