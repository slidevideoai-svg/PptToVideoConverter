import { cn } from "@/lib/utils";

interface NotificationBadgeProps {
  count: number;
  className?: string;
  showZero?: boolean;
}

export function NotificationBadge({ count, className, showZero = false }: NotificationBadgeProps) {
  if (count === 0 && !showZero) {
    return null;
  }

  return (
    <div
      className={cn(
        "absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-medium text-white",
        count > 99 && "h-6 w-6 text-[9px]",
        className
      )}
      data-testid="notification-badge"
    >
      {count > 99 ? "99+" : count}
    </div>
  );
}