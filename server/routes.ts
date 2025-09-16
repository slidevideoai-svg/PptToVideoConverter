import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertProjectSchema, updateProjectSchema, insertApiConfigSchema, insertUserSchema, insertTemplateSchema, updateTemplateSchema, insertSlideSchema, insertSlideElementSchema } from "@shared/schema";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";
import bcrypt from "bcrypt";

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
      if (!req.file) {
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

  const httpServer = createServer(app);
  return httpServer;
}

// Simulate async processing of uploaded PPT file
async function processProjectAsync(projectId: string) {
  try {
    // Update status to processing
    await storage.updateProject(projectId, { 
      status: "processing", 
      progress: 10 
    });

    // Simulate processing steps with progress updates
    const progressSteps = [20, 35, 50, 65, 80, 95];
    for (const progress of progressSteps) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      await storage.updateProject(projectId, { progress });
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

  } catch (error) {
    await storage.updateProject(projectId, {
      status: "failed",
      errorMessage: "Conversion failed: Unable to process file"
    });
  }
}
