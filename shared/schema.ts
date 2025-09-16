import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, json, boolean } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  name: text("name").notNull(),
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size").notNull(),
  slideCount: integer("slide_count"),
  status: text("status").notNull().default("pending"), // pending, processing, completed, failed
  progress: integer("progress").default(0),
  errorMessage: text("error_message"),
  videoUrl: text("video_url"),
  thumbnailUrl: text("thumbnail_url"),
  duration: integer("duration"), // in seconds
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const apiConfigs = pgTable("api_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  endpointUrl: text("endpoint_url").notNull(),
  apiKey: text("api_key"),
  headers: json("headers").$type<Record<string, string>>(),
  isActive: text("is_active").default("true"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertProjectSchema = createInsertSchema(projects).pick({
  name: true,
  fileName: true,
  fileSize: true,
  slideCount: true,
});

export const insertApiConfigSchema = createInsertSchema(apiConfigs).pick({
  endpointUrl: true,
  apiKey: true,
  headers: true,
});

export const updateProjectSchema = createInsertSchema(projects).pick({
  status: true,
  progress: true,
  errorMessage: true,
  videoUrl: true,
  thumbnailUrl: true,
  duration: true,
  slideCount: true,
}).partial();

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;
export type UpdateProject = z.infer<typeof updateProjectSchema>;
export type InsertApiConfig = z.infer<typeof insertApiConfigSchema>;
export type ApiConfig = typeof apiConfigs.$inferSelect;

// Templates table for pre-defined themes
export const templates = pgTable("templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(), // business, education, creative, etc
  thumbnail: text("thumbnail"),
  config: json("config").$type<Record<string, any>>(),
  isPublic: boolean("is_public").default(true),
  createdById: varchar("created_by_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Slides table for advanced editor
export const slides = pgTable("slides", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").references(() => projects.id),
  slideNumber: integer("slide_number").notNull(),
  title: text("title"),
  content: json("content").$type<Record<string, any>>(),
  duration: integer("duration").default(5), // duration in seconds
  transition: text("transition").default("fade"),
  background: json("background").$type<{ type: string; value: string }>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Slide elements for characters and effects
export const slideElements = pgTable("slide_elements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  slideId: varchar("slide_id").references(() => slides.id),
  type: text("type").notNull(), // character, text, image, effect, animation
  content: json("content").$type<Record<string, any>>(),
  position: json("position").$type<{ x: number; y: number; width: number; height: number }>(),
  animation: json("animation").$type<{ type: string; duration: number; delay: number }>(),
  zIndex: integer("z_index").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Collaborations for real-time editing
export const collaborations = pgTable("collaborations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").references(() => projects.id),
  userId: varchar("user_id").references(() => users.id),
  role: text("role").notNull().default("editor"), // owner, editor, viewer
  permissions: json("permissions").$type<string[]>(),
  lastActivity: timestamp("last_activity").defaultNow(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Notifications for push notifications
export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  projectId: varchar("project_id").references(() => projects.id),
  type: text("type").notNull(), // conversion_complete, conversion_failed, collaboration_invite
  title: text("title").notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false),
  data: json("data").$type<Record<string, any>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Export configurations for multiple formats
export const exportConfigs = pgTable("export_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").references(() => projects.id),
  format: text("format").notNull(), // mp4, mov, avi, webm
  quality: text("quality").notNull(), // 720p, 1080p, 4k
  frameRate: integer("frame_rate").default(30),
  bitrate: integer("bitrate"),
  customSettings: json("custom_settings").$type<Record<string, any>>(),
  status: text("status").default("pending"), // pending, processing, completed, failed
  outputUrl: text("output_url"),
  fileSize: integer("file_size"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  apiConfigs: many(apiConfigs),
  templates: many(templates),
  collaborations: many(collaborations),
  notifications: many(notifications),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
  slides: many(slides),
  collaborations: many(collaborations),
  notifications: many(notifications),
  exportConfigs: many(exportConfigs),
}));

export const slidesRelations = relations(slides, ({ one, many }) => ({
  project: one(projects, {
    fields: [slides.projectId],
    references: [projects.id],
  }),
  elements: many(slideElements),
}));

export const slideElementsRelations = relations(slideElements, ({ one }) => ({
  slide: one(slides, {
    fields: [slideElements.slideId],
    references: [slides.id],
  }),
}));

export const templatesRelations = relations(templates, ({ one }) => ({
  createdBy: one(users, {
    fields: [templates.createdById],
    references: [users.id],
  }),
}));

export const collaborationsRelations = relations(collaborations, ({ one }) => ({
  project: one(projects, {
    fields: [collaborations.projectId],
    references: [projects.id],
  }),
  user: one(users, {
    fields: [collaborations.userId],
    references: [users.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
  project: one(projects, {
    fields: [notifications.projectId],
    references: [projects.id],
  }),
}));

export const exportConfigsRelations = relations(exportConfigs, ({ one }) => ({
  project: one(projects, {
    fields: [exportConfigs.projectId],
    references: [projects.id],
  }),
}));

// Template schemas
export const insertTemplateSchema = createInsertSchema(templates).pick({
  name: true,
  description: true,
  category: true,
  thumbnail: true,
  config: true,
  isPublic: true,
});

export const updateTemplateSchema = createInsertSchema(templates).pick({
  name: true,
  description: true,
  category: true,
  thumbnail: true,
  config: true,
  isPublic: true,
}).partial();

// Template types
export type InsertTemplate = z.infer<typeof insertTemplateSchema>;
export type Template = typeof templates.$inferSelect;
export type UpdateTemplate = z.infer<typeof updateTemplateSchema>;

// Insert schemas for extended models

export const insertSlideSchema = createInsertSchema(slides).pick({
  slideNumber: true,
  title: true,
  content: true,
  duration: true,
  transition: true,
  background: true,
});

export const insertSlideElementSchema = createInsertSchema(slideElements).pick({
  type: true,
  content: true,
  position: true,
  animation: true,
  zIndex: true,
});

export const insertCollaborationSchema = createInsertSchema(collaborations).pick({
  projectId: true,
  userId: true,
  role: true,
  permissions: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).pick({
  type: true,
  title: true,
  message: true,
  data: true,
});

export const insertExportConfigSchema = createInsertSchema(exportConfigs).pick({
  format: true,
  quality: true,
  frameRate: true,
  bitrate: true,
  customSettings: true,
});

// Type exports
export type Slide = typeof slides.$inferSelect;
export type InsertSlide = z.infer<typeof insertSlideSchema>;
export type SlideElement = typeof slideElements.$inferSelect;
export type InsertSlideElement = z.infer<typeof insertSlideElementSchema>;
export type Collaboration = typeof collaborations.$inferSelect;
export type InsertCollaboration = z.infer<typeof insertCollaborationSchema>;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type ExportConfig = typeof exportConfigs.$inferSelect;
export type InsertExportConfig = z.infer<typeof insertExportConfigSchema>;
