import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage, ValidationError } from "./storage";
import { insertProjectSchema, updateProjectSchema, insertApiConfigSchema, insertUserSchema, insertTemplateSchema, updateTemplateSchema, insertSlideSchema, insertSlideElementSchema, insertExportConfigSchema, insertTimelineSchema, updateTimelineSchema, insertSceneSchema, updateSceneSchema, insertLayerSchema, updateLayerSchema, insertVisualElementSchema, updateVisualElementSchema, insertAudioTrackSchema, updateAudioTrackSchema, insertKeyframeSchema, updateKeyframeSchema, insertAnimationCurveSchema, updateAnimationCurveSchema, insertTtsJobSchema, insertTtsConfigSchema, updateTtsConfigSchema, insertRenderJobSchema, insertRenderPresetSchema, updateRenderPresetSchema, insertCaptionSchema, updateCaptionSchema, insertCaptionSegmentSchema, updateCaptionSegmentSchema, insertCaptionJobSchema, updateCaptionJobSchema } from "@shared/schema";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";
import bcrypt from "bcrypt";
import { notificationService } from "./notification-service";
import { exportService } from "./export-service";
import { ttsService } from "./tts-service";
import elevenLabsService from "./elevenlabs-service";
import { renderService } from "./render-service";
import { captionService } from "./caption-service";

// Extend Express Session interface to include user data
declare module 'express-session' {
  interface SessionData {
    userId: string;
    username: string;
  }
}

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.ppt', '.pptx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PPT and PPTX files are allowed'));
    }
  }
});

// Configure multer for audio uploads
const audioUpload = multer({
  dest: 'uploads/audio/',
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit for audio files
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.mp3', '.wav', '.ogg', '.m4a', '.aac'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only MP3, WAV, OGG, M4A, and AAC audio files are allowed'));
    }
  }
});

// Authentication middleware
function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  next();
}

// Helper function to get current user ID
function getCurrentUserId(req: Request): string | null {
  return req.session.userId || null;
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { username, password } = insertUserSchema.parse(req.body);
      
      // Check if user already exists
      const existingUser = await storage.getUserByUsername(username);
      if (existingUser) {
        return res.status(400).json({ message: "Username already exists" });
      }
      
      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);
      
      // Create user
      const user = await storage.createUser({
        username,
        password: hashedPassword
      });
      
      // Set session
      req.session.userId = user.id;
      req.session.username = user.username;
      
      res.status(201).json({
        id: user.id,
        username: user.username
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to register user" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = insertUserSchema.parse(req.body);
      
      // Find user
      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      // Set session
      req.session.userId = user.id;
      req.session.username = user.username;
      
      res.json({
        id: user.id,
        username: user.username
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to login" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Failed to logout" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });

  app.get("/api/auth/me", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json({
        id: user.id,
        username: user.username
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to get user info" });
    }
  });
  
  // Get all projects for current user
  app.get("/api/projects", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const projects = await storage.getProjectsByUserId(userId);
      res.json(projects);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  // Get single project
  app.get("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // Ensure user owns this project
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      res.json(project);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  // Create new project with file upload
  app.post("/api/projects", requireAuth, upload.single('file'), async (req, res) => {
    try {
      console.log('Upload attempt - Headers:', req.headers['content-type']);
      console.log('Upload attempt - Body keys:', Object.keys(req.body));
      console.log('Upload attempt - File received:', !!req.file);
      console.log('Upload attempt - File details:', req.file ? { name: req.file.originalname, size: req.file.size } : 'No file');
      
      if (!req.file) {
        console.log('Upload failed: No file in request');
        return res.status(400).json({ message: "No file uploaded" });
      }

      const { name } = req.body;
      if (!name) {
        return res.status(400).json({ message: "Project name is required" });
      }

      const userId = getCurrentUserId(req)!;
      const projectData = {
        name,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        userId
      };

      const project = await storage.createProject(projectData);
      
      // Send initial notification
      await notificationService.notifyConversionStarted(userId, project.id);
      
      // Start processing in background (simulate API call)
      processProjectAsync(project.id);
      
      res.status(201).json(project);
    } catch (error) {
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  // Update project
  app.put("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      const updates = updateProjectSchema.parse(req.body);
      
      // First check if project exists and user owns it
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updatedProject = await storage.updateProject(req.params.id, updates);
      res.json(updatedProject);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update project" });
    }
  });

  // Delete project
  app.delete("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      // First check if project exists and user owns it
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const deleted = await storage.deleteProject(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // Get API configuration
  app.get("/api/config", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const config = await storage.getApiConfig(userId);
      if (!config) {
        return res.status(404).json({ message: "No API configuration found" });
      }
      // Don't return the API key for security
      const { apiKey, ...safeConfig } = config;
      res.json({ ...safeConfig, hasApiKey: !!apiKey });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch API configuration" });
    }
  });

  // Create or update API configuration
  app.post("/api/config", requireAuth, async (req, res) => {
    try {
      const configData = insertApiConfigSchema.parse(req.body);
      const userId = getCurrentUserId(req)!;
      const config = await storage.createOrUpdateApiConfig({
        ...configData,
        userId
      });
      
      // Don't return the API key for security
      const { apiKey, ...safeConfig } = config;
      res.json({ ...safeConfig, hasApiKey: !!apiKey });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to save API configuration" });
    }
  });

  // Test API connection
  app.post("/api/config/test", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const config = await storage.getApiConfig(userId);
      if (!config) {
        return res.status(400).json({ message: "No API configuration found" });
      }

      // Here you would make an actual test request to the configured API
      // For demo purposes, we'll simulate success
      res.json({ 
        success: true, 
        message: "API connection test successful",
        endpoint: config.endpointUrl 
      });
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        message: "API connection test failed" 
      });
    }
  });

  // Template routes
  
  // Get all public templates with optional filtering
  app.get("/api/templates", async (req, res) => {
    try {
      const { category, search } = req.query;
      let templates = await storage.getTemplates();
      
      // Filter by category if provided
      if (category && category !== 'all') {
        templates = templates.filter(t => t.category === category);
      }
      
      // Search by name or description if provided
      if (search) {
        const searchLower = (search as string).toLowerCase();
        templates = templates.filter(t => 
          t.name.toLowerCase().includes(searchLower) || 
          (t.description && t.description.toLowerCase().includes(searchLower))
        );
      }
      
      res.json(templates);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch templates" });
    }
  });

  // Get single template
  app.get("/api/templates/:id", async (req, res) => {
    try {
      const template = await storage.getTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ message: "Template not found" });
      }
      
      res.json(template);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch template" });
    }
  });

  // Create new template (authenticated)
  app.post("/api/templates", requireAuth, async (req, res) => {
    try {
      const templateData = insertTemplateSchema.parse(req.body);
      const userId = getCurrentUserId(req)!;
      
      const template = await storage.createTemplate({
        ...templateData,
        createdById: userId
      });
      
      res.status(201).json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create template" });
    }
  });

  // Update template (owner only)
  app.put("/api/templates/:id", requireAuth, async (req, res) => {
    try {
      const updates = updateTemplateSchema.parse(req.body);
      
      // First check if template exists and user owns it
      const template = await storage.getTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ message: "Template not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (template.createdById !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updatedTemplate = await storage.updateTemplate(req.params.id, updates);
      res.json(updatedTemplate);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update template" });
    }
  });

  // Delete template (owner only)
  app.delete("/api/templates/:id", requireAuth, async (req, res) => {
    try {
      // First check if template exists and user owns it
      const template = await storage.getTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ message: "Template not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (template.createdById !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteTemplate(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete template" });
    }
  });

  // Slide routes
  
  // Get all slides for a project
  app.get("/api/projects/:projectId/slides", requireAuth, async (req, res) => {
    try {
      // First check if project exists and user owns it
      const project = await storage.getProject(req.params.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const slides = await storage.getSlidesByProjectId(req.params.projectId);
      res.json(slides);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch slides" });
    }
  });

  // Create new slide for a project
  app.post("/api/projects/:projectId/slides", requireAuth, async (req, res) => {
    try {
      // First check if project exists and user owns it
      const project = await storage.getProject(req.params.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const slideData = insertSlideSchema.parse(req.body);
      const slide = await storage.createSlide({
        ...slideData,
        projectId: req.params.projectId
      });
      
      res.status(201).json(slide);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create slide" });
    }
  });

  // Update slide
  app.put("/api/slides/:id", requireAuth, async (req, res) => {
    try {
      // First check if slide exists
      const slide = await storage.getSlide(req.params.id);
      if (!slide) {
        return res.status(404).json({ message: "Slide not found" });
      }
      
      // Check if user owns the project this slide belongs to
      const project = await storage.getProject(slide.projectId!);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updates = insertSlideSchema.partial().parse(req.body);
      const updatedSlide = await storage.updateSlide(req.params.id, updates);
      res.json(updatedSlide);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update slide" });
    }
  });

  // Delete slide
  app.delete("/api/slides/:id", requireAuth, async (req, res) => {
    try {
      // First check if slide exists
      const slide = await storage.getSlide(req.params.id);
      if (!slide) {
        return res.status(404).json({ message: "Slide not found" });
      }
      
      // Check if user owns the project this slide belongs to
      const project = await storage.getProject(slide.projectId!);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteSlide(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete slide" });
    }
  });

  // Slide Element routes
  
  // Get all elements for a slide
  app.get("/api/slides/:slideId/elements", requireAuth, async (req, res) => {
    try {
      // First check if slide exists
      const slide = await storage.getSlide(req.params.slideId);
      if (!slide) {
        return res.status(404).json({ message: "Slide not found" });
      }
      
      // Check if user owns the project this slide belongs to
      const project = await storage.getProject(slide.projectId!);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const elements = await storage.getSlideElementsBySlideId(req.params.slideId);
      res.json(elements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch slide elements" });
    }
  });

  // Create new slide element
  app.post("/api/slides/:slideId/elements", requireAuth, async (req, res) => {
    try {
      // First check if slide exists
      const slide = await storage.getSlide(req.params.slideId);
      if (!slide) {
        return res.status(404).json({ message: "Slide not found" });
      }
      
      // Check if user owns the project this slide belongs to
      const project = await storage.getProject(slide.projectId!);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const elementData = insertSlideElementSchema.parse(req.body);
      const element = await storage.createSlideElement({
        ...elementData,
        slideId: req.params.slideId
      });
      
      res.status(201).json(element);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create slide element" });
    }
  });

  // Update slide element
  app.put("/api/slide-elements/:id", requireAuth, async (req, res) => {
    try {
      // Get the element first to check ownership
      const element = await storage.getSlideElement(req.params.id);
      
      if (!element) {
        return res.status(404).json({ message: "Slide element not found" });
      }
      
      // Check if slide exists
      const slide = await storage.getSlide(element.slideId!);
      if (!slide) {
        return res.status(404).json({ message: "Slide not found" });
      }
      
      // Check if user owns the project this slide belongs to
      const project = await storage.getProject(slide.projectId!);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updates = insertSlideElementSchema.partial().parse(req.body);
      const updatedElement = await storage.updateSlideElement(req.params.id, updates);
      res.json(updatedElement);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update slide element" });
    }
  });

  // Delete slide element
  app.delete("/api/slide-elements/:id", requireAuth, async (req, res) => {
    try {
      // Get the element first to check ownership
      const element = await storage.getSlideElement(req.params.id);
      
      if (!element) {
        return res.status(404).json({ message: "Slide element not found" });
      }
      
      // Check if slide exists
      const slide = await storage.getSlide(element.slideId!);
      if (!slide) {
        return res.status(404).json({ message: "Slide not found" });
      }
      
      // Check if user owns the project this slide belongs to
      const project = await storage.getProject(slide.projectId!);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteSlideElement(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete slide element" });
    }
  });

  // Collaboration Management Routes
  
  // Get collaborators for a project
  app.get("/api/projects/:id/collaborators", requireAuth, async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      // Check if user is owner or collaborator
      const isOwner = project.userId === userId;
      const userCollaboration = await storage.getCollaborationsByProjectId(req.params.id);
      const isCollaborator = userCollaboration.some(c => c.userId === userId);
      
      if (!isOwner && !isCollaborator) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const collaborators = await storage.getCollaborationsByProjectId(req.params.id);
      
      // Include project owner in the response
      const owner = await storage.getUser(project.userId!);
      const result = [
        {
          id: `owner-${project.userId}`,
          projectId: req.params.id,
          userId: project.userId,
          username: owner?.username || "Unknown",
          role: "owner",
          permissions: ["read", "write", "admin"],
          lastActivity: project.updatedAt,
          createdAt: project.createdAt
        },
        ...collaborators.map(async (collab) => {
          const user = await storage.getUser(collab.userId!);
          return {
            ...collab,
            username: user?.username || "Unknown"
          };
        })
      ];
      
      res.json(await Promise.all(result));
    } catch (error) {
      console.error("Error fetching collaborators:", error);
      res.status(500).json({ message: "Failed to fetch collaborators" });
    }
  });
  
  // Add collaborator to project
  app.post("/api/projects/:id/collaborators", requireAuth, async (req, res) => {
    try {
      const { username, role = "editor", permissions = ["read", "write"] } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Only project owner can add collaborators" });
      }
      
      // Find user by username
      const userToAdd = await storage.getUserByUsername(username);
      if (!userToAdd) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Check if user is already a collaborator
      const existingCollaborations = await storage.getCollaborationsByProjectId(req.params.id);
      const isAlreadyCollaborator = existingCollaborations.some(c => c.userId === userToAdd.id);
      
      if (isAlreadyCollaborator) {
        return res.status(400).json({ message: "User is already a collaborator" });
      }
      
      // Prevent adding project owner as collaborator
      if (userToAdd.id === project.userId) {
        return res.status(400).json({ message: "Cannot add project owner as collaborator" });
      }
      
      // Create collaboration
      const collaboration = await storage.createCollaboration({
        projectId: req.params.id,
        userId: userToAdd.id,
        role,
        permissions
      });
      
      // Create notification for the added user
      await storage.createNotification({
        userId: userToAdd.id,
        projectId: req.params.id,
        type: "collaboration_invite",
        title: "Collaboration Invitation",
        message: `You've been invited to collaborate on project "${project.name}"`,
        data: { 
          projectId: req.params.id, 
          projectName: project.name,
          invitedBy: userId,
          role 
        } as Record<string, any>
      });
      
      res.status(201).json({
        ...collaboration,
        username: userToAdd.username
      });
    } catch (error) {
      console.error("Error adding collaborator:", error);
      res.status(500).json({ message: "Failed to add collaborator" });
    }
  });
  
  // Update collaborator permissions
  app.put("/api/projects/:id/collaborators/:userId", requireAuth, async (req, res) => {
    try {
      const { role, permissions } = req.body;
      
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const currentUserId = getCurrentUserId(req)!;
      if (project.userId !== currentUserId) {
        return res.status(403).json({ message: "Only project owner can update collaborator permissions" });
      }
      
      // Find the collaboration
      const collaborations = await storage.getCollaborationsByProjectId(req.params.id);
      const collaboration = collaborations.find(c => c.userId === req.params.userId);
      
      if (!collaboration) {
        return res.status(404).json({ message: "Collaboration not found" });
      }
      
      // Update collaboration
      const updatedCollaboration = await storage.updateCollaboration(collaboration.id, {
        role,
        permissions
      });
      
      if (!updatedCollaboration) {
        return res.status(404).json({ message: "Failed to update collaboration" });
      }
      
      const user = await storage.getUser(req.params.userId);
      res.json({
        ...updatedCollaboration,
        username: user?.username || "Unknown"
      });
    } catch (error) {
      console.error("Error updating collaborator:", error);
      res.status(500).json({ message: "Failed to update collaborator" });
    }
  });
  
  // Remove collaborator from project
  app.delete("/api/projects/:id/collaborators/:userId", requireAuth, async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const currentUserId = getCurrentUserId(req)!;
      const targetUserId = req.params.userId;
      
      // Allow project owner to remove anyone, or users to remove themselves
      if (project.userId !== currentUserId && currentUserId !== targetUserId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Find the collaboration
      const collaborations = await storage.getCollaborationsByProjectId(req.params.id);
      const collaboration = collaborations.find(c => c.userId === targetUserId);
      
      if (!collaboration) {
        return res.status(404).json({ message: "Collaboration not found" });
      }
      
      // Delete collaboration
      const deleted = await storage.deleteCollaboration(collaboration.id);
      if (!deleted) {
        return res.status(500).json({ message: "Failed to remove collaborator" });
      }
      
      // Create notification
      await storage.createNotification({
        userId: targetUserId,
        projectId: req.params.id,
        type: "collaboration_removed",
        title: "Collaboration Removed",
        message: `You've been removed from project "${project.name}"`,
        data: { 
          projectId: req.params.id, 
          projectName: project.name,
          removedBy: currentUserId
        } as Record<string, any>
      });
      
      res.status(204).send();
    } catch (error) {
      console.error("Error removing collaborator:", error);
      res.status(500).json({ message: "Failed to remove collaborator" });
    }
  });
  
  // Get user's collaborations
  app.get("/api/collaborations/my", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const collaborations = await storage.getCollaborationsByUserId(userId);
      
      const result = await Promise.all(
        collaborations.map(async (collaboration) => {
          const project = await storage.getProject(collaboration.projectId!);
          const owner = project ? await storage.getUser(project.userId!) : null;
          
          return {
            ...collaboration,
            project: project ? {
              id: project.id,
              name: project.name,
              status: project.status,
              slideCount: project.slideCount,
              thumbnailUrl: project.thumbnailUrl,
              updatedAt: project.updatedAt
            } : null,
            owner: owner ? {
              id: owner.id,
              username: owner.username
            } : null
          };
        })
      );
      
      res.json(result);
    } catch (error) {
      console.error("Error fetching user collaborations:", error);
      res.status(500).json({ message: "Failed to fetch collaborations" });
    }
  });
  
  // Export Routes
  
  // Get export history for a project
  app.get("/api/projects/:projectId/exports", requireAuth, async (req, res) => {
    try {
      const project = await storage.getProject(req.params.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const currentUserId = getCurrentUserId(req)!;
      
      // Check if user has access to project
      if (project.userId !== currentUserId) {
        const collaborations = await storage.getCollaborationsByProjectId(req.params.projectId);
        const hasAccess = collaborations.some(c => c.userId === currentUserId);
        if (!hasAccess) {
          return res.status(403).json({ message: "Access denied" });
        }
      }
      
      const exports = await storage.getExportConfigsByProjectId(req.params.projectId);
      res.json(exports);
    } catch (error) {
      console.error("Error fetching project exports:", error);
      res.status(500).json({ message: "Failed to fetch exports" });
    }
  });
  
  // Initiate new export
  app.post("/api/projects/:projectId/export", requireAuth, async (req, res) => {
    try {
      const project = await storage.getProject(req.params.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // Only allow export for completed projects
      if (project.status !== 'completed') {
        return res.status(400).json({ message: "Project must be completed before export" });
      }
      
      const currentUserId = getCurrentUserId(req)!;
      
      // Check if user has access to project
      if (project.userId !== currentUserId) {
        const collaborations = await storage.getCollaborationsByProjectId(req.params.projectId);
        const hasAccess = collaborations.some(c => c.userId === currentUserId && 
          (c.role === 'owner' || c.role === 'editor'));
        if (!hasAccess) {
          return res.status(403).json({ message: "Access denied" });
        }
      }
      
      const exportData = insertExportConfigSchema.parse(req.body);
      
      // Create export configuration
      const exportConfig = await storage.createExportConfig({
        ...exportData,
        projectId: req.params.projectId
      });
      
      // Create notification for export started
      await storage.createNotification({
        userId: currentUserId,
        projectId: req.params.projectId,
        type: "export_started",
        title: "Export Started",
        message: `Export of "${project.name}" has been queued`,
        data: { 
          exportId: exportConfig.id,
          format: exportData.format,
          quality: exportData.quality
        } as Record<string, any>
      });
      
      // Add to export queue for processing
      await exportService.addToQueue(exportConfig.id);
      
      res.status(201).json(exportConfig);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid export configuration", errors: error.errors });
      }
      console.error("Error creating export:", error);
      res.status(500).json({ message: "Failed to create export" });
    }
  });
  
  // Get single export status
  app.get("/api/exports/:exportId", requireAuth, async (req, res) => {
    try {
      const exportConfig = await storage.getExportConfig(req.params.exportId);
      if (!exportConfig) {
        return res.status(404).json({ message: "Export not found" });
      }
      
      const project = await storage.getProject(exportConfig.projectId!);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const currentUserId = getCurrentUserId(req)!;
      
      // Check if user has access to project
      if (project.userId !== currentUserId) {
        const collaborations = await storage.getCollaborationsByProjectId(exportConfig.projectId!);
        const hasAccess = collaborations.some(c => c.userId === currentUserId);
        if (!hasAccess) {
          return res.status(403).json({ message: "Access denied" });
        }
      }
      
      res.json({
        ...exportConfig,
        projectName: project.name
      });
    } catch (error) {
      console.error("Error fetching export:", error);
      res.status(500).json({ message: "Failed to fetch export" });
    }
  });
  
  // Download export file
  app.get("/api/exports/:exportId/download", requireAuth, async (req, res) => {
    try {
      const exportConfig = await storage.getExportConfig(req.params.exportId);
      if (!exportConfig) {
        return res.status(404).json({ message: "Export not found" });
      }
      
      if (exportConfig.status !== 'completed') {
        return res.status(400).json({ message: "Export is not completed yet" });
      }
      
      if (!exportConfig.outputUrl) {
        return res.status(400).json({ message: "Export file not available" });
      }
      
      const project = await storage.getProject(exportConfig.projectId!);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const currentUserId = getCurrentUserId(req)!;
      
      // Check if user has access to project
      if (project.userId !== currentUserId) {
        const collaborations = await storage.getCollaborationsByProjectId(exportConfig.projectId!);
        const hasAccess = collaborations.some(c => c.userId === currentUserId);
        if (!hasAccess) {
          return res.status(403).json({ message: "Access denied" });
        }
      }
      
      // Check if file exists
      const filePath = path.resolve(exportConfig.outputUrl);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: "Export file not found" });
      }
      
      const fileName = `${project.name}_${exportConfig.quality}_${exportConfig.format}.${exportConfig.format}`;
      
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Type', 'application/octet-stream');
      
      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);
      
      fileStream.on('error', (error) => {
        console.error("Error streaming file:", error);
        if (!res.headersSent) {
          res.status(500).json({ message: "Error downloading file" });
        }
      });
      
    } catch (error) {
      console.error("Error downloading export:", error);
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to download export" });
      }
    }
  });
  
  // Cancel/delete export
  app.delete("/api/exports/:exportId", requireAuth, async (req, res) => {
    try {
      const exportConfig = await storage.getExportConfig(req.params.exportId);
      if (!exportConfig) {
        return res.status(404).json({ message: "Export not found" });
      }
      
      const project = await storage.getProject(exportConfig.projectId!);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const currentUserId = getCurrentUserId(req)!;
      
      // Check if user has access to project
      if (project.userId !== currentUserId) {
        const collaborations = await storage.getCollaborationsByProjectId(exportConfig.projectId!);
        const hasAccess = collaborations.some(c => c.userId === currentUserId && 
          (c.role === 'owner' || c.role === 'editor'));
        if (!hasAccess) {
          return res.status(403).json({ message: "Access denied" });
        }
      }
      
      // If export is in progress, cancel it from the export service
      if (exportConfig.status === 'pending' || exportConfig.status === 'processing') {
        await exportService.removeFromQueue(req.params.exportId);
        
        // Create notification for export cancelled
        await storage.createNotification({
          userId: currentUserId,
          projectId: exportConfig.projectId!,
          type: "export_cancelled",
          title: "Export Cancelled",
          message: `Export of "${project.name}" has been cancelled`,
          data: { 
            exportId: exportConfig.id,
            format: exportConfig.format,
            quality: exportConfig.quality
          } as Record<string, any>
        });
      }
      
      // Delete the export config
      const deleted = await storage.deleteExportConfig(req.params.exportId);
      if (!deleted) {
        return res.status(500).json({ message: "Failed to delete export" });
      }
      
      // Clean up output file if it exists
      if (exportConfig.outputUrl && fs.existsSync(exportConfig.outputUrl)) {
        try {
          fs.unlinkSync(exportConfig.outputUrl);
        } catch (error) {
          console.error("Error deleting export file:", error);
        }
      }
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting export:", error);
      res.status(500).json({ message: "Failed to delete export" });
    }
  });
  
  // Get user's export history across all projects
  app.get("/api/exports/my", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const exports = await storage.getExportConfigsByUserId(userId);
      res.json(exports);
    } catch (error) {
      console.error("Error fetching user exports:", error);
      res.status(500).json({ message: "Failed to fetch exports" });
    }
  });
  
  // Get user's notifications with pagination
  app.get("/api/notifications", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const unreadOnly = req.query.unreadOnly === 'true';
      
      const notifications = await storage.getNotificationsByUserId(userId, {
        limit,
        offset,
        unreadOnly
      });
      
      const unreadCount = await storage.getUnreadNotificationCount(userId);
      
      res.json({
        notifications,
        unreadCount,
        pagination: {
          limit,
          offset,
          hasMore: notifications.length === limit
        }
      });
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  // Get unread notification count
  app.get("/api/notifications/unread-count", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const unreadCount = await storage.getUnreadNotificationCount(userId);
      res.json({ unreadCount });
    } catch (error) {
      console.error("Error fetching unread count:", error);
      res.status(500).json({ message: "Failed to fetch unread count" });
    }
  });
  
  // Mark notification as read
  app.put("/api/notifications/:id/read", requireAuth, async (req, res) => {
    try {
      const success = await storage.markNotificationAsRead(req.params.id);
      if (!success) {
        return res.status(404).json({ message: "Notification not found" });
      }
      res.json({ message: "Notification marked as read" });
    } catch (error) {
      console.error("Error marking notification as read:", error);
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  // Mark all notifications as read
  app.put("/api/notifications/mark-all-read", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const success = await storage.markAllNotificationsAsRead(userId);
      res.json({ message: "All notifications marked as read" });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      res.status(500).json({ message: "Failed to mark all notifications as read" });
    }
  });
  
  // Delete notification
  app.delete("/api/notifications/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteNotification(req.params.id);
      if (!success) {
        return res.status(404).json({ message: "Notification not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting notification:", error);
      res.status(500).json({ message: "Failed to delete notification" });
    }
  });

  // ========= VIDEO EDITOR SCENE GRAPH API ROUTES =========

  // Timeline routes
  app.get("/api/projects/:projectId/timelines", requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      
      // Verify project ownership
      const project = await storage.getProject(projectId);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const timelines = await storage.getTimelinesByProjectId(projectId);
      res.json(timelines);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch timelines" });
    }
  });

  app.post("/api/projects/:projectId/timelines", requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      const timelineData = insertTimelineSchema.parse(req.body);
      
      // Verify project ownership
      const project = await storage.getProject(projectId);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const timeline = await storage.createTimeline({ ...timelineData, projectId });
      res.status(201).json(timeline);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create timeline" });
    }
  });

  app.put("/api/timelines/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = updateTimelineSchema.parse(req.body);
      
      // Verify ownership through project
      const timeline = await storage.getTimeline(id);
      if (!timeline) return res.status(404).json({ message: "Timeline not found" });
      
      const project = await storage.getProject(timeline.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updatedTimeline = await storage.updateTimeline(id, updates);
      res.json(updatedTimeline);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update timeline" });
    }
  });

  // Scene routes
  app.get("/api/timelines/:timelineId/scenes", requireAuth, async (req, res) => {
    try {
      const { timelineId } = req.params;
      
      // Verify ownership
      const timeline = await storage.getTimeline(timelineId);
      if (!timeline) return res.status(404).json({ message: "Timeline not found" });
      
      const project = await storage.getProject(timeline.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const scenes = await storage.getScenesByTimelineId(timelineId);
      res.json(scenes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch scenes" });
    }
  });

  app.post("/api/timelines/:timelineId/scenes", requireAuth, async (req, res) => {
    try {
      const { timelineId } = req.params;
      const sceneData = insertSceneSchema.parse(req.body);
      
      // Verify ownership
      const timeline = await storage.getTimeline(timelineId);
      if (!timeline) return res.status(404).json({ message: "Timeline not found" });
      
      const project = await storage.getProject(timeline.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const scene = await storage.createScene({ ...sceneData, timelineId });
      res.status(201).json(scene);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create scene" });
    }
  });

  app.put("/api/scenes/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = updateSceneSchema.parse(req.body);
      
      // Verify ownership
      const scene = await storage.getScene(id);
      if (!scene) return res.status(404).json({ message: "Scene not found" });
      
      const timeline = await storage.getTimeline(scene.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updatedScene = await storage.updateScene(id, updates);
      res.json(updatedScene);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update scene" });
    }
  });

  // Layer routes
  app.get("/api/scenes/:sceneId/layers", requireAuth, async (req, res) => {
    try {
      const { sceneId } = req.params;
      
      // Verify ownership
      const scene = await storage.getScene(sceneId);
      if (!scene) return res.status(404).json({ message: "Scene not found" });
      
      const timeline = await storage.getTimeline(scene.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const layers = await storage.getLayersBySceneId(sceneId);
      res.json(layers);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch layers" });
    }
  });

  app.post("/api/scenes/:sceneId/layers", requireAuth, async (req, res) => {
    try {
      const { sceneId } = req.params;
      const layerData = insertLayerSchema.parse(req.body);
      
      // Verify ownership
      const scene = await storage.getScene(sceneId);
      if (!scene) return res.status(404).json({ message: "Scene not found" });
      
      const timeline = await storage.getTimeline(scene.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const layer = await storage.createLayer({ ...layerData, sceneId });
      res.status(201).json(layer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create layer" });
    }
  });

  app.put("/api/layers/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = updateLayerSchema.parse(req.body);
      
      // Verify ownership
      const layer = await storage.getLayer(id);
      if (!layer) return res.status(404).json({ message: "Layer not found" });
      
      const scene = await storage.getScene(layer.sceneId!);
      const timeline = await storage.getTimeline(scene!.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updatedLayer = await storage.updateLayer(id, updates);
      res.json(updatedLayer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update layer" });
    }
  });

  // Visual Element routes
  app.get("/api/layers/:layerId/elements", requireAuth, async (req, res) => {
    try {
      const { layerId } = req.params;
      
      // Verify ownership
      const layer = await storage.getLayer(layerId);
      if (!layer) return res.status(404).json({ message: "Layer not found" });
      
      const scene = await storage.getScene(layer.sceneId!);
      const timeline = await storage.getTimeline(scene!.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const elements = await storage.getVisualElementsByLayerId(layerId);
      res.json(elements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch visual elements" });
    }
  });

  app.post("/api/layers/:layerId/elements", requireAuth, async (req, res) => {
    try {
      const { layerId } = req.params;
      const elementData = insertVisualElementSchema.parse(req.body);
      
      // Verify ownership
      const layer = await storage.getLayer(layerId);
      if (!layer) return res.status(404).json({ message: "Layer not found" });
      
      const scene = await storage.getScene(layer.sceneId!);
      const timeline = await storage.getTimeline(scene!.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const element = await storage.createVisualElement({ ...elementData, layerId });
      res.status(201).json(element);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create visual element" });
    }
  });

  app.put("/api/elements/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = updateVisualElementSchema.parse(req.body);
      
      // Verify ownership
      const element = await storage.getVisualElement(id);
      if (!element) return res.status(404).json({ message: "Visual element not found" });
      
      const layer = await storage.getLayer(element.layerId!);
      const scene = await storage.getScene(layer!.sceneId!);
      const timeline = await storage.getTimeline(scene!.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updatedElement = await storage.updateVisualElement(id, updates);
      res.json(updatedElement);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update visual element" });
    }
  });

  // Audio Track routes
  app.get("/api/scenes/:sceneId/audio", requireAuth, async (req, res) => {
    try {
      const { sceneId } = req.params;
      
      // Verify ownership
      const scene = await storage.getScene(sceneId);
      if (!scene) return res.status(404).json({ message: "Scene not found" });
      
      const timeline = await storage.getTimeline(scene.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const audioTracks = await storage.getAudioTracksBySceneId(sceneId);
      res.json(audioTracks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch audio tracks" });
    }
  });

  app.post("/api/scenes/:sceneId/audio", requireAuth, async (req, res) => {
    try {
      const { sceneId } = req.params;
      const audioData = insertAudioTrackSchema.parse(req.body);
      
      // Verify ownership
      const scene = await storage.getScene(sceneId);
      if (!scene) return res.status(404).json({ message: "Scene not found" });
      
      const timeline = await storage.getTimeline(scene.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const audioTrack = await storage.createAudioTrack({ ...audioData, sceneId });
      res.status(201).json(audioTrack);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create audio track" });
    }
  });

  app.put("/api/audio/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = updateAudioTrackSchema.parse(req.body);
      
      // Verify ownership
      const audioTrack = await storage.getAudioTrack(id);
      if (!audioTrack) return res.status(404).json({ message: "Audio track not found" });
      
      const scene = await storage.getScene(audioTrack.sceneId!);
      const timeline = await storage.getTimeline(scene!.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updatedAudioTrack = await storage.updateAudioTrack(id, updates);
      res.json(updatedAudioTrack);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update audio track" });
    }
  });

  // Delete audio track
  app.delete("/api/audio/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Verify ownership
      const audioTrack = await storage.getAudioTrack(id);
      if (!audioTrack) return res.status(404).json({ message: "Audio track not found" });
      
      const scene = await storage.getScene(audioTrack.sceneId!);
      const timeline = await storage.getTimeline(scene!.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const success = await storage.deleteAudioTrack(id);
      if (!success) {
        return res.status(404).json({ message: "Audio track not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete audio track" });
    }
  });

  // Audio file upload endpoints
  app.post("/api/projects/:projectId/audio/upload", requireAuth, audioUpload.single('audio'), async (req, res) => {
    try {
      const { projectId } = req.params;
      
      // Verify project ownership
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      if (!req.file) {
        return res.status(400).json({ message: "No audio file uploaded" });
      }

      // Create audio metadata
      const audioFileInfo = {
        originalName: req.file.originalname,
        filename: req.file.filename,
        size: req.file.size,
        mimetype: req.file.mimetype,
        path: req.file.path,
        projectId: projectId,
        uploadedAt: new Date().toISOString()
      };
      
      res.status(201).json({
        id: req.file.filename,
        name: req.file.originalname,
        url: `/uploads/audio/${req.file.filename}`,
        size: req.file.size,
        duration: null, // Will be calculated client-side
        format: path.extname(req.file.originalname).substring(1).toUpperCase(),
        uploadedAt: audioFileInfo.uploadedAt
      });
    } catch (error) {
      console.error('Audio upload error:', error);
      res.status(500).json({ message: "Failed to upload audio file" });
    }
  });

  // Audio file library - get uploaded audio files for project
  app.get("/api/projects/:projectId/audio/library", requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      
      // Verify project ownership
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const userId = getCurrentUserId(req)!;
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // For now, scan the uploads/audio directory for files
      // In production, this should be stored in database
      const audioDir = path.join(process.cwd(), 'uploads/audio');
      
      try {
        const files = fs.readdirSync(audioDir);
        const audioFiles = files
          .filter(file => {
            const ext = path.extname(file).toLowerCase();
            return ['.mp3', '.wav', '.ogg', '.m4a', '.aac'].includes(ext);
          })
          .map(file => {
            const filePath = path.join(audioDir, file);
            const stats = fs.statSync(filePath);
            return {
              id: file,
              name: file,
              url: `/uploads/audio/${file}`,
              size: stats.size,
              format: path.extname(file).substring(1).toUpperCase(),
              uploadedAt: stats.mtime.toISOString()
            };
          })
          .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
        
        res.json(audioFiles);
      } catch (error) {
        // Directory doesn't exist or is empty
        res.json([]);
      }
    } catch (error) {
      console.error('Audio library error:', error);
      res.status(500).json({ message: "Failed to fetch audio library" });
    }
  });

  // Create audio track from uploaded file
  app.post("/api/scenes/:sceneId/audio/from-file", requireAuth, async (req, res) => {
    try {
      const { sceneId } = req.params;
      const { fileId, name, trackType = 'music', startFrame = 0, duration } = req.body;
      
      if (!fileId || !name || !duration) {
        return res.status(400).json({ message: "fileId, name, and duration are required" });
      }
      
      // Verify ownership
      const scene = await storage.getScene(sceneId);
      if (!scene) return res.status(404).json({ message: "Scene not found" });
      
      const timeline = await storage.getTimeline(scene.timelineId!);
      const project = await storage.getProject(timeline!.projectId!);
      if (!project || project.userId !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Verify audio file exists
      const audioFilePath = path.join(process.cwd(), 'uploads/audio', fileId);
      if (!fs.existsSync(audioFilePath)) {
        return res.status(404).json({ message: "Audio file not found" });
      }
      
      // Get next track number
      const existingTracks = await storage.getAudioTracksBySceneId(sceneId);
      const trackNumber = Math.max(0, ...existingTracks.map(t => t.trackNumber || 0)) + 1;
      
      const audioTrackData = {
        name,
        trackType,
        trackNumber,
        sourceUrl: `/uploads/audio/${fileId}`,
        sourceType: 'upload',
        duration: Math.floor(duration * (timeline?.fps || 30)), // Convert seconds to frames
        startFrame,
        endFrame: startFrame + Math.floor(duration * (timeline?.fps || 30)),
        volume: 1.0,
        pan: 0.0,
        pitch: 1.0,
        effects: [],
        fadeIn: 0,
        fadeOut: 0,
        isVisible: true,
        isLocked: false,
        isMuted: false
      };
      
      const audioTrack = await storage.createAudioTrack({ ...audioTrackData, sceneId });
      res.status(201).json(audioTrack);
    } catch (error) {
      console.error('Create audio track error:', error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create audio track from file" });
    }
  });

  // Keyframe routes
  app.get("/api/elements/:elementId/keyframes", requireAuth, async (req, res) => {
    try {
      const { elementId } = req.params;
      const { elementType = "visual" } = req.query;
      
      let keyframes: any[] = [];
      
      if (elementType === "visual") {
        const element = await storage.getVisualElement(elementId);
        if (!element) return res.status(404).json({ message: "Visual element not found" });
        
        // Verify ownership
        const layer = await storage.getLayer(element.layerId!);
        const scene = await storage.getScene(layer!.sceneId!);
        const timeline = await storage.getTimeline(scene!.timelineId!);
        const project = await storage.getProject(timeline!.projectId!);
        if (!project || project.userId !== getCurrentUserId(req)) {
          return res.status(403).json({ message: "Access denied" });
        }
        
        keyframes = await storage.getKeyframesByVisualElementId(elementId);
      } else if (elementType === "audio") {
        const audioTrack = await storage.getAudioTrack(elementId);
        if (!audioTrack) return res.status(404).json({ message: "Audio track not found" });
        
        // Verify ownership
        const scene = await storage.getScene(audioTrack.sceneId!);
        const timeline = await storage.getTimeline(scene!.timelineId!);
        const project = await storage.getProject(timeline!.projectId!);
        if (!project || project.userId !== getCurrentUserId(req)) {
          return res.status(403).json({ message: "Access denied" });
        }
        
        keyframes = await storage.getKeyframesByAudioTrackId(elementId);
      } else if (elementType === "layer") {
        const layer = await storage.getLayer(elementId);
        if (!layer) return res.status(404).json({ message: "Layer not found" });
        
        // Verify ownership
        const scene = await storage.getScene(layer.sceneId!);
        const timeline = await storage.getTimeline(scene!.timelineId!);
        const project = await storage.getProject(timeline!.projectId!);
        if (!project || project.userId !== getCurrentUserId(req)) {
          return res.status(403).json({ message: "Access denied" });
        }
        
        keyframes = await storage.getKeyframesByLayerId(elementId);
      }
      
      res.json(keyframes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch keyframes" });
    }
  });

  app.post("/api/elements/:elementId/keyframes", requireAuth, async (req, res) => {
    try {
      const { elementId } = req.params;
      const { elementType = "visual" } = req.query;
      const keyframeData = insertKeyframeSchema.parse(req.body);
      
      // Prepare keyframe data based on element type
      let finalKeyframeData: any = { ...keyframeData };
      
      if (elementType === "visual") {
        const element = await storage.getVisualElement(elementId);
        if (!element) return res.status(404).json({ message: "Visual element not found" });
        
        // Verify ownership
        const layer = await storage.getLayer(element.layerId!);
        const scene = await storage.getScene(layer!.sceneId!);
        const timeline = await storage.getTimeline(scene!.timelineId!);
        const project = await storage.getProject(timeline!.projectId!);
        if (!project || project.userId !== getCurrentUserId(req)) {
          return res.status(403).json({ message: "Access denied" });
        }
        
        finalKeyframeData.visualElementId = elementId;
      } else if (elementType === "audio") {
        const audioTrack = await storage.getAudioTrack(elementId);
        if (!audioTrack) return res.status(404).json({ message: "Audio track not found" });
        
        // Verify ownership
        const scene = await storage.getScene(audioTrack.sceneId!);
        const timeline = await storage.getTimeline(scene!.timelineId!);
        const project = await storage.getProject(timeline!.projectId!);
        if (!project || project.userId !== getCurrentUserId(req)) {
          return res.status(403).json({ message: "Access denied" });
        }
        
        finalKeyframeData.audioTrackId = elementId;
      } else if (elementType === "layer") {
        const layer = await storage.getLayer(elementId);
        if (!layer) return res.status(404).json({ message: "Layer not found" });
        
        // Verify ownership
        const scene = await storage.getScene(layer.sceneId!);
        const timeline = await storage.getTimeline(scene!.timelineId!);
        const project = await storage.getProject(timeline!.projectId!);
        if (!project || project.userId !== getCurrentUserId(req)) {
          return res.status(403).json({ message: "Access denied" });
        }
        
        finalKeyframeData.layerId = elementId;
      }
      
      const keyframe = await storage.createKeyframe(finalKeyframeData);
      res.status(201).json(keyframe);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create keyframe" });
    }
  });

  app.put("/api/keyframes/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = updateKeyframeSchema.parse(req.body);
      
      // Verify ownership through the keyframe's associated element
      const keyframe = await storage.getKeyframe(id);
      if (!keyframe) return res.status(404).json({ message: "Keyframe not found" });
      
      // Check ownership based on which element type the keyframe belongs to
      let hasAccess = false;
      
      if (keyframe.visualElementId) {
        const element = await storage.getVisualElement(keyframe.visualElementId);
        if (element) {
          const layer = await storage.getLayer(element.layerId!);
          const scene = await storage.getScene(layer!.sceneId!);
          const timeline = await storage.getTimeline(scene!.timelineId!);
          const project = await storage.getProject(timeline!.projectId!);
          hasAccess = project?.userId === getCurrentUserId(req);
        }
      } else if (keyframe.audioTrackId) {
        const audioTrack = await storage.getAudioTrack(keyframe.audioTrackId);
        if (audioTrack) {
          const scene = await storage.getScene(audioTrack.sceneId!);
          const timeline = await storage.getTimeline(scene!.timelineId!);
          const project = await storage.getProject(timeline!.projectId!);
          hasAccess = project?.userId === getCurrentUserId(req);
        }
      } else if (keyframe.layerId) {
        const layer = await storage.getLayer(keyframe.layerId);
        if (layer) {
          const scene = await storage.getScene(layer.sceneId!);
          const timeline = await storage.getTimeline(scene!.timelineId!);
          const project = await storage.getProject(timeline!.projectId!);
          hasAccess = project?.userId === getCurrentUserId(req);
        }
      }
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updatedKeyframe = await storage.updateKeyframe(id, updates);
      res.json(updatedKeyframe);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update keyframe" });
    }
  });

  app.delete("/api/keyframes/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Verify ownership (similar to update)
      const keyframe = await storage.getKeyframe(id);
      if (!keyframe) return res.status(404).json({ message: "Keyframe not found" });
      
      // Check ownership based on which element type the keyframe belongs to
      let hasAccess = false;
      
      if (keyframe.visualElementId) {
        const element = await storage.getVisualElement(keyframe.visualElementId);
        if (element) {
          const layer = await storage.getLayer(element.layerId!);
          const scene = await storage.getScene(layer!.sceneId!);
          const timeline = await storage.getTimeline(scene!.timelineId!);
          const project = await storage.getProject(timeline!.projectId!);
          hasAccess = project?.userId === getCurrentUserId(req);
        }
      } else if (keyframe.audioTrackId) {
        const audioTrack = await storage.getAudioTrack(keyframe.audioTrackId);
        if (audioTrack) {
          const scene = await storage.getScene(audioTrack.sceneId!);
          const timeline = await storage.getTimeline(scene!.timelineId!);
          const project = await storage.getProject(timeline!.projectId!);
          hasAccess = project?.userId === getCurrentUserId(req);
        }
      } else if (keyframe.layerId) {
        const layer = await storage.getLayer(keyframe.layerId);
        if (layer) {
          const scene = await storage.getScene(layer.sceneId!);
          const timeline = await storage.getTimeline(scene!.timelineId!);
          const project = await storage.getProject(timeline!.projectId!);
          hasAccess = project?.userId === getCurrentUserId(req);
        }
      }
      
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const deleted = await storage.deleteKeyframe(id);
      if (!deleted) {
        return res.status(404).json({ message: "Keyframe not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete keyframe" });
    }
  });

  // Animation Curve routes
  app.get("/api/animation-curves", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      
      // Get both built-in curves and user's custom curves
      const [builtInCurves, userCurves] = await Promise.all([
        storage.getAnimationCurves(),
        storage.getAnimationCurvesByUserId(userId)
      ]);
      
      res.json([...builtInCurves, ...userCurves]);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch animation curves" });
    }
  });

  app.post("/api/animation-curves", requireAuth, async (req, res) => {
    try {
      const curveData = insertAnimationCurveSchema.parse(req.body);
      const userId = getCurrentUserId(req)!;
      
      const curve = await storage.createAnimationCurve({ ...curveData, createdById: userId });
      res.status(201).json(curve);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create animation curve" });
    }
  });

  app.put("/api/animation-curves/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = updateAnimationCurveSchema.parse(req.body);
      
      // Verify ownership
      const curve = await storage.getAnimationCurve(id);
      if (!curve) return res.status(404).json({ message: "Animation curve not found" });
      
      if (curve.createdById !== getCurrentUserId(req)) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updatedCurve = await storage.updateAnimationCurve(id, updates);
      res.json(updatedCurve);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to update animation curve" });
    }
  });

  // ========= VIDEO EDITOR ROUTES =========

  // Authorization helper for video editor resources
  async function checkVideoEditorAccess(req: Request, resourceId: string, resourceType: string): Promise<{ authorized: boolean; projectId?: string }> {
    const userId = getCurrentUserId(req)!;
    
    // Resolve project ownership through the resource chain
    const projectId = await resolveProjectOwnership(resourceId, resourceType);
    if (!projectId) {
      return { authorized: false };
    }
    
    // Check if user has access to the project
    const hasAccess = await storage.checkProjectAccess(projectId, userId);
    return { authorized: hasAccess, projectId };
  }

  // Timeline Routes
  app.get("/api/projects/:projectId/timelines", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.projectId, 'project');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const timelines = await storage.getTimelinesByProjectId(req.params.projectId);
      res.json(timelines);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch timelines" });
    }
  });

  app.post("/api/projects/:projectId/timelines", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.projectId, 'project');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const timelineData = insertTimelineSchema.parse(req.body);
      const timeline = await storage.createTimeline({
        ...timelineData,
        projectId: req.params.projectId
      });
      
      res.status(201).json(timeline);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to create timeline" });
    }
  });

  app.put("/api/timelines/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'timeline');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updates = updateTimelineSchema.parse(req.body);
      const timeline = await storage.updateTimeline(req.params.id, updates);
      res.json(timeline);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to update timeline" });
    }
  });

  app.delete("/api/timelines/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'timeline');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteTimeline(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete timeline" });
    }
  });

  // Scene Routes
  app.get("/api/timelines/:timelineId/scenes", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.timelineId, 'timeline');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const scenes = await storage.getScenesByTimelineId(req.params.timelineId);
      res.json(scenes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch scenes" });
    }
  });

  app.post("/api/timelines/:timelineId/scenes", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.timelineId, 'timeline');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const sceneData = insertSceneSchema.parse(req.body);
      const scene = await storage.createScene({
        ...sceneData,
        timelineId: req.params.timelineId
      });
      
      res.status(201).json(scene);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to create scene" });
    }
  });

  app.put("/api/scenes/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'scene');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updates = updateSceneSchema.parse(req.body);
      const scene = await storage.updateScene(req.params.id, updates);
      res.json(scene);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to update scene" });
    }
  });

  app.delete("/api/scenes/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'scene');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteScene(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete scene" });
    }
  });

  // Layer Routes
  app.get("/api/scenes/:sceneId/layers", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.sceneId, 'scene');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const layers = await storage.getLayersBySceneId(req.params.sceneId);
      res.json(layers);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch layers" });
    }
  });

  app.post("/api/scenes/:sceneId/layers", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.sceneId, 'scene');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const layerData = insertLayerSchema.parse(req.body);
      const layer = await storage.createLayer({
        ...layerData,
        sceneId: req.params.sceneId
      });
      
      res.status(201).json(layer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to create layer" });
    }
  });

  app.put("/api/layers/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'layer');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updates = updateLayerSchema.parse(req.body);
      const layer = await storage.updateLayer(req.params.id, updates);
      res.json(layer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to update layer" });
    }
  });

  app.delete("/api/layers/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'layer');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteLayer(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete layer" });
    }
  });

  // Visual Element Routes
  app.get("/api/layers/:layerId/elements", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.layerId, 'layer');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const elements = await storage.getVisualElementsByLayerId(req.params.layerId);
      res.json(elements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch visual elements" });
    }
  });

  app.post("/api/layers/:layerId/elements", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.layerId, 'layer');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const elementData = insertVisualElementSchema.parse(req.body);
      const element = await storage.createVisualElement({
        ...elementData,
        layerId: req.params.layerId
      });
      
      res.status(201).json(element);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to create visual element" });
    }
  });

  app.put("/api/visual-elements/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'visual_element');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updates = updateVisualElementSchema.parse(req.body);
      const element = await storage.updateVisualElement(req.params.id, updates);
      res.json(element);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to update visual element" });
    }
  });

  app.delete("/api/visual-elements/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'visual_element');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteVisualElement(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete visual element" });
    }
  });

  // Audio Track Routes
  app.get("/api/scenes/:sceneId/audio-tracks", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.sceneId, 'scene');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const tracks = await storage.getAudioTracksBySceneId(req.params.sceneId);
      res.json(tracks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch audio tracks" });
    }
  });

  app.post("/api/scenes/:sceneId/audio-tracks", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.sceneId, 'scene');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const trackData = insertAudioTrackSchema.parse(req.body);
      const track = await storage.createAudioTrack({
        ...trackData,
        sceneId: req.params.sceneId
      });
      
      res.status(201).json(track);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to create audio track" });
    }
  });

  app.put("/api/audio-tracks/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'audio_track');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updates = updateAudioTrackSchema.parse(req.body);
      const track = await storage.updateAudioTrack(req.params.id, updates);
      res.json(track);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to update audio track" });
    }
  });

  app.delete("/api/audio-tracks/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'audio_track');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteAudioTrack(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete audio track" });
    }
  });

  // Keyframe Routes
  app.get("/api/visual-elements/:elementId/keyframes", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.elementId, 'visual_element');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const keyframes = await storage.getKeyframesByVisualElementId(req.params.elementId);
      res.json(keyframes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch keyframes" });
    }
  });

  app.get("/api/audio-tracks/:trackId/keyframes", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.trackId, 'audio_track');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const keyframes = await storage.getKeyframesByAudioTrackId(req.params.trackId);
      res.json(keyframes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch keyframes" });
    }
  });

  app.get("/api/layers/:layerId/keyframes", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.layerId, 'layer');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const keyframes = await storage.getKeyframesByLayerId(req.params.layerId);
      res.json(keyframes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch keyframes" });
    }
  });

  app.post("/api/keyframes", requireAuth, async (req, res) => {
    try {
      const keyframeData = insertKeyframeSchema.parse(req.body);
      
      // Determine which element this keyframe belongs to and check access
      let authorized = false;
      if (keyframeData.visualElementId) {
        const access = await checkVideoEditorAccess(req, keyframeData.visualElementId, 'visual_element');
        authorized = access.authorized;
      } else if (keyframeData.audioTrackId) {
        const access = await checkVideoEditorAccess(req, keyframeData.audioTrackId, 'audio_track');
        authorized = access.authorized;
      } else if (keyframeData.layerId) {
        const access = await checkVideoEditorAccess(req, keyframeData.layerId, 'layer');
        authorized = access.authorized;
      }
      
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const keyframe = await storage.createKeyframe(keyframeData);
      res.status(201).json(keyframe);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to create keyframe" });
    }
  });

  app.put("/api/keyframes/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'keyframe');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updates = updateKeyframeSchema.parse(req.body);
      const keyframe = await storage.updateKeyframe(req.params.id, updates);
      res.json(keyframe);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ message: error.message, violations: error.violations });
      }
      res.status(500).json({ message: "Failed to update keyframe" });
    }
  });

  app.delete("/api/keyframes/:id", requireAuth, async (req, res) => {
    try {
      const { authorized } = await checkVideoEditorAccess(req, req.params.id, 'keyframe');
      if (!authorized) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteKeyframe(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete keyframe" });
    }
  });

  // ========= TTS API ENDPOINTS =========

  // Get available TTS voices
  app.get("/api/tts/voices", requireAuth, async (req, res) => {
    try {
      const { category, language, gender } = req.query;
      const filters = {
        category: category as string,
        language: language as string,
        gender: gender as string,
        isActive: true
      };
      
      const voices = await storage.getTtsVoices(filters);
      res.json(voices);
    } catch (error) {
      console.error("Failed to fetch TTS voices:", error);
      res.status(500).json({ message: "Failed to fetch TTS voices" });
    }
  });

  // Get TTS service status
  app.get("/api/tts/status", requireAuth, async (req, res) => {
    try {
      const isConfigured = elevenLabsService.isConfigured();
      const status = {
        isConfigured,
        message: isConfigured 
          ? "ElevenLabs API is configured and ready" 
          : "ElevenLabs API key not configured",
        features: {
          voiceGeneration: isConfigured,
          voiceSync: isConfigured,
          voicePreview: isConfigured
        }
      };
      res.json(status);
    } catch (error) {
      console.error("Failed to get TTS status:", error);
      res.status(500).json({ message: "Failed to get TTS status" });
    }
  });

  // Sync voices from ElevenLabs API
  app.post("/api/tts/voices/sync", requireAuth, async (req, res) => {
    try {
      await ttsService.syncVoicesFromAPI();
      res.json({ message: "Voices synchronized successfully" });
    } catch (error) {
      console.error("Failed to sync TTS voices:", error);
      res.status(500).json({ message: "Failed to sync TTS voices" });
    }
  });

  // Get TTS voice preview audio
  app.get("/api/tts/voices/:voiceId/preview", requireAuth, async (req, res) => {
    try {
      const voice = await storage.getTtsVoiceByVoiceId(req.params.voiceId);
      if (!voice || !voice.previewUrl) {
        return res.status(404).json({ message: "Voice preview not found" });
      }
      
      // Redirect to the preview URL or proxy the audio
      res.redirect(voice.previewUrl);
    } catch (error) {
      console.error("Failed to get voice preview:", error);
      res.status(500).json({ message: "Failed to get voice preview" });
    }
  });

  // Create TTS generation job
  app.post("/api/tts/jobs", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const jobData = insertTtsJobSchema.parse(req.body);
      
      const job = await ttsService.createTtsJob({
        ...jobData,
        userId,
        projectId: jobData.projectId,
        sceneId: jobData.sceneId
      });
      
      res.status(201).json(job);
    } catch (error) {
      console.error("Failed to create TTS job:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create TTS job" });
    }
  });

  // Get TTS job status
  app.get("/api/tts/jobs/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const job = await storage.getTtsJob(req.params.id);
      
      if (!job) {
        return res.status(404).json({ message: "TTS job not found" });
      }
      
      // Ensure user owns this job
      if (job.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      res.json(job);
    } catch (error) {
      console.error("Failed to get TTS job:", error);
      res.status(500).json({ message: "Failed to get TTS job" });
    }
  });

  // Get TTS job history for user
  app.get("/api/tts/jobs", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const { status, limit = 20, offset = 0, projectId, sceneId } = req.query;
      
      let jobs;
      if (projectId) {
        jobs = await storage.getTtsJobsByProjectId(projectId as string);
      } else if (sceneId) {
        jobs = await storage.getTtsJobsBySceneId(sceneId as string);
      } else {
        jobs = await storage.getTtsJobsByUserId(userId, {
          status: status as string,
          limit: parseInt(limit as string),
          offset: parseInt(offset as string)
        });
      }
      
      res.json(jobs);
    } catch (error) {
      console.error("Failed to get TTS jobs:", error);
      res.status(500).json({ message: "Failed to get TTS jobs" });
    }
  });

  // Cancel TTS job
  app.delete("/api/tts/jobs/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const job = await storage.getTtsJob(req.params.id);
      
      if (!job) {
        return res.status(404).json({ message: "TTS job not found" });
      }
      
      // Ensure user owns this job
      if (job.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await ttsService.cancelJob(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Failed to cancel TTS job:", error);
      res.status(500).json({ message: "Failed to cancel TTS job" });
    }
  });

  // Get TTS configuration for user/project
  app.get("/api/tts/config", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const { projectId } = req.query;
      
      const config = await storage.getTtsConfigByUserId(userId, projectId as string);
      
      // Return default config if none exists
      if (!config) {
        const defaultConfig = {
          userId,
          projectId: projectId as string | undefined,
          defaultVoiceId: null,
          speed: 1.0,
          pitch: 0,
          volume: 1.0,
          emotionalTone: "neutral",
          ssmlEnabled: false,
          outputFormat: "mp3",
          sampleRate: 44100,
          bitrate: 128
        };
        return res.json(defaultConfig);
      }
      
      res.json(config);
    } catch (error) {
      console.error("Failed to get TTS config:", error);
      res.status(500).json({ message: "Failed to get TTS config" });
    }
  });

  // Create or update TTS configuration
  app.post("/api/tts/config", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const configData = insertTtsConfigSchema.parse(req.body);
      
      // Check if config already exists
      const existingConfig = await storage.getTtsConfigByUserId(userId, configData.projectId);
      
      if (existingConfig) {
        const updatedConfig = await storage.updateTtsConfig(existingConfig.id, configData);
        res.json(updatedConfig);
      } else {
        const newConfig = await storage.createTtsConfig({
          ...configData,
          userId
        });
        res.status(201).json(newConfig);
      }
    } catch (error) {
      console.error("Failed to save TTS config:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to save TTS config" });
    }
  });

  // Update TTS configuration
  app.put("/api/tts/config/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const configData = updateTtsConfigSchema.parse(req.body);
      
      // Ensure user owns this config
      const existingConfig = await storage.getTtsConfig(req.params.id);
      if (!existingConfig) {
        return res.status(404).json({ message: "TTS config not found" });
      }
      
      if (existingConfig.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updatedConfig = await storage.updateTtsConfig(req.params.id, configData);
      res.json(updatedConfig);
    } catch (error) {
      console.error("Failed to update TTS config:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update TTS config" });
    }
  });

  // Serve generated TTS audio files
  app.get("/api/tts/audio/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const cache = await storage.getTtsCache(req.params.id);
      
      if (!cache) {
        return res.status(404).json({ message: "Audio file not found" });
      }
      
      // Check if file exists
      if (!fs.existsSync(cache.filePath)) {
        return res.status(404).json({ message: "Audio file not found on disk" });
      }
      
      // Update last accessed time
      await storage.updateTtsCache(cache.id, {
        lastAccessedAt: new Date(),
        accessCount: (cache.accessCount || 0) + 1
      });
      
      // Set appropriate headers
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Disposition', `inline; filename="tts-${cache.id}.mp3"`);
      
      // Stream the file
      const fileStream = fs.createReadStream(cache.filePath);
      fileStream.pipe(res);
    } catch (error) {
      console.error("Failed to serve TTS audio:", error);
      res.status(500).json({ message: "Failed to serve audio file" });
    }
  });

  // Get TTS cache statistics
  app.get("/api/tts/cache/stats", requireAuth, async (req, res) => {
    try {
      // This would require additional storage methods for statistics
      // For now, return basic info
      res.json({
        message: "Cache statistics endpoint - implementation pending",
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("Failed to get cache stats:", error);
      res.status(500).json({ message: "Failed to get cache statistics" });
    }
  });

  // Clean up expired TTS cache
  app.post("/api/tts/cache/cleanup", requireAuth, async (req, res) => {
    try {
      const { expirationHours = 168 } = req.body; // Default 7 days
      const deletedCount = await storage.cleanupExpiredTtsCache(expirationHours);
      
      res.json({
        message: `Cleaned up ${deletedCount} expired cache entries`,
        deletedCount
      });
    } catch (error) {
      console.error("Failed to cleanup TTS cache:", error);
      res.status(500).json({ message: "Failed to cleanup cache" });
    }
  });

  // Batch TTS generation for multiple texts
  app.post("/api/tts/batch", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const { texts, voiceId, projectId, sceneId, config } = req.body;
      
      if (!Array.isArray(texts) || texts.length === 0) {
        return res.status(400).json({ message: "Invalid texts array" });
      }
      
      const jobs = [];
      for (const text of texts) {
        const job = await ttsService.createTtsJob({
          text,
          voiceId,
          userId,
          projectId,
          sceneId,
          config: config || {}
        });
        jobs.push(job);
      }
      
      res.status(201).json({
        message: `Created ${jobs.length} TTS jobs`,
        jobs
      });
    } catch (error) {
      console.error("Failed to create batch TTS jobs:", error);
      res.status(500).json({ message: "Failed to create batch TTS jobs" });
    }
  });

  // ========= REMOTION RENDER ROUTES =========

  // Start render job for project
  app.post("/api/projects/:projectId/render", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const projectId = req.params.projectId;
      
      // Validate project ownership
      const project = await storage.getProject(projectId);
      if (!project || project.userId !== userId) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // Parse render settings
      const renderSettings = insertRenderJobSchema.parse(req.body);
      
      // Create render job
      const job = await renderService.createRenderJob(userId, projectId, renderSettings);
      
      res.status(201).json(job);
    } catch (error: any) {
      console.error("Failed to create render job:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid render settings", errors: error.errors });
      }
      res.status(500).json({ message: error.message || "Failed to create render job" });
    }
  });

  // Get render job status
  app.get("/api/render-jobs/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const job = await storage.getRenderJob(req.params.id);
      
      if (!job) {
        return res.status(404).json({ message: "Render job not found" });
      }
      
      // Check ownership
      if (job.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      res.json(job);
    } catch (error) {
      console.error("Failed to get render job:", error);
      res.status(500).json({ message: "Failed to get render job" });
    }
  });

  // Get all render jobs for user
  app.get("/api/render-jobs", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const { status, limit = 20, offset = 0 } = req.query;
      
      const jobs = await storage.getRenderJobsByUserId(userId, {
        status: status as string,
        limit: Number(limit),
        offset: Number(offset),
      });
      
      res.json(jobs);
    } catch (error) {
      console.error("Failed to get render jobs:", error);
      res.status(500).json({ message: "Failed to get render jobs" });
    }
  });

  // Get render jobs for project
  app.get("/api/projects/:projectId/render-jobs", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const projectId = req.params.projectId;
      
      // Validate project ownership
      const project = await storage.getProject(projectId);
      if (!project || project.userId !== userId) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const jobs = await storage.getRenderJobsByProjectId(projectId);
      res.json(jobs);
    } catch (error) {
      console.error("Failed to get project render jobs:", error);
      res.status(500).json({ message: "Failed to get project render jobs" });
    }
  });

  // Download rendered video
  app.get("/api/render-jobs/:id/download", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const job = await storage.getRenderJob(req.params.id);
      
      if (!job) {
        return res.status(404).json({ message: "Render job not found" });
      }
      
      // Check ownership
      if (job.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      if (job.status !== "completed") {
        return res.status(400).json({ message: "Render not complete" });
      }
      
      // Get file path
      const filePath = await renderService.getRenderJobFilePath(job.id);
      if (!filePath) {
        return res.status(404).json({ message: "Rendered file not found" });
      }
      
      // Send file with appropriate headers
      const fileName = `${job.projectId}_render.${job.format}`;
      res.download(filePath, fileName);
    } catch (error) {
      console.error("Failed to download render:", error);
      res.status(500).json({ message: "Failed to download render" });
    }
  });

  // Get render job progress via SSE
  app.get("/api/render-jobs/:id/progress", requireAuth, async (req, res) => {
    const userId = getCurrentUserId(req)!;
    const jobId = req.params.id;
    
    // Validate job ownership
    const job = await storage.getRenderJob(jobId);
    if (!job || job.userId !== userId) {
      return res.status(404).json({ message: "Render job not found" });
    }
    
    // Set up SSE
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    });
    
    // Send initial status
    res.write(`data: ${JSON.stringify(job)}\n\n`);
    
    // Register progress callback
    renderService.registerProgressCallback(jobId, (progress) => {
      res.write(`data: ${JSON.stringify({ ...job, progress })}\n\n`);
    });
    
    // Poll for updates
    const interval = setInterval(async () => {
      const updatedJob = await storage.getRenderJob(jobId);
      if (updatedJob) {
        res.write(`data: ${JSON.stringify(updatedJob)}\n\n`);
        
        if (updatedJob.status === "completed" || updatedJob.status === "failed") {
          clearInterval(interval);
          renderService.unregisterProgressCallback(jobId);
          res.end();
        }
      }
    }, 1000);
    
    // Clean up on disconnect
    req.on("close", () => {
      clearInterval(interval);
      renderService.unregisterProgressCallback(jobId);
    });
  });

  // Cancel render job
  app.delete("/api/render-jobs/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const job = await storage.getRenderJob(req.params.id);
      
      if (!job) {
        return res.status(404).json({ message: "Render job not found" });
      }
      
      // Check ownership
      if (job.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      if (job.status === "completed" || job.status === "failed") {
        return res.status(400).json({ message: "Cannot cancel completed job" });
      }
      
      await renderService.cancelRenderJob(job.id);
      res.json({ message: "Render job cancelled" });
    } catch (error) {
      console.error("Failed to cancel render job:", error);
      res.status(500).json({ message: "Failed to cancel render job" });
    }
  });

  // Get render presets
  app.get("/api/render-presets", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const presets = await storage.getRenderPresets(userId);
      res.json(presets);
    } catch (error) {
      console.error("Failed to get render presets:", error);
      res.status(500).json({ message: "Failed to get render presets" });
    }
  });

  // Create render preset
  app.post("/api/render-presets", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const presetData = insertRenderPresetSchema.parse(req.body);
      
      const preset = await storage.createRenderPreset({
        ...presetData,
        userId,
      });
      
      res.status(201).json(preset);
    } catch (error: any) {
      console.error("Failed to create render preset:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid preset data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create render preset" });
    }
  });

  // Update render preset
  app.put("/api/render-presets/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const preset = await storage.getRenderPreset(req.params.id);
      
      if (!preset) {
        return res.status(404).json({ message: "Preset not found" });
      }
      
      // Check ownership
      if (preset.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const updates = updateRenderPresetSchema.parse(req.body);
      const updatedPreset = await storage.updateRenderPreset(req.params.id, updates);
      
      res.json(updatedPreset);
    } catch (error: any) {
      console.error("Failed to update render preset:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid preset data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update render preset" });
    }
  });

  // Delete render preset
  app.delete("/api/render-presets/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const preset = await storage.getRenderPreset(req.params.id);
      
      if (!preset) {
        return res.status(404).json({ message: "Preset not found" });
      }
      
      // Check ownership
      if (preset.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteRenderPreset(req.params.id);
      res.json({ message: "Preset deleted" });
    } catch (error) {
      console.error("Failed to delete render preset:", error);
      res.status(500).json({ message: "Failed to delete render preset" });
    }
  });

  // ========= CAPTION/SUBTITLE API ENDPOINTS =========
  
  // Get all captions for a project
  app.get("/api/projects/:id/captions", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const projectId = req.params.id;
      
      // Verify project ownership
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const captions = await storage.getCaptionsByProjectId(projectId);
      res.json(captions);
    } catch (error) {
      console.error("Failed to get project captions:", error);
      res.status(500).json({ message: "Failed to get captions" });
    }
  });

  // Generate captions from TTS job
  app.post("/api/projects/:id/captions/generate", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const projectId = req.params.id;
      
      // Verify project ownership
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const { ttsJobId, settings } = req.body;
      
      if (!ttsJobId) {
        return res.status(400).json({ message: "TTS job ID is required" });
      }

      // Get TTS job
      const ttsJob = await storage.getTtsJob(ttsJobId);
      if (!ttsJob) {
        return res.status(404).json({ message: "TTS job not found" });
      }
      
      if (ttsJob.userId !== userId) {
        return res.status(403).json({ message: "Access denied to TTS job" });
      }

      if (ttsJob.status !== 'completed') {
        return res.status(400).json({ message: "TTS job must be completed first" });
      }

      // Generate captions
      const caption = await captionService.generateFromTtsJob(ttsJob, userId, settings || {});
      res.status(201).json(caption);

    } catch (error) {
      console.error("Failed to generate captions:", error);
      res.status(500).json({ message: "Failed to generate captions", error: (error as Error).message });
    }
  });

  // Generate captions from text
  app.post("/api/projects/:id/captions/from-text", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const projectId = req.params.id;
      
      // Verify project ownership
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      if (project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const { text, settings } = req.body;
      
      if (!text || typeof text !== 'string' || text.trim().length === 0) {
        return res.status(400).json({ message: "Text content is required" });
      }

      // Generate captions from text
      const caption = await captionService.generateFromText(text, userId, projectId, settings || {});
      res.status(201).json(caption);

    } catch (error) {
      console.error("Failed to generate captions from text:", error);
      res.status(500).json({ message: "Failed to generate captions", error: (error as Error).message });
    }
  });

  // Get specific caption with segments
  app.get("/api/captions/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const captionId = req.params.id;
      
      const caption = await storage.getCaption(captionId);
      if (!caption) {
        return res.status(404).json({ message: "Caption not found" });
      }

      // Check ownership through project
      const project = await storage.getProject(caption.projectId);
      if (!project || project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      // Get segments
      const segments = await storage.getCaptionSegmentsByCaptionId(captionId);
      
      res.json({
        ...caption,
        segments
      });
    } catch (error) {
      console.error("Failed to get caption:", error);
      res.status(500).json({ message: "Failed to get caption" });
    }
  });

  // Download caption file (SRT)
  app.get("/api/captions/:id/download", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const captionId = req.params.id;
      
      const caption = await storage.getCaption(captionId);
      if (!caption) {
        return res.status(404).json({ message: "Caption not found" });
      }

      // Check ownership through project
      const project = await storage.getProject(caption.projectId);
      if (!project || project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      // Download the file
      const downloadInfo = await captionService.downloadCaption(captionId);
      
      res.setHeader('Content-Disposition', `attachment; filename="${downloadInfo.filename}"`);
      res.setHeader('Content-Type', 'text/plain');
      
      const fileStream = fs.createReadStream(downloadInfo.filePath);
      fileStream.pipe(res);

    } catch (error) {
      console.error("Failed to download caption:", error);
      res.status(500).json({ message: "Failed to download caption", error: (error as Error).message });
    }
  });

  // Update caption metadata
  app.put("/api/captions/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const captionId = req.params.id;
      
      const caption = await storage.getCaption(captionId);
      if (!caption) {
        return res.status(404).json({ message: "Caption not found" });
      }

      // Check ownership through project
      const project = await storage.getProject(caption.projectId);
      if (!project || project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const updates = updateCaptionSchema.parse(req.body);
      updates.lastModifiedById = userId;
      
      const updatedCaption = await storage.updateCaption(captionId, updates);
      res.json(updatedCaption);

    } catch (error: any) {
      console.error("Failed to update caption:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid caption data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update caption" });
    }
  });

  // Update caption segments
  app.put("/api/captions/:id/segments", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const captionId = req.params.id;
      
      const caption = await storage.getCaption(captionId);
      if (!caption) {
        return res.status(404).json({ message: "Caption not found" });
      }

      // Check ownership through project
      const project = await storage.getProject(caption.projectId);
      if (!project || project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const { segments } = req.body;
      
      if (!Array.isArray(segments)) {
        return res.status(400).json({ message: "Segments must be an array" });
      }

      // Validate each segment
      const validatedSegments = segments.map(segment => updateCaptionSegmentSchema.parse(segment));
      
      // Update segments and regenerate file
      await captionService.updateCaptionSegments(captionId, validatedSegments);
      
      // Return updated caption with segments
      const updatedCaption = await storage.getCaption(captionId);
      const updatedSegments = await storage.getCaptionSegmentsByCaptionId(captionId);
      
      res.json({
        ...updatedCaption,
        segments: updatedSegments
      });

    } catch (error: any) {
      console.error("Failed to update caption segments:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid segment data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update segments" });
    }
  });

  // Delete caption
  app.delete("/api/captions/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const captionId = req.params.id;
      
      const caption = await storage.getCaption(captionId);
      if (!caption) {
        return res.status(404).json({ message: "Caption not found" });
      }

      // Check ownership through project
      const project = await storage.getProject(caption.projectId);
      if (!project || project.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      await captionService.deleteCaption(captionId);
      res.json({ message: "Caption deleted successfully" });

    } catch (error) {
      console.error("Failed to delete caption:", error);
      res.status(500).json({ message: "Failed to delete caption" });
    }
  });

  // Get caption job status
  app.get("/api/caption-jobs/:id", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const jobId = req.params.id;
      
      const job = await storage.getCaptionJob(jobId);
      if (!job) {
        return res.status(404).json({ message: "Caption job not found" });
      }

      if (job.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      res.json(job);
    } catch (error) {
      console.error("Failed to get caption job:", error);
      res.status(500).json({ message: "Failed to get caption job" });
    }
  });

  // Get user's caption jobs
  app.get("/api/caption-jobs", requireAuth, async (req, res) => {
    try {
      const userId = getCurrentUserId(req)!;
      const { status, limit = 50, offset = 0 } = req.query;
      
      const jobs = await storage.getCaptionJobsByUserId(userId, {
        status: status as string | undefined,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      });
      
      res.json(jobs);
    } catch (error) {
      console.error("Failed to get caption jobs:", error);
      res.status(500).json({ message: "Failed to get caption jobs" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

// Simulate async processing of uploaded PPT file
async function processProjectAsync(projectId: string) {
  try {
    // Get project and user information for notifications
    const project = await storage.getProject(projectId);
    if (!project) {
      console.error(`Project ${projectId} not found for processing`);
      return;
    }

    // Update status to processing and send notification
    await storage.updateProject(projectId, { 
      status: "processing", 
      progress: 10 
    });
    await notificationService.notifyConversionProcessing(project.userId!, projectId);

    // Simulate processing steps with progress updates
    const progressSteps = [25, 50, 75, 95];
    for (const progress of progressSteps) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      await storage.updateProject(projectId, { progress });
      // Send progress notifications at key milestones
      await notificationService.notifyConversionProgress(project.userId!, projectId, progress);
    }

    // Complete processing
    await storage.updateProject(projectId, {
      status: "completed",
      progress: 100,
      videoUrl: `https://example.com/videos/${projectId}.mp4`,
      thumbnailUrl: `https://images.unsplash.com/photo-1611224923853-80b023f02d71?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=225`,
      duration: 154, // 2:34 in seconds
      slideCount: Math.floor(Math.random() * 30) + 10
    });

    // Send completion notification
    await notificationService.notifyConversionCompleted(project.userId!, projectId, project.name!);

  } catch (error) {
    console.error(`Error processing project ${projectId}:`, error);
    
    // Get project info for error notification
    const project = await storage.getProject(projectId);
    if (project) {
      await storage.updateProject(projectId, {
        status: "failed",
        errorMessage: "Conversion failed: Unable to process file"
      });
      
      // Send failure notification
      await notificationService.notifyConversionFailed(
        project.userId!, 
        projectId, 
        "Unable to process the uploaded file. Please check the file format and try again."
      );
    }
  }
}
