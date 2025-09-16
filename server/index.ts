import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import { WebSocketServer, WebSocket } from "ws";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { storage } from "./storage";
import url from "url";
import { randomUUID } from "crypto";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Configure session middleware
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: false, // Set to true in production with HTTPS
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

// WebSocket collaboration types
interface CollaborationUser {
  id: string;
  username: string;
  projectId: string;
  ws: WebSocket;
  cursor?: { x: number; y: number };
  lastActivity: Date;
}

interface CollaborationRoom {
  projectId: string;
  users: Map<string, CollaborationUser>;
}

// Global collaboration state
const collaborationRooms = new Map<string, CollaborationRoom>();
const userSessions = new Map<string, CollaborationUser>();

// WebSocket event types
interface WSMessage {
  type: string;
  data: any;
  userId: string;
  timestamp: number;
}

(async () => {
  const server = await registerRoutes(app);
  
  // Set up WebSocket server
  const wss = new WebSocketServer({ 
    server,
    path: '/ws/collaboration'
  });
  
  log('WebSocket server initialized for real-time collaboration');
  
  // WebSocket connection handler
  wss.on('connection', async (ws: WebSocket, req) => {
    try {
      log(`WebSocket connection attempt from ${req.socket.remoteAddress}`);
      
      // Parse query parameters for authentication and project info
      const query = url.parse(req.url || '', true).query;
      const projectId = query.projectId as string;
      const sessionId = query.sessionId as string;
      
      log(`WebSocket query params - projectId: ${projectId}, sessionId: ${sessionId}`);
      
      if (!projectId || !sessionId) {
        log('WebSocket rejected: Missing projectId or sessionId');
        ws.close(1000, 'Missing projectId or sessionId');
        return;
      }
      
      // TODO: Validate session with authentication system
      // For now, we'll use a simple session validation
      const userId = sessionId; // This should be derived from actual session
      const user = await storage.getUser(userId);
      
      if (!user) {
        ws.close(1000, 'Invalid session');
        return;
      }
      
      // Check if user has access to this project (special case for notifications)
      if (projectId !== 'notifications') {
        const project = await storage.getProject(projectId);
        if (!project) {
          ws.close(1000, 'Project not found');
          return;
        }
      }
      
      // Create or get collaboration room
      if (!collaborationRooms.has(projectId)) {
        collaborationRooms.set(projectId, {
          projectId,
          users: new Map()
        });
      }
      
      const room = collaborationRooms.get(projectId)!;
      const collaborationUser: CollaborationUser = {
        id: user.id,
        username: user.username,
        projectId,
        ws,
        lastActivity: new Date()
      };
      
      // Add user to room and global session map
      room.users.set(user.id, collaborationUser);
      userSessions.set(ws.toString(), collaborationUser);
      
      log(`User ${user.username} joined collaboration room for project ${projectId}`);
      
      // Notify other users in the room
      broadcastToRoom(projectId, {
        type: 'user-joined',
        data: {
          userId: user.id,
          username: user.username,
          timestamp: new Date().toISOString()
        },
        userId: user.id,
        timestamp: Date.now()
      }, user.id);
      
      // Send current room state to the new user
      const roomUsers = Array.from(room.users.values()).map(u => ({
        userId: u.id,
        username: u.username,
        cursor: u.cursor,
        lastActivity: u.lastActivity
      }));
      
      sendToUser(ws, {
        type: 'room-state',
        data: {
          users: roomUsers,
          projectId
        },
        userId: user.id,
        timestamp: Date.now()
      });
      
      // Handle incoming messages
      ws.on('message', async (data) => {
        try {
          const message: WSMessage = JSON.parse(data.toString());
          await handleCollaborationMessage(message, collaborationUser);
        } catch (error) {
          log(`Error processing WebSocket message: ${error}`);
        }
      });
      
      // Handle disconnection
      ws.on('close', () => {
        handleUserDisconnect(collaborationUser);
      });
      
      // Handle errors
      ws.on('error', (error) => {
        log(`WebSocket error for user ${user.username}: ${error}`);
        handleUserDisconnect(collaborationUser);
      });
      
    } catch (error) {
      log(`WebSocket connection error: ${error}`);
      ws.close(1000, 'Connection error');
    }
  });
  
  // Collaboration message handler
  async function handleCollaborationMessage(message: WSMessage, sender: CollaborationUser) {
    sender.lastActivity = new Date();
    
    switch (message.type) {
      case 'cursor-move':
        sender.cursor = message.data.cursor;
        broadcastToRoom(sender.projectId, {
          ...message,
          data: {
            ...message.data,
            userId: sender.id,
            username: sender.username
          }
        }, sender.id);
        break;
        
      case 'slide-update':
        try {
          // Update slide in database
          await storage.updateSlide(message.data.slideId, message.data.updates);
          
          // Broadcast to other users
          broadcastToRoom(sender.projectId, {
            ...message,
            data: {
              ...message.data,
              userId: sender.id,
              username: sender.username
            }
          }, sender.id);
        } catch (error) {
          log(`Error updating slide: ${error}`);
        }
        break;
        
      case 'element-update':
        try {
          // Update element in database
          await storage.updateSlideElement(message.data.elementId, message.data.updates);
          
          // Broadcast to other users
          broadcastToRoom(sender.projectId, {
            ...message,
            data: {
              ...message.data,
              userId: sender.id,
              username: sender.username
            }
          }, sender.id);
        } catch (error) {
          log(`Error updating element: ${error}`);
        }
        break;
        
      case 'element-add':
        try {
          // Add element to database
          const newElement = await storage.createSlideElement({
            ...message.data.element,
            slideId: message.data.slideId
          });
          
          // Broadcast to other users
          broadcastToRoom(sender.projectId, {
            ...message,
            data: {
              ...message.data,
              element: newElement,
              userId: sender.id,
              username: sender.username
            }
          }, sender.id);
        } catch (error) {
          log(`Error adding element: ${error}`);
        }
        break;
        
      case 'element-delete':
        try {
          // Delete element from database
          await storage.deleteSlideElement(message.data.elementId);
          
          // Broadcast to other users
          broadcastToRoom(sender.projectId, {
            ...message,
            data: {
              ...message.data,
              userId: sender.id,
              username: sender.username
            }
          }, sender.id);
        } catch (error) {
          log(`Error deleting element: ${error}`);
        }
        break;
        
      case 'selection-change':
        // Broadcast selection changes (no database update needed)
        broadcastToRoom(sender.projectId, {
          ...message,
          data: {
            ...message.data,
            userId: sender.id,
            username: sender.username
          }
        }, sender.id);
        break;
        
      default:
        log(`Unknown collaboration message type: ${message.type}`);
    }
  }
  
  // Broadcast message to all users in a room except sender
  function broadcastToRoom(projectId: string, message: WSMessage, excludeUserId?: string) {
    const room = collaborationRooms.get(projectId);
    if (!room) return;
    
    // Convert Map to Array for iteration
    Array.from(room.users.entries()).forEach(([userId, user]) => {
      if (excludeUserId && userId === excludeUserId) return;
      if (user.ws.readyState === WebSocket.OPEN) {
        sendToUser(user.ws, message);
      }
    });
  }
  
  // Send message to specific user
  function sendToUser(ws: WebSocket, message: WSMessage) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }
  
  // Handle user disconnect
  function handleUserDisconnect(user: CollaborationUser) {
    log(`User ${user.username} disconnected from project ${user.projectId}`);
    
    // Remove from room
    const room = collaborationRooms.get(user.projectId);
    if (room) {
      room.users.delete(user.id);
      
      // If room is empty, remove it
      if (room.users.size === 0) {
        collaborationRooms.delete(user.projectId);
      } else {
        // Notify other users
        broadcastToRoom(user.projectId, {
          type: 'user-left',
          data: {
            userId: user.id,
            username: user.username,
            timestamp: new Date().toISOString()
          },
          userId: user.id,
          timestamp: Date.now()
        });
      }
    }
    
    // Remove from global session map
    userSessions.delete(user.ws.toString());
  }
  
  // Cleanup inactive connections periodically
  setInterval(() => {
    const now = new Date();
    const inactiveTimeout = 5 * 60 * 1000; // 5 minutes
    
    // Convert Map to Array for iteration
    Array.from(userSessions.entries()).forEach(([wsKey, user]) => {
      if (now.getTime() - user.lastActivity.getTime() > inactiveTimeout) {
        log(`Cleaning up inactive connection for user ${user.username}`);
        user.ws.close(1000, 'Inactive connection');
        handleUserDisconnect(user);
      }
    });
  }, 60000); // Check every minute

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`Server running on port ${port} with WebSocket collaboration support`);
  });
})();
