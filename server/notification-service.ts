import { storage } from "./storage";
import { InsertNotification } from "@shared/schema";
import WebSocket from "ws";

// Notification templates for different event types
const NOTIFICATION_TEMPLATES = {
  conversion_started: {
    title: "Conversion Started",
    message: "Your presentation upload has started and will be processed shortly.",
    type: "conversion_started"
  },
  conversion_processing: {
    title: "Processing Your Presentation",
    message: "Your presentation is being converted. This may take a few minutes.",
    type: "conversion_processing"
  },
  conversion_progress: {
    title: "Conversion in Progress",
    message: (progress: number) => `Converting your presentation... ${progress}% complete`,
    type: "conversion_progress"
  },
  conversion_completed: {
    title: "Video Ready!",
    message: "Your presentation has been successfully converted to video. Click to view and download.",
    type: "conversion_complete"
  },
  conversion_failed: {
    title: "Conversion Failed",
    message: "We encountered an issue converting your presentation. Please try again or contact support.",
    type: "conversion_failed"
  },
  collaboration_invite: {
    title: "Collaboration Invitation",
    message: (projectName: string, inviterName: string) => `${inviterName} invited you to collaborate on "${projectName}"`,
    type: "collaboration_invite"
  },
  user_joined: {
    title: "User Joined",
    message: (username: string, projectName: string) => `${username} joined your project "${projectName}"`,
    type: "collaboration_activity"
  },
  user_left: {
    title: "User Left",
    message: (username: string, projectName: string) => `${username} left your project "${projectName}"`,
    type: "collaboration_activity"
  },
  system_update: {
    title: "System Update",
    message: "New features and improvements are now available in your account.",
    type: "system_update"
  },
  tts_completed: {
    title: "Narration Generated",
    message: "Your text-to-speech narration has been successfully generated and added to the timeline.",
    type: "tts_completed"
  },
  tts_failed: {
    title: "Narration Generation Failed",
    message: "We encountered an issue generating your text-to-speech narration. Please try again.",
    type: "tts_failed"
  }
};

export class NotificationService {
  private static instance: NotificationService;
  private wsClients: Map<string, WebSocket[]> = new Map(); // userId -> WebSocket connections

  public static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  // Register WebSocket connection for real-time notifications
  public registerWebSocketClient(userId: string, ws: WebSocket): void {
    if (!this.wsClients.has(userId)) {
      this.wsClients.set(userId, []);
    }
    
    const userConnections = this.wsClients.get(userId)!;
    userConnections.push(ws);

    // Clean up on disconnect
    ws.on('close', () => {
      const connections = this.wsClients.get(userId) || [];
      const index = connections.indexOf(ws);
      if (index > -1) {
        connections.splice(index, 1);
      }
      if (connections.length === 0) {
        this.wsClients.delete(userId);
      }
    });
  }

  // Send real-time notification via WebSocket
  private sendRealTimeNotification(userId: string, notification: any): void {
    const connections = this.wsClients.get(userId);
    if (connections) {
      const message = {
        type: 'notification',
        data: notification,
        timestamp: Date.now()
      };

      connections.forEach(ws => {
        if (ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(JSON.stringify(message));
          } catch (error) {
            console.error('Error sending WebSocket notification:', error);
          }
        }
      });
    }
  }

  // Create and send notification
  public async createNotification(
    userId: string,
    templateKey: keyof typeof NOTIFICATION_TEMPLATES,
    data?: { projectId?: string; projectName?: string; username?: string; progress?: number; [key: string]: any }
  ): Promise<void> {
    try {
      const template = NOTIFICATION_TEMPLATES[templateKey];
      if (!template) {
        throw new Error(`Unknown notification template: ${templateKey}`);
      }

      let message = template.message;
      if (typeof message === 'function') {
        // Dynamic message generation based on template parameters
        if (templateKey === 'conversion_progress' && data?.progress !== undefined) {
          message = (message as any)(data.progress);
        } else if (templateKey === 'collaboration_invite' && data?.projectName && data?.username) {
          message = (message as any)(data.projectName, data.username);
        } else if ((templateKey === 'user_joined' || templateKey === 'user_left') && data?.username && data?.projectName) {
          message = (message as any)(data.username, data.projectName);
        } else {
          message = template.message as string;
        }
      }

      const notificationData: InsertNotification & { userId: string; projectId?: string } = {
        userId,
        projectId: data?.projectId,
        type: template.type,
        title: template.title,
        message: message as string,
        data: data || {}
      };

      // Store notification in database
      const notification = await storage.createNotification(notificationData);

      // Send real-time notification via WebSocket
      this.sendRealTimeNotification(userId, notification);

      console.log(`Notification sent to user ${userId}: ${template.title}`);
    } catch (error) {
      console.error('Error creating notification:', error);
    }
  }

  // Project conversion workflow notifications
  public async notifyConversionStarted(userId: string, projectId: string): Promise<void> {
    await this.createNotification(userId, 'conversion_started', { projectId });
  }

  public async notifyConversionProcessing(userId: string, projectId: string): Promise<void> {
    await this.createNotification(userId, 'conversion_processing', { projectId });
  }

  public async notifyConversionProgress(userId: string, projectId: string, progress: number): Promise<void> {
    // Only send progress notifications at specific intervals to avoid spam
    if (progress % 25 === 0 || progress >= 95) {
      await this.createNotification(userId, 'conversion_progress', { projectId, progress });
    }
  }

  public async notifyConversionCompleted(userId: string, projectId: string, projectName: string): Promise<void> {
    await this.createNotification(userId, 'conversion_completed', { projectId, projectName });
  }

  public async notifyConversionFailed(userId: string, projectId: string, error?: string): Promise<void> {
    await this.createNotification(userId, 'conversion_failed', { projectId, error });
  }

  // Collaboration notifications
  public async notifyCollaborationInvite(userId: string, projectId: string, projectName: string, inviterName: string): Promise<void> {
    await this.createNotification(userId, 'collaboration_invite', { projectId, projectName, username: inviterName });
  }

  public async notifyUserJoined(userId: string, projectId: string, projectName: string, joinedUsername: string): Promise<void> {
    await this.createNotification(userId, 'user_joined', { projectId, projectName, username: joinedUsername });
  }

  public async notifyUserLeft(userId: string, projectId: string, projectName: string, leftUsername: string): Promise<void> {
    await this.createNotification(userId, 'user_left', { projectId, projectName, username: leftUsername });
  }

  // System notifications
  public async notifySystemUpdate(userId: string, updateDetails?: string): Promise<void> {
    await this.createNotification(userId, 'system_update', { details: updateDetails });
  }

  // Broadcast notification to multiple users
  public async broadcastNotification(
    userIds: string[],
    templateKey: keyof typeof NOTIFICATION_TEMPLATES,
    data?: any
  ): Promise<void> {
    const promises = userIds.map(userId => this.createNotification(userId, templateKey, data));
    await Promise.all(promises);
  }

  // Get notification statistics
  public async getNotificationStats(userId: string): Promise<{
    total: number;
    unread: number;
    byType: Record<string, number>;
  }> {
    try {
      const allNotifications = await storage.getNotificationsByUserId(userId);
      const unreadCount = await storage.getUnreadNotificationCount(userId);
      
      const byType: Record<string, number> = {};
      allNotifications.forEach(notification => {
        byType[notification.type] = (byType[notification.type] || 0) + 1;
      });

      return {
        total: allNotifications.length,
        unread: unreadCount,
        byType
      };
    } catch (error) {
      console.error('Error getting notification stats:', error);
      return { total: 0, unread: 0, byType: {} };
    }
  }
}

// Export singleton instance
export const notificationService = NotificationService.getInstance();