import { useEffect, useState } from "react";
import { useCollaboration, type SlideChange, type ElementChange } from "@/contexts/collaboration-context";
import { motion, AnimatePresence } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Edit3, Users, Eye, Clock } from "lucide-react";

interface ChangeIndicatorProps {
  elementId?: string;
  slideId?: string;
  className?: string;
}

interface RecentChange {
  id: string;
  type: 'slide' | 'element';
  userId: string;
  username: string;
  timestamp: number;
  description: string;
  targetId: string;
}

export function ChangeIndicator({ elementId, slideId, className = "" }: ChangeIndicatorProps) {
  const { 
    onSlideUpdate, 
    onElementUpdate, 
    onElementAdd, 
    onElementDelete 
  } = useCollaboration();
  
  const [recentChanges, setRecentChanges] = useState<RecentChange[]>([]);
  const [activeUsers, setActiveUsers] = useState<Set<string>>(new Set());
  
  // Listen for slide updates
  useEffect(() => {
    if (!slideId) return;
    
    const unsubscribe = onSlideUpdate((change: SlideChange) => {
      if (change.slideId === slideId) {
        const newChange: RecentChange = {
          id: `slide-${change.timestamp}`,
          type: 'slide',
          userId: change.userId,
          username: change.username,
          timestamp: change.timestamp,
          description: getSlideChangeDescription(change.updates),
          targetId: change.slideId
        };
        
        addRecentChange(newChange);
        addActiveUser(change.userId);
      }
    });
    
    return unsubscribe;
  }, [slideId, onSlideUpdate]);
  
  // Listen for element updates
  useEffect(() => {
    if (!elementId) return;
    
    const unsubscribeUpdate = onElementUpdate((change: ElementChange) => {
      if (change.elementId === elementId) {
        const newChange: RecentChange = {
          id: `element-${change.timestamp}`,
          type: 'element',
          userId: change.userId,
          username: change.username,
          timestamp: change.timestamp,
          description: getElementChangeDescription(change.updates),
          targetId: change.elementId
        };
        
        addRecentChange(newChange);
        addActiveUser(change.userId);
      }
    });
    
    const unsubscribeAdd = onElementAdd((data: any) => {
      const newChange: RecentChange = {
        id: `add-${Date.now()}`,
        type: 'element',
        userId: data.userId,
        username: data.username,
        timestamp: Date.now(),
        description: `Added ${data.element.type}`,
        targetId: data.element.id
      };
      
      addRecentChange(newChange);
      addActiveUser(data.userId);
    });
    
    const unsubscribeDelete = onElementDelete((data: any) => {
      if (data.elementId === elementId) {
        const newChange: RecentChange = {
          id: `delete-${Date.now()}`,
          type: 'element',
          userId: data.userId,
          username: data.username,
          timestamp: Date.now(),
          description: 'Deleted element',
          targetId: data.elementId
        };
        
        addRecentChange(newChange);
        addActiveUser(data.userId);
      }
    });
    
    return () => {
      unsubscribeUpdate();
      unsubscribeAdd();
      unsubscribeDelete();
    };
  }, [elementId, onElementUpdate, onElementAdd, onElementDelete]);
  
  const addRecentChange = (change: RecentChange) => {
    setRecentChanges(prev => {
      const updated = [change, ...prev.slice(0, 4)]; // Keep last 5 changes
      return updated;
    });
    
    // Remove change after a delay
    setTimeout(() => {
      setRecentChanges(prev => prev.filter(c => c.id !== change.id));
    }, 5000);
  };
  
  const addActiveUser = (userId: string) => {
    setActiveUsers(prev => new Set(prev).add(userId));
    
    // Remove user from active list after a delay
    setTimeout(() => {
      setActiveUsers(prev => {
        const updated = new Set(prev);
        updated.delete(userId);
        return updated;
      });
    }, 3000);
  };
  
  const latestChange = recentChanges[0];
  
  return (
    <div className={`relative ${className}`} data-testid="change-indicator">
      {/* Active editing indicator */}
      <AnimatePresence>
        {activeUsers.size > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute -top-2 -right-2 z-10"
          >
            <Badge 
              variant="secondary" 
              className="bg-blue-500 text-white text-xs animate-pulse"
              data-testid="active-editing-badge"
            >
              <Edit3 className="h-3 w-3 mr-1" />
              {activeUsers.size}
            </Badge>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Recent change notification */}
      <AnimatePresence>
        {latestChange && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute -top-12 right-0 z-20"
          >
            <Card className="shadow-lg border-l-4 border-l-blue-500">
              <CardContent className="p-3">
                <div className="flex items-center gap-2">
                  <Avatar className="h-6 w-6">
                    <AvatarFallback 
                      className="text-xs"
                      style={{
                        backgroundColor: getUserColor(latestChange.userId),
                        color: 'white'
                      }}
                    >
                      {latestChange.username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">
                      {latestChange.username}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {latestChange.description}
                    </p>
                  </div>
                  
                  <Clock className="h-3 w-3 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ChangeActivity({ className = "" }: { className?: string }) {
  const { 
    onSlideUpdate, 
    onElementUpdate, 
    onElementAdd, 
    onElementDelete,
    collaborators
  } = useCollaboration();
  
  const [activities, setActivities] = useState<RecentChange[]>([]);
  
  // Listen for all collaboration events
  useEffect(() => {
    const unsubscribeSlide = onSlideUpdate((change: SlideChange) => {
      const activity: RecentChange = {
        id: `slide-${change.timestamp}`,
        type: 'slide',
        userId: change.userId,
        username: change.username,
        timestamp: change.timestamp,
        description: `Updated slide: ${getSlideChangeDescription(change.updates)}`,
        targetId: change.slideId
      };
      
      addActivity(activity);
    });
    
    const unsubscribeElementUpdate = onElementUpdate((change: ElementChange) => {
      const activity: RecentChange = {
        id: `element-${change.timestamp}`,
        type: 'element',
        userId: change.userId,
        username: change.username,
        timestamp: change.timestamp,
        description: `Modified element: ${getElementChangeDescription(change.updates)}`,
        targetId: change.elementId
      };
      
      addActivity(activity);
    });
    
    const unsubscribeElementAdd = onElementAdd((data: any) => {
      const activity: RecentChange = {
        id: `add-${Date.now()}`,
        type: 'element',
        userId: data.userId,
        username: data.username,
        timestamp: Date.now(),
        description: `Added ${data.element.type} element`,
        targetId: data.element.id
      };
      
      addActivity(activity);
    });
    
    const unsubscribeElementDelete = onElementDelete((data: any) => {
      const activity: RecentChange = {
        id: `delete-${Date.now()}`,
        type: 'element',
        userId: data.userId,
        username: data.username,
        timestamp: Date.now(),
        description: 'Deleted element',
        targetId: data.elementId
      };
      
      addActivity(activity);
    });
    
    return () => {
      unsubscribeSlide();
      unsubscribeElementUpdate();
      unsubscribeElementAdd();
      unsubscribeElementDelete();
    };
  }, [onSlideUpdate, onElementUpdate, onElementAdd, onElementDelete]);
  
  const addActivity = (activity: RecentChange) => {
    setActivities(prev => {
      const updated = [activity, ...prev.slice(0, 9)]; // Keep last 10 activities
      return updated;
    });
  };
  
  return (
    <Card className={`w-80 ${className}`} data-testid="change-activity">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <Eye className="h-4 w-4" />
          <h3 className="font-medium">Recent Activity</h3>
          <Badge variant="outline" className="ml-auto">
            {collaborators.filter(u => u.isOnline).length} online
          </Badge>
        </div>
        
        {activities.length === 0 ? (
          <div className="text-center py-6">
            <Users className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              No recent activity
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-64 overflow-y-auto">
            <AnimatePresence initial={false}>
              {activities.map((activity) => (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50"
                  data-testid={`activity-${activity.id}`}
                >
                  <Avatar className="h-8 w-8 mt-0.5">
                    <AvatarFallback 
                      className="text-xs"
                      style={{
                        backgroundColor: getUserColor(activity.userId),
                        color: 'white'
                      }}
                    >
                      {activity.username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{activity.username}</span>
                      <span className="text-xs text-muted-foreground">
                        {getRelativeTime(activity.timestamp)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {activity.description}
                    </p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Helper functions
function getSlideChangeDescription(updates: any): string {
  const keys = Object.keys(updates);
  if (keys.includes('background')) return 'background';
  if (keys.includes('title')) return 'title';
  if (keys.includes('duration')) return 'timing';
  return 'properties';
}

function getElementChangeDescription(updates: any): string {
  const keys = Object.keys(updates);
  if (keys.includes('position')) return 'position';
  if (keys.includes('content')) return 'content';
  if (keys.includes('animation')) return 'animation';
  return 'properties';
}

function getUserColor(userId: string): string {
  const colors = [
    '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
    '#06b6d4', '#84cc16', '#f97316', '#ec4899', '#6366f1',
  ];
  
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  return colors[Math.abs(hash) % colors.length];
}

function getRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diffInSeconds = Math.floor((now - timestamp) / 1000);
  
  if (diffInSeconds < 60) return 'just now';
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  return `${Math.floor(diffInSeconds / 86400)}d ago`;
}