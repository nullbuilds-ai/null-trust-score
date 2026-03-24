export interface DimensionWeights {
  security: number;
  reliability: number;
  documentation: number;
  maintenance: number;
  design: number;
  ecosystem: number;
}

export const WEIGHTS: DimensionWeights = {
  security: 0.25,
  reliability: 0.20,
  documentation: 0.15,
  maintenance: 0.20,
  design: 0.10,
  ecosystem: 0.10,
};

export type Dimension = keyof DimensionWeights;

export const DIMENSIONS: Dimension[] = [
  "security",
  "reliability",
  "documentation",
  "maintenance",
  "design",
  "ecosystem",
];

export interface DimensionScores {
  security: number;
  reliability: number;
  documentation: number;
  maintenance: number;
  design: number;
  ecosystem: number;
}
