import { type User, type InsertUser, type Project, type InsertProject, type UpdateProject, type ApiConfig, type InsertApiConfig, type Template, type InsertTemplate, type Slide, type InsertSlide, type SlideElement, type InsertSlideElement, type Collaboration, type InsertCollaboration, type Notification, type InsertNotification, type ExportConfig, type InsertExportConfig } from "@shared/schema";
import { users, projects, apiConfigs, templates, slides, slideElements, collaborations, notifications, exportConfigs } from "@shared/schema";
import { db } from "./db";
import { eq, and, sql, desc } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Project operations
  getProject(id: string): Promise<Project | undefined>;
  getProjectsByUserId(userId: string): Promise<Project[]>;
  createProject(project: InsertProject & { userId: string }): Promise<Project>;
  updateProject(id: string, updates: UpdateProject): Promise<Project | undefined>;
  deleteProject(id: string): Promise<boolean>;
  
  // API Config operations
  getApiConfig(userId: string): Promise<ApiConfig | undefined>;
  createOrUpdateApiConfig(config: InsertApiConfig & { userId: string }): Promise<ApiConfig>;
  
  // Template operations
  getTemplates(): Promise<Template[]>;
  getTemplate(id: string): Promise<Template | undefined>;
  createTemplate(template: InsertTemplate & { createdById: string }): Promise<Template>;
  updateTemplate(id: string, updates: Partial<InsertTemplate>): Promise<Template | undefined>;
  deleteTemplate(id: string): Promise<boolean>;
  
  // Slide operations
  getSlidesByProjectId(projectId: string): Promise<Slide[]>;
  getSlide(id: string): Promise<Slide | undefined>;
  createSlide(slide: InsertSlide & { projectId: string }): Promise<Slide>;
  updateSlide(id: string, updates: Partial<InsertSlide>): Promise<Slide | undefined>;
  deleteSlide(id: string): Promise<boolean>;
  
  // Slide Element operations
  getSlideElementsBySlideId(slideId: string): Promise<SlideElement[]>;
  getSlideElement(id: string): Promise<SlideElement | undefined>;
  createSlideElement(element: InsertSlideElement & { slideId: string }): Promise<SlideElement>;
  updateSlideElement(id: string, updates: Partial<InsertSlideElement>): Promise<SlideElement | undefined>;
  deleteSlideElement(id: string): Promise<boolean>;
  
  // Collaboration operations
  getCollaborationsByProjectId(projectId: string): Promise<Collaboration[]>;
  getCollaborationsByUserId(userId: string): Promise<Collaboration[]>;
  createCollaboration(collaboration: InsertCollaboration & { projectId: string; userId: string }): Promise<Collaboration>;
  updateCollaboration(id: string, updates: Partial<InsertCollaboration>): Promise<Collaboration | undefined>;
  deleteCollaboration(id: string): Promise<boolean>;
  
  // Notification operations
  getNotificationsByUserId(userId: string, options?: { limit?: number; offset?: number; unreadOnly?: boolean }): Promise<Notification[]>;
  getUnreadNotificationCount(userId: string): Promise<number>;
  createNotification(notification: InsertNotification & { userId: string; projectId?: string }): Promise<Notification>;
  markNotificationAsRead(id: string): Promise<boolean>;
  markAllNotificationsAsRead(userId: string): Promise<boolean>;
  deleteNotification(id: string): Promise<boolean>;
  
  // Export Config operations
  getExportConfig(id: string): Promise<ExportConfig | undefined>;
  getExportConfigsByProjectId(projectId: string): Promise<ExportConfig[]>;
  getExportConfigsByUserId(userId: string): Promise<ExportConfig[]>;
  getExportConfigsByStatus(status: string): Promise<ExportConfig[]>;
  createExportConfig(config: InsertExportConfig & { projectId: string }): Promise<ExportConfig>;
  updateExportConfig(id: string, updates: Partial<InsertExportConfig & { status: string; outputUrl: string; fileSize: number }>): Promise<ExportConfig | undefined>;
  deleteExportConfig(id: string): Promise<boolean>;
}

// Legacy MemStorage removed - using DatabaseStorage now

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  // Project operations
  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project || undefined;
  }

  async getProjectsByUserId(userId: string): Promise<Project[]> {
    return await db.select().from(projects).where(eq(projects.userId, userId));
  }

  async createProject(projectData: InsertProject & { userId: string }): Promise<Project> {
    const [project] = await db.insert(projects).values(projectData).returning();
    return project;
  }

  async updateProject(id: string, updates: UpdateProject): Promise<Project | undefined> {
    const [project] = await db.update(projects)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return project || undefined;
  }

  async deleteProject(id: string): Promise<boolean> {
    const result = await db.delete(projects).where(eq(projects.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // API Config operations
  async getApiConfig(userId: string): Promise<ApiConfig | undefined> {
    const [config] = await db.select().from(apiConfigs).where(eq(apiConfigs.userId, userId));
    return config || undefined;
  }

  async createOrUpdateApiConfig(configData: InsertApiConfig & { userId: string }): Promise<ApiConfig> {
    const existing = await this.getApiConfig(configData.userId);
    
    if (existing) {
      const [updated] = await db.update(apiConfigs)
        .set(configData)
        .where(eq(apiConfigs.id, existing.id))
        .returning();
      return updated;
    }
    
    const [config] = await db.insert(apiConfigs).values(configData).returning();
    return config;
  }

  // Template operations
  async getTemplates(): Promise<Template[]> {
    return await db.select().from(templates).where(eq(templates.isPublic, true));
  }

  async getTemplate(id: string): Promise<Template | undefined> {
    const [template] = await db.select().from(templates).where(eq(templates.id, id));
    return template || undefined;
  }

  async createTemplate(templateData: InsertTemplate & { createdById: string }): Promise<Template> {
    const [template] = await db.insert(templates).values(templateData).returning();
    return template;
  }

  async updateTemplate(id: string, updates: Partial<InsertTemplate>): Promise<Template | undefined> {
    const [template] = await db.update(templates)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(templates.id, id))
      .returning();
    return template || undefined;
  }

  async deleteTemplate(id: string): Promise<boolean> {
    const result = await db.delete(templates).where(eq(templates.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Slide operations
  async getSlidesByProjectId(projectId: string): Promise<Slide[]> {
    return await db.select().from(slides).where(eq(slides.projectId, projectId));
  }

  async getSlide(id: string): Promise<Slide | undefined> {
    const [slide] = await db.select().from(slides).where(eq(slides.id, id));
    return slide || undefined;
  }

  async createSlide(slideData: InsertSlide & { projectId: string }): Promise<Slide> {
    const [slide] = await db.insert(slides).values(slideData).returning();
    return slide;
  }

  async updateSlide(id: string, updates: Partial<InsertSlide>): Promise<Slide | undefined> {
    const [slide] = await db.update(slides)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(slides.id, id))
      .returning();
    return slide || undefined;
  }

  async deleteSlide(id: string): Promise<boolean> {
    const result = await db.delete(slides).where(eq(slides.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Slide Element operations
  async getSlideElementsBySlideId(slideId: string): Promise<SlideElement[]> {
    return await db.select().from(slideElements).where(eq(slideElements.slideId, slideId));
  }

  async getSlideElement(id: string): Promise<SlideElement | undefined> {
    const [element] = await db.select().from(slideElements).where(eq(slideElements.id, id));
    return element || undefined;
  }

  async createSlideElement(elementData: InsertSlideElement & { slideId: string }): Promise<SlideElement> {
    const [element] = await db.insert(slideElements).values(elementData).returning();
    return element;
  }

  async updateSlideElement(id: string, updates: Partial<InsertSlideElement>): Promise<SlideElement | undefined> {
    const [element] = await db.update(slideElements)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(slideElements.id, id))
      .returning();
    return element || undefined;
  }

  async deleteSlideElement(id: string): Promise<boolean> {
    const result = await db.delete(slideElements).where(eq(slideElements.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Collaboration operations
  async getCollaborationsByProjectId(projectId: string): Promise<Collaboration[]> {
    return await db.select().from(collaborations).where(eq(collaborations.projectId, projectId));
  }

  async getCollaborationsByUserId(userId: string): Promise<Collaboration[]> {
    return await db.select().from(collaborations).where(eq(collaborations.userId, userId));
  }

  async createCollaboration(collaborationData: InsertCollaboration & { projectId: string; userId: string }): Promise<Collaboration> {
    const insertData: any = {
      ...collaborationData,
      permissions: collaborationData.permissions || null
    };
    const [collaboration] = await db.insert(collaborations).values(insertData).returning();
    return collaboration;
  }

  async updateCollaboration(id: string, updates: Partial<InsertCollaboration>): Promise<Collaboration | undefined> {
    const updateData: any = {
      lastActivity: new Date()
    };
    
    if (updates.role !== undefined) updateData.role = updates.role;
    if (updates.permissions !== undefined) updateData.permissions = updates.permissions;
    
    const [collaboration] = await db.update(collaborations)
      .set(updateData)
      .where(eq(collaborations.id, id))
      .returning();
    return collaboration || undefined;
  }

  async deleteCollaboration(id: string): Promise<boolean> {
    const result = await db.delete(collaborations).where(eq(collaborations.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Notification operations
  async getNotificationsByUserId(userId: string, options?: { limit?: number; offset?: number; unreadOnly?: boolean }): Promise<Notification[]> {
    let query = db.select().from(notifications).where(eq(notifications.userId, userId));
    
    if (options?.unreadOnly) {
      query = query.where(eq(notifications.isRead, false));
    }
    
    // Order by creation date descending (newest first)
    query = query.orderBy(desc(notifications.createdAt));
    
    if (options?.limit) {
      query = query.limit(options.limit);
    }
    
    if (options?.offset) {
      query = query.offset(options.offset);
    }
    
    return await query;
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const result = await db.select({ count: sql`count(*)` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return Number(result[0]?.count) || 0;
  }

  async createNotification(notificationData: InsertNotification & { userId: string; projectId?: string }): Promise<Notification> {
    const [notification] = await db.insert(notifications).values(notificationData).returning();
    return notification;
  }

  async markNotificationAsRead(id: string): Promise<boolean> {
    const result = await db.update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async markAllNotificationsAsRead(userId: string): Promise<boolean> {
    const result = await db.update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return (result.rowCount ?? 0) >= 0;
  }

  async deleteNotification(id: string): Promise<boolean> {
    const result = await db.delete(notifications).where(eq(notifications.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Export Config operations
  async getExportConfig(id: string): Promise<ExportConfig | undefined> {
    const [config] = await db.select().from(exportConfigs).where(eq(exportConfigs.id, id));
    return config || undefined;
  }

  async getExportConfigsByProjectId(projectId: string): Promise<ExportConfig[]> {
    return await db.select().from(exportConfigs)
      .where(eq(exportConfigs.projectId, projectId))
      .orderBy(desc(exportConfigs.createdAt));
  }

  async getExportConfigsByUserId(userId: string): Promise<ExportConfig[]> {
    return await db.select({
      id: exportConfigs.id,
      projectId: exportConfigs.projectId,
      format: exportConfigs.format,
      quality: exportConfigs.quality,
      frameRate: exportConfigs.frameRate,
      bitrate: exportConfigs.bitrate,
      customSettings: exportConfigs.customSettings,
      status: exportConfigs.status,
      outputUrl: exportConfigs.outputUrl,
      fileSize: exportConfigs.fileSize,
      createdAt: exportConfigs.createdAt,
      updatedAt: exportConfigs.updatedAt,
      projectName: projects.name
    })
    .from(exportConfigs)
    .leftJoin(projects, eq(exportConfigs.projectId, projects.id))
    .where(eq(projects.userId, userId))
    .orderBy(desc(exportConfigs.createdAt));
  }

  async getExportConfigsByStatus(status: string): Promise<ExportConfig[]> {
    return await db.select().from(exportConfigs)
      .where(eq(exportConfigs.status, status))
      .orderBy(exportConfigs.createdAt);
  }

  async createExportConfig(configData: InsertExportConfig & { projectId: string }): Promise<ExportConfig> {
    const [config] = await db.insert(exportConfigs).values(configData).returning();
    return config;
  }

  async updateExportConfig(id: string, updates: Partial<InsertExportConfig & { status: string; outputUrl: string; fileSize: number }>): Promise<ExportConfig | undefined> {
    const [config] = await db.update(exportConfigs)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(exportConfigs.id, id))
      .returning();
    return config || undefined;
  }

  async deleteExportConfig(id: string): Promise<boolean> {
    const result = await db.delete(exportConfigs).where(eq(exportConfigs.id, id));
    return (result.rowCount ?? 0) > 0;
  }
}

// Initialize storage with database but create a default user for backwards compatibility
export const storage = new DatabaseStorage();

// Initialize default user if not exists
async function initializeDefaultUser() {
  try {
    const existingUser = await storage.getUserByUsername('demo');
    if (!existingUser) {
      await storage.createUser({ username: 'demo', password: 'demo123' });
    }
  } catch (error) {
    console.log('Default user initialization will be handled after database migration');
  }
}

initializeDefaultUser();
