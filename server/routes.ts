import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertProjectSchema, updateProjectSchema, insertApiConfigSchema } from "@shared/schema";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";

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

// Mock current user for demo purposes
const CURRENT_USER_ID = "default-user";

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Get all projects for current user
  app.get("/api/projects", async (req, res) => {
    try {
      const projects = await storage.getProjectsByUserId(CURRENT_USER_ID);
      res.json(projects);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  // Get single project
  app.get("/api/projects/:id", async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  // Create new project with file upload
  app.post("/api/projects", upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const { name } = req.body;
      if (!name) {
        return res.status(400).json({ message: "Project name is required" });
      }

      const projectData = {
        name,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        userId: CURRENT_USER_ID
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
  app.put("/api/projects/:id", async (req, res) => {
    try {
      const updates = updateProjectSchema.parse(req.body);
      const project = await storage.updateProject(req.params.id, updates);
      
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      res.json(project);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update project" });
    }
  });

  // Delete project
  app.delete("/api/projects/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteProject(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Project not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // Get API configuration
  app.get("/api/config", async (req, res) => {
    try {
      const config = await storage.getApiConfig(CURRENT_USER_ID);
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
  app.post("/api/config", async (req, res) => {
    try {
      const configData = insertApiConfigSchema.parse(req.body);
      const config = await storage.createOrUpdateApiConfig({
        ...configData,
        userId: CURRENT_USER_ID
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
  app.post("/api/config/test", async (req, res) => {
    try {
      const config = await storage.getApiConfig(CURRENT_USER_ID);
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
