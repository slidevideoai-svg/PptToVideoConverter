import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertProjectSchema, updateProjectSchema, insertApiConfigSchema, insertUserSchema, insertTemplateSchema, updateTemplateSchema, insertSlideSchema, insertSlideElementSchema, insertExportConfigSchema } from "@shared/schema";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";
import bcrypt from "bcrypt";
import { notificationService } from "./notification-service";
import { exportService } from "./export-service";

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
