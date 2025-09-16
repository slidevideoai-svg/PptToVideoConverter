import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  max?: number;
  className?: string;
  showShimmer?: boolean;
}

export default function ProgressBar({ 
  value, 
  max = 100, 
  className, 
  showShimmer = false 
}: ProgressBarProps) {
  const percentage = Math.min((value / max) * 100, 100);

  return (
    <div className={cn("progress-bar bg-muted rounded-full h-2", className)}>
      <div 
        className={cn(
          "h-full bg-gradient-to-r from-primary to-secondary rounded-full transition-all duration-500",
          showShimmer && percentage < 100 && "progress-bar"
        )}
        style={{ width: `${percentage}%` }}
        data-testid="progress-bar-fill"
      />
    </div>
  );
}
