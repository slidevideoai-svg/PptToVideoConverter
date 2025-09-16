import { formatDistanceToNow } from "date-fns";
import { X, Check, ExternalLink, User, Clock, AlertCircle, CheckCircle, FileVideo } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Notification } from "@/contexts/notification-context";

interface NotificationItemProps {
  notification: Notification;
  onMarkAsRead?: (id: string) => void;
  onDelete?: (id: string) => void;
  onAction?: (notification: Notification) => void;
  compact?: boolean;
}

export function NotificationItem({
  notification,
  onMarkAsRead,
  onDelete,
  onAction,
  compact = false
}: NotificationItemProps) {
  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'conversion_complete':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'conversion_failed':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'conversion_progress':
      case 'conversion_processing':
      case 'conversion_started':
        return <Clock className="h-4 w-4 text-blue-500" />;
      case 'collaboration_invite':
      case 'user_joined':
      case 'user_left':
        return <User className="h-4 w-4 text-purple-500" />;
      case 'system_update':
        return <FileVideo className="h-4 w-4 text-orange-500" />;
      default:
        return <AlertCircle className="h-4 w-4 text-gray-500" />;
    }
  };

  const getActionLabel = (type: string) => {
    switch (type) {
      case 'conversion_complete':
        return 'View Video';
      case 'conversion_failed':
        return 'Retry';
      case 'collaboration_invite':
        return 'View Project';
      default:
        return null;
    }
  };

  const hasAction = ['conversion_complete', 'conversion_failed', 'collaboration_invite'].includes(notification.type);

  return (
    <div
      className={cn(
        "group relative border-b border-border/40 p-4 transition-colors hover:bg-muted/50",
        !notification.isRead && "bg-blue-50 dark:bg-blue-950/20 border-l-4 border-l-blue-500",
        compact && "px-3 py-2"
      )}
      data-testid={`notification-item-${notification.id}`}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className="flex-shrink-0 mt-0.5">
          {getNotificationIcon(notification.type)}
        </div>
        
        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <h4
                className={cn(
                  "text-sm font-medium text-foreground",
                  !notification.isRead && "font-semibold",
                  compact && "text-xs"
                )}
              >
                {notification.title}
              </h4>
              <p
                className={cn(
                  "text-sm text-muted-foreground mt-1 line-clamp-2",
                  compact && "text-xs line-clamp-1"
                )}
              >
                {notification.message}
              </p>
            </div>
            
            {/* Actions */}
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              {!notification.isRead && onMarkAsRead && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    onMarkAsRead(notification.id);
                  }}
                  className="h-6 w-6 p-0"
                  data-testid={`button-mark-read-${notification.id}`}
                >
                  <Check className="h-3 w-3" />
                </Button>
              )}
              {onDelete && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(notification.id);
                  }}
                  className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                  data-testid={`button-delete-${notification.id}`}
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>
          </div>
          
          {/* Timestamp and Action */}
          <div className="flex items-center justify-between mt-2">
            <span
              className={cn(
                "text-xs text-muted-foreground",
                compact && "text-[10px]"
              )}
            >
              {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
            </span>
            
            {hasAction && onAction && (
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onAction(notification);
                }}
                className={cn(
                  "h-6 text-xs",
                  compact && "h-5 text-[10px] px-2"
                )}
                data-testid={`button-action-${notification.id}`}
              >
                {getActionLabel(notification.type)}
                <ExternalLink className="h-3 w-3 ml-1" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}