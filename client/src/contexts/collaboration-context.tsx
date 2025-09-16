import { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "./auth-context";
import { useToast } from "@/hooks/use-toast";

// Collaboration types
export interface CollaborationUser {
  userId: string;
  username: string;
  cursor?: { x: number; y: number };
  lastActivity: string;
  isOnline: boolean;
}

export interface CollaborationEvent {
  type: string;
  data: any;
  userId: string;
  username: string;
  timestamp: number;
}

export interface CursorPosition {
  x: number;
  y: number;
  userId: string;
  username: string;
}

export interface ElementChange {
  elementId: string;
  updates: any;
  userId: string;
  username: string;
  timestamp: number;
}

export interface SlideChange {
  slideId: string;
  updates: any;
  userId: string;
  username: string;
  timestamp: number;
}

interface CollaborationContextType {
  // Connection state
  isConnected: boolean;
  currentProjectId: string | null;
  collaborators: CollaborationUser[];
  
  // Connection management
  joinProject: (projectId: string) => Promise<void>;
  leaveProject: () => void;
  
  // Real-time events
  sendCursorPosition: (x: number, y: number) => void;
  sendSlideUpdate: (slideId: string, updates: any) => void;
  sendElementUpdate: (elementId: string, updates: any) => void;
  sendElementAdd: (slideId: string, element: any) => void;
  sendElementDelete: (elementId: string) => void;
  sendSelectionChange: (elementId: string | null) => void;
  
  // Event subscriptions
  onCursorMove: (callback: (cursor: CursorPosition) => void) => () => void;
  onSlideUpdate: (callback: (change: SlideChange) => void) => () => void;
  onElementUpdate: (callback: (change: ElementChange) => void) => () => void;
  onElementAdd: (callback: (data: any) => void) => () => void;
  onElementDelete: (callback: (data: any) => void) => () => void;
  onSelectionChange: (callback: (data: any) => void) => () => void;
  onUserJoined: (callback: (user: CollaborationUser) => void) => () => void;
  onUserLeft: (callback: (user: CollaborationUser) => void) => () => void;
  
  // Conflict resolution
  conflictingChanges: ElementChange[];
  resolveConflict: (changeId: string, resolution: 'accept' | 'reject') => void;
}

const CollaborationContext = createContext<CollaborationContextType | undefined>(undefined);

export function useCollaboration() {
  const context = useContext(CollaborationContext);
  if (!context) {
    throw new Error("useCollaboration must be used within a CollaborationProvider");
  }
  return context;
}

export function CollaborationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  // State
  const [isConnected, setIsConnected] = useState(false);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [collaborators, setCollaborators] = useState<CollaborationUser[]>([]);
  const [conflictingChanges, setConflictingChanges] = useState<ElementChange[]>([]);
  
  // WebSocket connection
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttempts = useRef(0);
  
  // Event listeners
  const eventListeners = useRef<Map<string, Set<Function>>>(new Map());
  
  // Helper function to emit events to listeners
  const emit = useCallback((eventType: string, data: any) => {
    const listeners = eventListeners.current.get(eventType);
    if (listeners) {
      listeners.forEach(callback => callback(data));
    }
  }, []);
  
  // Helper function to add event listener
  const addEventListener = useCallback((eventType: string, callback: Function) => {
    if (!eventListeners.current.has(eventType)) {
      eventListeners.current.set(eventType, new Set());
    }
    eventListeners.current.get(eventType)!.add(callback);
    
    // Return unsubscribe function
    return () => {
      const listeners = eventListeners.current.get(eventType);
      if (listeners) {
        listeners.delete(callback);
      }
    };
  }, []);
  
  // WebSocket connection management
  const connectWebSocket = useCallback(async (projectId: string) => {
    if (!user || wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }
    
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/collaboration?projectId=${projectId}&sessionId=${user.id}`;
      
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      
      ws.onopen = () => {
        setIsConnected(true);
        reconnectAttempts.current = 0;
        console.log(`Connected to collaboration room for project ${projectId}`);
        
        toast({
          title: "Collaboration Connected",
          description: "Real-time collaboration is now active",
        });
      };
      
      ws.onmessage = (event) => {
        try {
          const message: CollaborationEvent = JSON.parse(event.data);
          handleCollaborationMessage(message);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };
      
      ws.onclose = (event) => {
        setIsConnected(false);
        console.log('WebSocket connection closed:', event.code, event.reason);
        
        if (currentProjectId && reconnectAttempts.current < 5) {
          // Attempt to reconnect
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
          reconnectTimeoutRef.current = setTimeout(() => {
            reconnectAttempts.current++;
            connectWebSocket(projectId);
          }, delay);
        }
      };
      
      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        toast({
          title: "Connection Error",
          description: "Lost connection to collaboration server",
          variant: "destructive",
        });
      };
      
    } catch (error) {
      console.error('Error connecting to WebSocket:', error);
      toast({
        title: "Connection Failed",
        description: "Could not connect to collaboration server",
        variant: "destructive",
      });
    }
  }, [user, currentProjectId, toast]);
  
  // Handle incoming collaboration messages
  const handleCollaborationMessage = useCallback((message: CollaborationEvent) => {
    switch (message.type) {
      case 'room-state':
        setCollaborators(message.data.users.map((u: any) => ({
          ...u,
          isOnline: true
        })));
        break;
        
      case 'user-joined':
        setCollaborators(prev => [
          ...prev.filter(u => u.userId !== message.data.userId),
          {
            userId: message.data.userId,
            username: message.data.username,
            lastActivity: message.data.timestamp,
            isOnline: true
          }
        ]);
        emit('userJoined', message.data);
        
        toast({
          title: "User Joined",
          description: `${message.data.username} joined the collaboration`,
        });
        break;
        
      case 'user-left':
        setCollaborators(prev => prev.filter(u => u.userId !== message.data.userId));
        emit('userLeft', message.data);
        
        toast({
          title: "User Left",
          description: `${message.data.username} left the collaboration`,
        });
        break;
        
      case 'cursor-move':
        setCollaborators(prev => prev.map(u => 
          u.userId === message.data.userId 
            ? { ...u, cursor: message.data.cursor, lastActivity: new Date().toISOString() }
            : u
        ));
        emit('cursorMove', {
          x: message.data.cursor.x,
          y: message.data.cursor.y,
          userId: message.data.userId,
          username: message.data.username
        });
        break;
        
      case 'slide-update':
        emit('slideUpdate', {
          slideId: message.data.slideId,
          updates: message.data.updates,
          userId: message.data.userId,
          username: message.data.username,
          timestamp: message.timestamp
        });
        break;
        
      case 'element-update':
        const elementChange: ElementChange = {
          elementId: message.data.elementId,
          updates: message.data.updates,
          userId: message.data.userId,
          username: message.data.username,
          timestamp: message.timestamp
        };
        
        // Check for potential conflicts
        if (message.data.conflicted) {
          setConflictingChanges(prev => [...prev, elementChange]);
        }
        
        emit('elementUpdate', elementChange);
        break;
        
      case 'element-add':
        emit('elementAdd', message.data);
        break;
        
      case 'element-delete':
        emit('elementDelete', message.data);
        break;
        
      case 'selection-change':
        emit('selectionChange', message.data);
        break;
        
      default:
        console.warn('Unknown collaboration message type:', message.type);
    }
  }, [emit, toast]);
  
  // Send WebSocket message
  const sendMessage = useCallback((type: string, data: any) => {
    if (wsRef.current?.readyState === WebSocket.OPEN && user) {
      const message = {
        type,
        data,
        userId: user.id,
        timestamp: Date.now()
      };
      wsRef.current.send(JSON.stringify(message));
    }
  }, [user]);
  
  // Collaboration actions
  const joinProject = useCallback(async (projectId: string) => {
    if (!user) {
      throw new Error("User must be authenticated to join collaboration");
    }
    
    setCurrentProjectId(projectId);
    await connectWebSocket(projectId);
  }, [user, connectWebSocket]);
  
  const leaveProject = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close(1000, 'User left project');
      wsRef.current = null;
    }
    
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    setCurrentProjectId(null);
    setCollaborators([]);
    setIsConnected(false);
    reconnectAttempts.current = 0;
  }, []);
  
  // Real-time event senders
  const sendCursorPosition = useCallback((x: number, y: number) => {
    sendMessage('cursor-move', { cursor: { x, y } });
  }, [sendMessage]);
  
  const sendSlideUpdate = useCallback((slideId: string, updates: any) => {
    sendMessage('slide-update', { slideId, updates });
  }, [sendMessage]);
  
  const sendElementUpdate = useCallback((elementId: string, updates: any) => {
    sendMessage('element-update', { elementId, updates });
  }, [sendMessage]);
  
  const sendElementAdd = useCallback((slideId: string, element: any) => {
    sendMessage('element-add', { slideId, element });
  }, [sendMessage]);
  
  const sendElementDelete = useCallback((elementId: string) => {
    sendMessage('element-delete', { elementId });
  }, [sendMessage]);
  
  const sendSelectionChange = useCallback((elementId: string | null) => {
    sendMessage('selection-change', { elementId });
  }, [sendMessage]);
  
  // Event subscription functions
  const onCursorMove = useCallback((callback: (cursor: CursorPosition) => void) => {
    return addEventListener('cursorMove', callback);
  }, [addEventListener]);
  
  const onSlideUpdate = useCallback((callback: (change: SlideChange) => void) => {
    return addEventListener('slideUpdate', callback);
  }, [addEventListener]);
  
  const onElementUpdate = useCallback((callback: (change: ElementChange) => void) => {
    return addEventListener('elementUpdate', callback);
  }, [addEventListener]);
  
  const onElementAdd = useCallback((callback: (data: any) => void) => {
    return addEventListener('elementAdd', callback);
  }, [addEventListener]);
  
  const onElementDelete = useCallback((callback: (data: any) => void) => {
    return addEventListener('elementDelete', callback);
  }, [addEventListener]);
  
  const onSelectionChange = useCallback((callback: (data: any) => void) => {
    return addEventListener('selectionChange', callback);
  }, [addEventListener]);
  
  const onUserJoined = useCallback((callback: (user: CollaborationUser) => void) => {
    return addEventListener('userJoined', callback);
  }, [addEventListener]);
  
  const onUserLeft = useCallback((callback: (user: CollaborationUser) => void) => {
    return addEventListener('userLeft', callback);
  }, [addEventListener]);
  
  // Conflict resolution
  const resolveConflict = useCallback((changeId: string, resolution: 'accept' | 'reject') => {
    setConflictingChanges(prev => prev.filter(change => 
      change.timestamp.toString() !== changeId
    ));
    
    // Send resolution to server
    sendMessage('conflict-resolution', { changeId, resolution });
  }, [sendMessage]);
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      leaveProject();
    };
  }, [leaveProject]);
  
  const value: CollaborationContextType = {
    isConnected,
    currentProjectId,
    collaborators,
    joinProject,
    leaveProject,
    sendCursorPosition,
    sendSlideUpdate,
    sendElementUpdate,
    sendElementAdd,
    sendElementDelete,
    sendSelectionChange,
    onCursorMove,
    onSlideUpdate,
    onElementUpdate,
    onElementAdd,
    onElementDelete,
    onSelectionChange,
    onUserJoined,
    onUserLeft,
    conflictingChanges,
    resolveConflict,
  };
  
  return (
    <CollaborationContext.Provider value={value}>
      {children}
    </CollaborationContext.Provider>
  );
}