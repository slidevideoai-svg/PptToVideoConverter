import { useEffect, useState, useRef } from "react";
import { useCollaboration, type CursorPosition } from "@/contexts/collaboration-context";
import { motion, AnimatePresence } from "framer-motion";

interface CursorTrackerProps {
  containerRef: React.RefObject<HTMLElement>;
  className?: string;
}

interface RemoteCursor extends CursorPosition {
  id: string;
  color: string;
  isVisible: boolean;
  lastUpdate: number;
}

export function CursorTracker({ containerRef, className = "" }: CursorTrackerProps) {
  const { onCursorMove, sendCursorPosition } = useCollaboration();
  const [remoteCursors, setRemoteCursors] = useState<Map<string, RemoteCursor>>(new Map());
  const [isMouseInContainer, setIsMouseInContainer] = useState(false);
  const lastSentPosition = useRef<{ x: number; y: number } | null>(null);
  const throttleTimeout = useRef<NodeJS.Timeout | null>(null);
  
  // Track local mouse movement and send to other users
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    
    const handleMouseMove = (event: MouseEvent) => {
      if (!isMouseInContainer) return;
      
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      
      // Throttle cursor position updates
      if (throttleTimeout.current) {
        clearTimeout(throttleTimeout.current);
      }
      
      throttleTimeout.current = setTimeout(() => {
        const lastPos = lastSentPosition.current;
        if (!lastPos || Math.abs(lastPos.x - x) > 5 || Math.abs(lastPos.y - y) > 5) {
          sendCursorPosition(x, y);
          lastSentPosition.current = { x, y };
        }
      }, 16); // ~60fps
    };
    
    const handleMouseEnter = () => {
      setIsMouseInContainer(true);
    };
    
    const handleMouseLeave = () => {
      setIsMouseInContainer(false);
      // Send a "hide cursor" message when leaving
      sendCursorPosition(-1, -1);
    };
    
    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseenter', handleMouseEnter);
    container.addEventListener('mouseleave', handleMouseLeave);
    
    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseenter', handleMouseEnter);
      container.removeEventListener('mouseleave', handleMouseLeave);
      
      if (throttleTimeout.current) {
        clearTimeout(throttleTimeout.current);
      }
    };
  }, [containerRef, isMouseInContainer, sendCursorPosition]);
  
  // Listen for remote cursor updates
  useEffect(() => {
    const unsubscribe = onCursorMove((cursor: CursorPosition) => {
      const cursorId = cursor.userId;
      const isVisible = cursor.x >= 0 && cursor.y >= 0;
      
      setRemoteCursors(prev => {
        const newCursors = new Map(prev);
        const existingCursor = newCursors.get(cursorId);
        
        newCursors.set(cursorId, {
          id: cursorId,
          x: cursor.x,
          y: cursor.y,
          userId: cursor.userId,
          username: cursor.username,
          color: existingCursor?.color || getUserColor(cursor.userId),
          isVisible,
          lastUpdate: Date.now()
        });
        
        return newCursors;
      });
    });
    
    return unsubscribe;
  }, [onCursorMove]);
  
  // Clean up stale cursors
  useEffect(() => {
    const cleanupInterval = setInterval(() => {
      const now = Date.now();
      const maxAge = 5000; // 5 seconds
      
      setRemoteCursors(prev => {
        const newCursors = new Map(prev);
        for (const [id, cursor] of newCursors) {
          if (now - cursor.lastUpdate > maxAge) {
            newCursors.delete(id);
          }
        }
        return newCursors;
      });
    }, 1000);
    
    return () => clearInterval(cleanupInterval);
  }, []);
  
  return (
    <div className={`absolute inset-0 pointer-events-none z-50 ${className}`} data-testid="cursor-tracker">
      <AnimatePresence>
        {Array.from(remoteCursors.values()).map((cursor) => (
          cursor.isVisible && (
            <RemoteCursorComponent
              key={cursor.id}
              cursor={cursor}
            />
          )
        ))}
      </AnimatePresence>
    </div>
  );
}

interface RemoteCursorComponentProps {
  cursor: RemoteCursor;
}

function RemoteCursorComponent({ cursor }: RemoteCursorComponentProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ 
        opacity: 1, 
        scale: 1,
        x: cursor.x,
        y: cursor.y
      }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{ 
        type: "spring", 
        stiffness: 500, 
        damping: 30,
        opacity: { duration: 0.2 }
      }}
      className="absolute transform -translate-x-1 -translate-y-1"
      style={{ left: 0, top: 0 }}
      data-testid={`remote-cursor-${cursor.userId}`}
    >
      {/* Cursor pointer */}
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        className="drop-shadow-lg"
      >
        <path
          d="M5.64 5.64L17.28 12L11.2 13.6L9.6 19.68L5.64 5.64Z"
          fill={cursor.color}
          stroke="white"
          strokeWidth="1"
        />
      </svg>
      
      {/* Username label */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute top-6 left-2 whitespace-nowrap"
      >
        <div
          className="px-2 py-1 rounded text-white text-xs font-medium shadow-lg"
          style={{ backgroundColor: cursor.color }}
        >
          {cursor.username}
        </div>
      </motion.div>
    </motion.div>
  );
}

// Helper function to generate consistent colors for users (same as UserPresence)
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