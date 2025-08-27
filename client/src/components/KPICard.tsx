import { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  color?: "default" | "destructive" | "warning" | "success";
  className?: string;
  onClick?: () => void;
}

export default function KPICard({ 
  title, 
  value, 
  subtitle, 
  icon, 
  color = "default",
  className,
  onClick 
}: KPICardProps) {
  const colorVariants = {
    default: {
      value: "text-foreground",
      icon: "bg-muted text-muted-foreground"
    },
    destructive: {
      value: "text-destructive",
      icon: "bg-destructive/10 text-destructive"
    },
    warning: {
      value: "text-orange-600",
      icon: "bg-orange-100 text-orange-600"
    },
    success: {
      value: "text-green-600",
      icon: "bg-green-100 text-green-600"
    }
  };

  const variant = colorVariants[color];

  return (
    <Card 
      className={cn(
        "transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-1",
        className
      )}
      onClick={onClick}
      data-testid={`kpi-card-${title.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className={cn("text-2xl font-bold", variant.value)} data-testid="kpi-value">
              {value}
            </p>
            {subtitle && (
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            )}
          </div>
          <div className={cn("h-12 w-12 rounded-lg flex items-center justify-center", variant.icon)}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
