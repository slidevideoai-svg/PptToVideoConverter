import { useCollaboration } from "@/contexts/collaboration-context";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Users, Circle } from "lucide-react";

interface UserPresenceProps {
  className?: string;
  showUserCount?: boolean;
  maxVisibleUsers?: number;
}

export function UserPresence({ 
  className = "", 
  showUserCount = true, 
  maxVisibleUsers = 5 
}: UserPresenceProps) {
  const { collaborators, isConnected } = useCollaboration();
  
  const activeCollaborators = collaborators.filter(user => user.isOnline);
  const visibleUsers = activeCollaborators.slice(0, maxVisibleUsers);
  const extraUsersCount = Math.max(0, activeCollaborators.length - maxVisibleUsers);
  
  if (!isConnected || activeCollaborators.length === 0) {
    return (
      <div className={`flex items-center gap-2 ${className}`} data-testid="user-presence-offline">
        <Circle className="h-3 w-3 text-gray-400" />
        <span className="text-sm text-muted-foreground">No active collaborators</span>
      </div>
    );
  }
  
  return (
    <TooltipProvider>
      <div className={`flex items-center gap-2 ${className}`} data-testid="user-presence-online">
        <div className="flex items-center gap-1">
          <Circle className="h-3 w-3 text-green-500 animate-pulse" />
          <span className="text-sm font-medium text-green-600">Live</span>
        </div>
        
        <div className="flex items-center -space-x-2">
          {visibleUsers.map((user, index) => (
            <Tooltip key={user.userId}>
              <TooltipTrigger>
                <Avatar 
                  className="h-8 w-8 border-2 border-white shadow-sm hover:scale-110 transition-transform"
                  data-testid={`avatar-${user.userId}`}
                >
                  <AvatarFallback 
                    className="text-xs font-semibold"
                    style={{
                      backgroundColor: getUserColor(user.userId),
                      color: 'white'
                    }}
                  >
                    {user.username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </TooltipTrigger>
              <TooltipContent>
                <div className="text-center">
                  <p className="font-medium">{user.username}</p>
                  <p className="text-xs text-muted-foreground">
                    {user.cursor ? 'Editing' : 'Viewing'}
                  </p>
                  {user.lastActivity && (
                    <p className="text-xs text-muted-foreground">
                      Active {getRelativeTime(user.lastActivity)}
                    </p>
                  )}
                </div>
              </TooltipContent>
            </Tooltip>
          ))}
          
          {extraUsersCount > 0 && (
            <Tooltip>
              <TooltipTrigger>
                <div 
                  className="h-8 w-8 rounded-full bg-gray-100 border-2 border-white flex items-center justify-center shadow-sm"
                  data-testid="extra-users-count"
                >
                  <span className="text-xs font-medium text-gray-600">
                    +{extraUsersCount}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <div>
                  <p className="font-medium">Additional collaborators:</p>
                  {activeCollaborators.slice(maxVisibleUsers).map(user => (
                    <p key={user.userId} className="text-sm">
                      {user.username}
                    </p>
                  ))}
                </div>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
        
        {showUserCount && (
          <Badge variant="secondary" className="text-xs" data-testid="user-count-badge">
            <Users className="h-3 w-3 mr-1" />
            {activeCollaborators.length}
          </Badge>
        )}
      </div>
    </TooltipProvider>
  );
}

export function UserPresencePanel() {
  const { collaborators, isConnected } = useCollaboration();
  
  const activeCollaborators = collaborators.filter(user => user.isOnline);
  
  return (
    <Card className="w-64" data-testid="user-presence-panel">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <Users className="h-4 w-4" />
          <h3 className="font-medium">Collaborators</h3>
          <Badge variant="outline" className="ml-auto">
            {activeCollaborators.length}
          </Badge>
        </div>
        
        {!isConnected ? (
          <div className="text-center py-4">
            <Circle className="h-6 w-6 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              Not connected to collaboration
            </p>
          </div>
        ) : activeCollaborators.length === 0 ? (
          <div className="text-center py-4">
            <Users className="h-6 w-6 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              No other collaborators online
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeCollaborators.map(user => (
              <div 
                key={user.userId} 
                className="flex items-center gap-3"
                data-testid={`user-item-${user.userId}`}
              >
                <Avatar className="h-10 w-10">
                  <AvatarFallback 
                    style={{
                      backgroundColor: getUserColor(user.userId),
                      color: 'white'
                    }}
                  >
                    {user.username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">
                    {user.username}
                  </p>
                  <div className="flex items-center gap-1">
                    <Circle 
                      className={`h-2 w-2 ${
                        user.cursor ? 'text-green-500' : 'text-blue-500'
                      }`}
                    />
                    <p className="text-xs text-muted-foreground">
                      {user.cursor ? 'Editing' : 'Viewing'}
                    </p>
                  </div>
                </div>
                
                {user.lastActivity && (
                  <p className="text-xs text-muted-foreground">
                    {getRelativeTime(user.lastActivity)}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Helper function to generate consistent colors for users
function getUserColor(userId: string): string {
  const colors = [
    '#3b82f6', // blue
    '#ef4444', // red
    '#10b981', // green
    '#f59e0b', // yellow
    '#8b5cf6', // purple
    '#06b6d4', // cyan
    '#84cc16', // lime
    '#f97316', // orange
    '#ec4899', // pink
    '#6366f1', // indigo
  ];
  
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  return colors[Math.abs(hash) % colors.length];
}

// Helper function to get relative time
function getRelativeTime(timestamp: string): string {
  const now = new Date();
  const time = new Date(timestamp);
  const diffInSeconds = Math.floor((now.getTime() - time.getTime()) / 1000);
  
  if (diffInSeconds < 60) {
    return 'just now';
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes}m ago`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours}h ago`;
  } else {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days}d ago`;
  }
}