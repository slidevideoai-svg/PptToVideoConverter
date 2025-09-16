import { useNotifications } from "@/contexts/notification-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, Check, CheckCheck, Clock, AlertCircle, CheckCircle, Upload, Users } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import Header from "@/components/header";
import Sidebar from "@/components/sidebar";

const getNotificationIcon = (type: string) => {
  switch (type) {
    case "conversion_complete":
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    case "conversion_failed":
      return <AlertCircle className="h-4 w-4 text-red-500" />;
    case "collaboration_invite":
      return <Users className="h-4 w-4 text-blue-500" />;
    case "collaboration_removed":
      return <Users className="h-4 w-4 text-orange-500" />;
    case "export_started":
      return <Upload className="h-4 w-4 text-purple-500" />;
    case "export_cancelled":
      return <AlertCircle className="h-4 w-4 text-gray-500" />;
    default:
      return <Bell className="h-4 w-4 text-blue-500" />;
  }
};

const getNotificationTypeLabel = (type: string) => {
  switch (type) {
    case "conversion_complete":
      return "Conversão Completa";
    case "conversion_failed":
      return "Conversão Falhou";
    case "collaboration_invite":
      return "Convite de Colaboração";
    case "collaboration_removed":
      return "Colaboração Removida";
    case "export_started":
      return "Exportação Iniciada";
    case "export_cancelled":
      return "Exportação Cancelada";
    default:
      return "Notificação";
  }
};

export default function Notifications() {
  const { 
    notifications, 
    unreadCount, 
    markAsRead, 
    markAllAsRead, 
    deleteNotification,
    isLoading 
  } = useNotifications();

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <div className="flex">
        <Sidebar />
        
        <main className="flex-1 p-6">
          <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight" data-testid="heading-notifications">
              Notificações
            </h1>
            <p className="text-muted-foreground" data-testid="text-notifications-description">
              Acompanhe todas as suas notificações e atualizações
            </p>
          </div>
          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <Badge variant="secondary" data-testid="badge-unread-count">
                {unreadCount} não lidas
              </Badge>
            )}
            {notifications.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => markAllAsRead()}
                disabled={unreadCount === 0}
                data-testid="button-mark-all-read"
              >
                <CheckCheck className="h-4 w-4 mr-2" />
                Marcar todas como lidas
              </Button>
            )}
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Central de Notificações
            </CardTitle>
            <CardDescription>
              Visualize e gerencie todas as suas notificações em um só lugar
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8" data-testid="loading-notifications">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : notifications.length === 0 ? (
              <div className="text-center py-8" data-testid="empty-state-notifications">
                <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium text-muted-foreground mb-2">
                  Nenhuma notificação
                </h3>
                <p className="text-sm text-muted-foreground">
                  Quando você tiver notificações, elas aparecerão aqui.
                </p>
              </div>
            ) : (
              <ScrollArea className="h-[600px]">
                <div className="space-y-4">
                  {notifications.map((notification, index) => (
                    <div key={notification.id}>
                      <div 
                        className={`flex items-start gap-4 p-4 rounded-lg border transition-colors ${
                          !notification.isRead 
                            ? 'bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800' 
                            : 'bg-background hover:bg-muted/50'
                        }`}
                        data-testid={`notification-item-${notification.id}`}
                      >
                        <div className="flex-shrink-0 mt-1">
                          {getNotificationIcon(notification.type)}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <p className="text-sm font-medium" data-testid={`text-notification-title-${notification.id}`}>
                                  {notification.title}
                                </p>
                                {!notification.isRead && (
                                  <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0" />
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground" data-testid={`text-notification-message-${notification.id}`}>
                                {notification.message}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                <Badge variant="outline" className="text-xs">
                                  {getNotificationTypeLabel(notification.type)}
                                </Badge>
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {formatDistanceToNow(new Date(notification.createdAt), {
                                    addSuffix: true,
                                    locale: ptBR
                                  })}
                                </span>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-2">
                              {!notification.isRead && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => markAsRead(notification.id)}
                                  data-testid={`button-mark-read-${notification.id}`}
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteNotification(notification.id)}
                                className="text-destructive hover:text-destructive"
                                data-testid={`button-delete-${notification.id}`}
                              >
                                ×
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      {index < notifications.length - 1 && <Separator className="my-2" />}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
          </div>
        </main>
      </div>
    </div>
  );
}