// Risk severity and probability mappings
export const SEVERITY_LEVELS = {
  S1: { value: 1, label: "No injury", color: "bg-green-100 text-green-800" },
  S2: { value: 2, label: "Minor injury", color: "bg-yellow-100 text-yellow-800" },
  S3: { value: 3, label: "Serious injury", color: "bg-orange-100 text-orange-800" },
  S4: { value: 4, label: "Severe injury", color: "bg-red-100 text-red-800" },
  S5: { value: 5, label: "Death", color: "bg-red-100 text-red-800" },
};

export const PROBABILITY_LEVELS = {
  P1: { value: 1, label: "Very rare", color: "bg-green-100 text-green-800" },
  P2: { value: 2, label: "Rare", color: "bg-yellow-100 text-yellow-800" },
  P3: { value: 3, label: "Occasional", color: "bg-orange-100 text-orange-800" },
  P4: { value: 4, label: "Frequent", color: "bg-red-100 text-red-800" },
  P5: { value: 5, label: "Very frequent", color: "bg-red-100 text-red-800" },
};

// Calculate risk score
export function calculateRiskScore(severity: string, probability: string): number {
  const sValue = SEVERITY_LEVELS[severity as keyof typeof SEVERITY_LEVELS]?.value || 0;
  const pValue = PROBABILITY_LEVELS[probability as keyof typeof PROBABILITY_LEVELS]?.value || 0;
  return sValue * pValue;
}

// Get risk level based on score
export function getRiskLevel(score: number): {
  level: "low" | "medium" | "high";
  color: string;
  bgColor: string;
} {
  if (score <= 6) {
    return {
      level: "low",
      color: "text-green-800",
      bgColor: "bg-green-100"
    };
  }
  if (score <= 12) {
    return {
      level: "medium", 
      color: "text-yellow-800",
      bgColor: "bg-yellow-100"
    };
  }
  return {
    level: "high",
    color: "text-red-800", 
    bgColor: "bg-red-100"
  };
}

// Check if risk is high priority
export function isHighPriorityRisk(severity: string, probability: string, score?: number): boolean {
  const calculatedScore = score || calculateRiskScore(severity, probability);
  const sValue = SEVERITY_LEVELS[severity as keyof typeof SEVERITY_LEVELS]?.value || 0;
  const pValue = PROBABILITY_LEVELS[probability as keyof typeof PROBABILITY_LEVELS]?.value || 0;
  
  return sValue >= 4 || pValue >= 4 || calculatedScore >= 12;
}

// Format risk score display
export function formatRiskScore(severity: string, probability: string, score?: number): string {
  const calculatedScore = score || calculateRiskScore(severity, probability);
  return `${severity}×${probability}=${calculatedScore}`;
}

// Quality gate logic for releases
export function calculateQualityGate(
  impactedRisks: Array<{status: string}>,
  executedTests: Array<{result: string}>
): boolean {
  // All impacted risks must be in Mitigated or Verified status
  const risksOk = impactedRisks.every(risk => 
    risk.status === "Mitigated" || risk.status === "Verified"
  );
  
  // All executed tests must pass
  const testsOk = executedTests.every(test => test.result === "Pass");
  
  return risksOk && testsOk;
}

// Check if release can be approved
export function canApproveRelease(
  status: string,
  qualityGate: boolean
): boolean {
  return status === "QA" && qualityGate === true;
}
