import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: string;
  variant?: "default" | "secondary" | "destructive" | "outline";
  className?: string;
}

const statusColors = {
  // Risk statuses
  "Open": "bg-red-100 text-red-800",
  "Mitigated": "bg-yellow-100 text-yellow-800", 
  "Verified": "bg-blue-100 text-blue-800",
  "Closed": "bg-green-100 text-green-800",
  
  // Release statuses
  "Build": "bg-gray-100 text-gray-800",
  "QA": "bg-yellow-100 text-yellow-800",
  "Approved": "bg-blue-100 text-blue-800",
  "Live": "bg-green-100 text-green-800",
  
  // Test results
  "Pass": "bg-green-100 text-green-800",
  "Fail": "bg-red-100 text-red-800",
  "N/A": "bg-gray-100 text-gray-800",
  
  // Incident statuses
  "In progress": "bg-yellow-100 text-yellow-800",
  
  // General statuses
  "Active": "bg-green-100 text-green-800",
  "Inactive": "bg-gray-100 text-gray-800",
  "Pending": "bg-yellow-100 text-yellow-800",
  "Complete": "bg-green-100 text-green-800",
  "Overdue": "bg-red-100 text-red-800",
};

export default function StatusBadge({ status, variant = "secondary", className }: StatusBadgeProps) {
  const colorClass = statusColors[status as keyof typeof statusColors] || "bg-gray-100 text-gray-800";
  
  return (
    <Badge 
      variant={variant}
      className={cn(colorClass, "font-medium", className)}
      data-testid={`status-badge-${status.toLowerCase().replace(/\s+/g, '-')}`}
    >
      {status}
    </Badge>
  );
}
