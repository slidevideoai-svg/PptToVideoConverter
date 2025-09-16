import { type User, type InsertUser, type Project, type InsertProject, type UpdateProject, type ApiConfig, type InsertApiConfig } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getProject(id: string): Promise<Project | undefined>;
  getProjectsByUserId(userId: string): Promise<Project[]>;
  createProject(project: InsertProject & { userId: string }): Promise<Project>;
  updateProject(id: string, updates: UpdateProject): Promise<Project | undefined>;
  deleteProject(id: string): Promise<boolean>;
  
  getApiConfig(userId: string): Promise<ApiConfig | undefined>;
  createOrUpdateApiConfig(config: InsertApiConfig & { userId: string }): Promise<ApiConfig>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private projects: Map<string, Project>;
  private apiConfigs: Map<string, ApiConfig>;

  constructor() {
    this.users = new Map();
    this.projects = new Map();
    this.apiConfigs = new Map();
    
    // Create a default user for demo purposes
    const defaultUser: User = {
      id: "default-user",
      username: "demo",
      password: "demo123"
    };
    this.users.set(defaultUser.id, defaultUser);
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getProject(id: string): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async getProjectsByUserId(userId: string): Promise<Project[]> {
    return Array.from(this.projects.values()).filter(
      (project) => project.userId === userId,
    );
  }

  async createProject(projectData: InsertProject & { userId: string }): Promise<Project> {
    const id = randomUUID();
    const now = new Date();
    const project: Project = {
      ...projectData,
      id,
      status: "pending",
      progress: 0,
      slideCount: null,
      errorMessage: null,
      videoUrl: null,
      thumbnailUrl: null,
      duration: null,
      createdAt: now,
      updatedAt: now,
    };
    this.projects.set(id, project);
    return project;
  }

  async updateProject(id: string, updates: UpdateProject): Promise<Project | undefined> {
    const project = this.projects.get(id);
    if (!project) return undefined;
    
    const updatedProject = {
      ...project,
      ...updates,
      updatedAt: new Date(),
    };
    this.projects.set(id, updatedProject);
    return updatedProject;
  }

  async deleteProject(id: string): Promise<boolean> {
    return this.projects.delete(id);
  }

  async getApiConfig(userId: string): Promise<ApiConfig | undefined> {
    return Array.from(this.apiConfigs.values()).find(
      (config) => config.userId === userId,
    );
  }

  async createOrUpdateApiConfig(configData: InsertApiConfig & { userId: string }): Promise<ApiConfig> {
    const existing = await this.getApiConfig(configData.userId);
    
    if (existing) {
      const updated: ApiConfig = {
        ...existing,
        ...configData,
      };
      this.apiConfigs.set(existing.id, updated);
      return updated;
    }
    
    const id = randomUUID();
    const config: ApiConfig = {
      ...configData,
      id,
      isActive: "true",
      createdAt: new Date(),
      headers: configData.headers || null,
      apiKey: configData.apiKey || null,
    };
    this.apiConfigs.set(id, config);
    return config;
  }
}

export const storage = new MemStorage();
