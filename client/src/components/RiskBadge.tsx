import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface RiskBadgeProps {
  severity: string;
  probability: string;
  score?: number;
  className?: string;
}

export default function RiskBadge({ severity, probability, score, className }: RiskBadgeProps) {
  const calculatedScore = score || (parseInt(severity.slice(1)) * parseInt(probability.slice(1)));
  
  const getRiskLevel = (score: number) => {
    if (score <= 6) return { level: "low", color: "bg-green-100 text-green-800" };
    if (score <= 12) return { level: "medium", color: "bg-yellow-100 text-yellow-800" };
    return { level: "high", color: "bg-red-100 text-red-800" };
  };

  const { level, color } = getRiskLevel(calculatedScore);

  return (
    <Badge 
      variant="secondary" 
      className={cn(color, "font-medium", className)}
      data-testid={`risk-badge-${level}`}
    >
      {severity}×{probability}={calculatedScore}
    </Badge>
  );
}
