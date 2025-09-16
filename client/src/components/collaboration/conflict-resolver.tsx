import { useState } from "react";
import { useCollaboration, type ElementChange } from "@/contexts/collaboration-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  AlertTriangle, 
  Check, 
  X, 
  Clock, 
  User, 
  GitMerge,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface ConflictResolverProps {
  className?: string;
}

export function ConflictResolver({ className = "" }: ConflictResolverProps) {
  const { conflictingChanges, resolveConflict } = useCollaboration();
  const [expandedConflicts, setExpandedConflicts] = useState<Set<string>>(new Set());
  
  if (conflictingChanges.length === 0) {
    return null;
  }
  
  const toggleConflictExpansion = (changeId: string) => {
    setExpandedConflicts(prev => {
      const updated = new Set(prev);
      if (updated.has(changeId)) {
        updated.delete(changeId);
      } else {
        updated.add(changeId);
      }
      return updated;
    });
  };
  
  const handleResolveAll = (resolution: 'accept' | 'reject') => {
    conflictingChanges.forEach(change => {
      resolveConflict(change.timestamp.toString(), resolution);
    });
  };
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`fixed bottom-4 right-4 z-50 ${className}`}
      data-testid="conflict-resolver"
    >
      <Card className="w-96 max-h-96 shadow-xl border-2 border-orange-200">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-orange-700">
            <AlertTriangle className="h-5 w-5" />
            Merge Conflicts
            <Badge variant="destructive" className="ml-auto">
              {conflictingChanges.length}
            </Badge>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Multiple users made changes to the same elements
          </p>
        </CardHeader>
        
        <CardContent className="space-y-4">
          {/* Bulk actions */}
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleResolveAll('accept')}
              className="flex-1"
              data-testid="accept-all-conflicts"
            >
              <Check className="h-4 w-4 mr-2" />
              Accept All
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleResolveAll('reject')}
              className="flex-1"
              data-testid="reject-all-conflicts"
            >
              <X className="h-4 w-4 mr-2" />
              Reject All
            </Button>
          </div>
          
          <Separator />
          
          {/* Conflict list */}
          <ScrollArea className="max-h-48">
            <div className="space-y-2">
              <AnimatePresence>
                {conflictingChanges.map((conflict) => (
                  <ConflictItem
                    key={conflict.timestamp}
                    conflict={conflict}
                    isExpanded={expandedConflicts.has(conflict.timestamp.toString())}
                    onToggleExpansion={() => toggleConflictExpansion(conflict.timestamp.toString())}
                    onResolve={(resolution) => resolveConflict(conflict.timestamp.toString(), resolution)}
                  />
                ))}
              </AnimatePresence>
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </motion.div>
  );
}

interface ConflictItemProps {
  conflict: ElementChange;
  isExpanded: boolean;
  onToggleExpansion: () => void;
  onResolve: (resolution: 'accept' | 'reject') => void;
}

function ConflictItem({ 
  conflict, 
  isExpanded, 
  onToggleExpansion, 
  onResolve 
}: ConflictItemProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="border rounded-lg p-3 bg-orange-50/50"
      data-testid={`conflict-item-${conflict.timestamp}`}
    >
      {/* Conflict header */}
      <div className="flex items-center gap-3">
        <Avatar className="h-8 w-8">
          <AvatarFallback 
            style={{
              backgroundColor: getUserColor(conflict.userId),
              color: 'white'
            }}
          >
            {conflict.username.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">{conflict.username}</span>
            <Badge variant="outline" size="sm">
              <Clock className="h-3 w-3 mr-1" />
              {getRelativeTime(conflict.timestamp)}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground truncate">
            Modified element: {getChangeDescription(conflict.updates)}
          </p>
        </div>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleExpansion}
          data-testid={`toggle-conflict-${conflict.timestamp}`}
        >
          {isExpanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </Button>
      </div>
      
      {/* Expanded conflict details */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 pt-3 border-t"
          >
            <div className="space-y-3">
              {/* Change details */}
              <div className="bg-white rounded p-2 text-sm">
                <div className="flex items-center gap-2 mb-2">
                  <GitMerge className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">Changes:</span>
                </div>
                <div className="space-y-1 text-xs">
                  {Object.entries(conflict.updates).map(([key, value]) => (
                    <div key={key} className="flex justify-between">
                      <span className="text-muted-foreground">{key}:</span>
                      <span className="font-mono bg-gray-100 px-1 rounded">
                        {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Resolution actions */}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => onResolve('accept')}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  data-testid={`accept-conflict-${conflict.timestamp}`}
                >
                  <Check className="h-4 w-4 mr-2" />
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => onResolve('reject')}
                  className="flex-1"
                  data-testid={`reject-conflict-${conflict.timestamp}`}
                >
                  <X className="h-4 w-4 mr-2" />
                  Reject
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function ConflictNotification({ 
  conflictCount, 
  onResolveAll 
}: { 
  conflictCount: number;
  onResolveAll: () => void; 
}) {
  if (conflictCount === 0) return null;
  
  return (
    <motion.div
      initial={{ opacity: 0, x: 300 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 300 }}
      className="fixed top-4 right-4 z-50"
      data-testid="conflict-notification"
    >
      <Card className="border-orange-200 bg-orange-50">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-orange-600" />
            <div className="flex-1">
              <p className="font-medium text-sm text-orange-800">
                {conflictCount} merge conflict{conflictCount > 1 ? 's' : ''}
              </p>
              <p className="text-xs text-orange-600">
                Multiple users edited the same elements
              </p>
            </div>
            <Button 
              size="sm" 
              variant="outline"
              onClick={onResolveAll}
              className="border-orange-300 text-orange-700 hover:bg-orange-100"
            >
              Resolve
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// Helper functions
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

function getChangeDescription(updates: any): string {
  const keys = Object.keys(updates);
  if (keys.includes('position')) return 'position';
  if (keys.includes('content')) return 'content';
  if (keys.includes('animation')) return 'animation';
  if (keys.length === 1) return keys[0];
  return `${keys.length} properties`;
}