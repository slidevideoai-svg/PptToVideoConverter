import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, json, boolean, decimal, real } from "drizzle-orm/pg-core";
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

// ========= TEXT-TO-SPEECH SYSTEM SCHEMA =========

// ElevenLabs Voices - Available voices from ElevenLabs API
export const ttsVoices = pgTable("tts_voices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  voiceId: text("voice_id").notNull().unique(), // ElevenLabs voice ID
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(), // male, female, child, elderly, etc.
  language: text("language").notNull().default("en"),
  accent: text("accent"), // american, british, australian, etc.
  age: text("age"), // young, middle-aged, elderly
  gender: text("gender"), // male, female, neutral
  useCase: text("use_case"), // narration, conversation, entertainment
  previewUrl: text("preview_url"), // sample audio URL
  settings: json("settings").$type<{
    stability?: number;
    similarity_boost?: number;
    style?: number;
    use_speaker_boost?: boolean;
  }>(),
  isActive: boolean("is_active").default(true),
  isPremium: boolean("is_premium").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// TTS Jobs - Queue system for TTS generation
export const ttsJobs = pgTable("tts_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  projectId: varchar("project_id").references(() => projects.id),
  sceneId: varchar("scene_id").references(() => scenes.id),
  
  // TTS Configuration
  text: text("text").notNull(),
  voiceId: text("voice_id").references(() => ttsVoices.voiceId),
  speed: real("speed").default(1.0), // 0.25 - 4.0
  pitch: real("pitch").default(0.0), // -12 to +12 semitones
  volume: real("volume").default(1.0), // 0.0 - 1.0
  
  // ElevenLabs specific settings
  stability: real("stability").default(0.5), // 0.0 - 1.0
  similarityBoost: real("similarity_boost").default(0.75), // 0.0 - 1.0
  style: real("style").default(0.0), // 0.0 - 1.0 (premium voices only)
  useSpeakerBoost: boolean("use_speaker_boost").default(true),
  
  // Job Management
  status: text("status").notNull().default("pending"), // pending, processing, completed, failed, cancelled
  progress: integer("progress").default(0), // 0-100
  priority: text("priority").default("normal"), // urgent, normal, low
  errorMessage: text("error_message"),
  retryCount: integer("retry_count").default(0),
  maxRetries: integer("max_retries").default(3),
  
  // Output
  outputUrl: text("output_url"), // generated audio file URL
  outputSize: integer("output_size"), // file size in bytes
  duration: integer("duration"), // audio duration in seconds
  cacheKey: text("cache_key"), // for cache lookup
  
  // Timeline Integration
  targetTrackNumber: integer("target_track_number"), // which audio track to place in
  targetStartFrame: integer("target_start_frame"), // where to place in timeline
  autoPlace: boolean("auto_place").default(true), // automatically add to timeline
  
  // Metadata
  estimatedCost: decimal("estimated_cost"), // ElevenLabs API cost estimate
  actualCost: decimal("actual_cost"), // actual API cost
  processingTime: integer("processing_time"), // time taken in milliseconds
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

// TTS Cache - Hash-based caching for generated audio
export const ttsCache = pgTable("tts_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Cache Key (hash of text + voice + settings)
  cacheKey: text("cache_key").notNull().unique(),
  textHash: text("text_hash").notNull(), // SHA256 hash of input text
  settingsHash: text("settings_hash").notNull(), // hash of voice + settings
  
  // Original Input
  text: text("text").notNull(),
  voiceId: text("voice_id").references(() => ttsVoices.voiceId),
  speed: real("speed").default(1.0),
  pitch: real("pitch").default(0.0),
  volume: real("volume").default(1.0),
  stability: real("stability").default(0.5),
  similarityBoost: real("similarity_boost").default(0.75),
  style: real("style").default(0.0),
  useSpeakerBoost: boolean("use_speaker_boost").default(true),
  
  // Output Data
  audioUrl: text("audio_url").notNull(), // path to cached audio file
  audioFormat: text("audio_format").notNull().default("mp3"),
  audioSize: integer("audio_size").notNull(), // file size in bytes
  duration: real("duration").notNull(), // audio duration in seconds
  
  // Cache Management
  hitCount: integer("hit_count").default(0), // number of cache hits
  lastAccessedAt: timestamp("last_accessed_at").defaultNow(),
  expiresAt: timestamp("expires_at"), // cache expiration (optional)
  
  // Cost Tracking
  originalCost: decimal("original_cost"), // cost to generate originally
  savedCost: decimal("saved_cost"), // cost saved through caching
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// TTS Configurations - User-specific TTS preferences
export const ttsConfigs = pgTable("tts_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  projectId: varchar("project_id").references(() => projects.id),
  
  // Default Settings
  defaultVoiceId: text("default_voice_id").references(() => ttsVoices.voiceId),
  defaultSpeed: real("default_speed").default(1.0),
  defaultPitch: real("default_pitch").default(0.0),
  defaultVolume: real("default_volume").default(1.0),
  defaultStability: real("default_stability").default(0.5),
  defaultSimilarityBoost: real("default_similarity_boost").default(0.75),
  defaultStyle: real("default_style").default(0.0),
  defaultUseSpeakerBoost: boolean("default_use_speaker_boost").default(true),
  
  // Preferences
  autoPlace: boolean("auto_place").default(true), // auto-add to timeline
  preferredTrackType: text("preferred_track_type").default("narration"),
  fadeIn: integer("fade_in").default(500), // fade in duration in ms
  fadeOut: integer("fade_out").default(500), // fade out duration in ms
  
  // API Preferences
  preferredModel: text("preferred_model").default("eleven_monolingual_v1"),
  maxRetries: integer("max_retries").default(3),
  cacheEnabled: boolean("cache_enabled").default(true),
  
  // Cost Management
  monthlyBudget: decimal("monthly_budget"), // optional spending limit
  currentMonthSpent: decimal("current_month_spent").default(0),
  budgetAlerts: boolean("budget_alerts").default(false),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ========= VIDEO EDITOR SCENE GRAPH SCHEMA =========

// Timeline Schema - Main timeline configuration for video projects
export const timelines = pgTable("timelines", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").references(() => projects.id),
  fps: integer("fps").notNull().default(30), // frames per second
  duration: integer("duration").notNull().default(60), // total duration in seconds
  totalFrames: integer("total_frames").notNull(), // calculated total frames
  width: integer("width").notNull().default(1920), // canvas width
  height: integer("height").notNull().default(1080), // canvas height
  backgroundColor: text("background_color").default("#000000"),
  snapToGrid: boolean("snap_to_grid").default(true),
  gridSize: integer("grid_size").default(10),
  playhead: integer("playhead").default(0), // current playhead position in frames
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Scenes Schema - Individual scenes within a timeline
export const scenes = pgTable("scenes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  timelineId: varchar("timeline_id").references(() => timelines.id),
  name: text("name").notNull(),
  description: text("description"),
  sceneNumber: integer("scene_number").notNull(),
  startFrame: integer("start_frame").notNull().default(0),
  endFrame: integer("end_frame").notNull(),
  duration: integer("duration").notNull(), // duration in frames
  isVisible: boolean("is_visible").default(true),
  isLocked: boolean("is_locked").default(false),
  thumbnailUrl: text("thumbnail_url"),
  metadata: json("metadata").$type<Record<string, any>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Layers Schema - Hierarchical layers for organizing elements
export const layers = pgTable("layers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sceneId: varchar("scene_id").references(() => scenes.id),
  parentLayerId: varchar("parent_layer_id").references(() => layers.id), // for nested layers
  name: text("name").notNull(),
  layerType: text("layer_type").notNull(), // group, video, audio, text, image, shape, effect
  layerNumber: integer("layer_number").notNull(), // stacking order
  zIndex: integer("z_index").default(0),
  isVisible: boolean("is_visible").default(true),
  isLocked: boolean("is_locked").default(false),
  isMuted: boolean("is_muted").default(false), // for audio layers
  opacity: real("opacity").default(1.0), // 0.0 to 1.0
  blendMode: text("blend_mode").default("normal"), // normal, multiply, screen, overlay, etc.
  transform: json("transform").$type<{
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    rotation: number;
    skewX: number;
    skewY: number;
  }>().default({
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    skewX: 0,
    skewY: 0
  }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Visual Elements Schema - Individual visual elements in layers
export const visualElements = pgTable("visual_elements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  layerId: varchar("layer_id").references(() => layers.id),
  elementType: text("element_type").notNull(), // text, image, shape, video, effect, mask
  name: text("name").notNull(),
  startFrame: integer("start_frame").notNull().default(0),
  endFrame: integer("end_frame").notNull(),
  duration: integer("duration").notNull(), // duration in frames
  
  // Content configuration based on element type
  content: json("content").$type<{
    // For text elements
    text?: string;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: string;
    fontStyle?: string;
    textAlign?: string;
    lineHeight?: number;
    letterSpacing?: number;
    
    // For image/video elements
    sourceUrl?: string;
    sourceType?: string; // image, video, upload
    cropRect?: { x: number; y: number; width: number; height: number };
    
    // For shape elements
    shapeType?: string; // rectangle, circle, polygon, path
    points?: Array<{ x: number; y: number }>;
    
    // For effect elements
    effectType?: string;
    effectParams?: Record<string, any>;
  }>(),
  
  // Visual properties (animatable)
  style: json("style").$type<{
    x: number;
    y: number;
    width: number;
    height: number;
    opacity: number;
    rotation: number;
    scaleX: number;
    scaleY: number;
    skewX: number;
    skewY: number;
    
    // Color and appearance
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    borderRadius?: number;
    
    // Shadow and effects
    shadowColor?: string;
    shadowBlur?: number;
    shadowOffsetX?: number;
    shadowOffsetY?: number;
    
    // Filters
    blur?: number;
    brightness?: number;
    contrast?: number;
    saturation?: number;
    hue?: number;
  }>(),
  
  isVisible: boolean("is_visible").default(true),
  isLocked: boolean("is_locked").default(false),
  zIndex: integer("z_index").default(0),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Audio Tracks Schema - Multiple audio tracks for music, narration, effects
export const audioTracks = pgTable("audio_tracks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sceneId: varchar("scene_id").references(() => scenes.id),
  name: text("name").notNull(),
  trackType: text("track_type").notNull(), // music, narration, sfx, ambient
  trackNumber: integer("track_number").notNull(), // track order
  
  sourceUrl: text("source_url").notNull(),
  sourceType: text("source_type").notNull(), // upload, library, tts
  duration: integer("duration").notNull(), // duration in frames
  
  startFrame: integer("start_frame").notNull().default(0),
  endFrame: integer("end_frame").notNull(),
  
  // Audio properties (animatable)
  volume: real("volume").default(1.0), // 0.0 to 1.0
  pan: real("pan").default(0.0), // -1.0 (left) to 1.0 (right)
  pitch: real("pitch").default(1.0), // playback speed multiplier
  
  // Effects and filters
  effects: json("effects").$type<Array<{
    type: string;
    params: Record<string, any>;
  }>>().default([]),
  
  // Fade configuration
  fadeIn: integer("fade_in").default(0), // fade in duration in frames
  fadeOut: integer("fade_out").default(0), // fade out duration in frames
  
  isVisible: boolean("is_visible").default(true),
  isLocked: boolean("is_locked").default(false),
  isMuted: boolean("is_muted").default(false),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Keyframes Schema - Animation keyframes for all animatable properties
export const keyframes = pgTable("keyframes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Reference to element (visual or audio)
  visualElementId: varchar("visual_element_id").references(() => visualElements.id),
  audioTrackId: varchar("audio_track_id").references(() => audioTracks.id),
  layerId: varchar("layer_id").references(() => layers.id), // for layer-level animations
  
  frame: integer("frame").notNull(), // frame number when this keyframe occurs
  property: text("property").notNull(), // property being animated (x, y, opacity, etc.)
  value: json("value").notNull(), // the value at this keyframe (can be number, string, object)
  
  // Animation curve configuration
  easing: text("easing").default("linear"), // linear, ease-in, ease-out, ease-in-out, cubic-bezier
  tension: real("tension").default(0.0), // for spline interpolation
  bias: real("bias").default(0.0), // for spline interpolation
  continuity: real("continuity").default(0.0), // for spline interpolation
  
  // Bezier control points for custom curves
  controlPointIn: json("control_point_in").$type<{ x: number; y: number }>(),
  controlPointOut: json("control_point_out").$type<{ x: number; y: number }>(),
  
  // Metadata
  isSelected: boolean("is_selected").default(false),
  metadata: json("metadata").$type<Record<string, any>>(),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Animation Curves Schema - Predefined animation curves and presets
export const animationCurves = pgTable("animation_curves", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  curveType: text("curve_type").notNull(), // bezier, spring, bounce, elastic
  
  // Curve definition
  curveData: json("curve_data").$type<{
    points: Array<{ x: number; y: number }>;
    controlPoints?: Array<{ x: number; y: number }>;
    parameters?: Record<string, number>;
  }>(),
  
  isBuiltIn: boolean("is_built_in").default(false),
  createdById: varchar("created_by_id").references(() => users.id),
  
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
  animationCurves: many(animationCurves),
  ttsJobs: many(ttsJobs),
  ttsConfigs: many(ttsConfigs),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
  slides: many(slides),
  timelines: many(timelines),
  collaborations: many(collaborations),
  notifications: many(notifications),
  exportConfigs: many(exportConfigs),
  ttsJobs: many(ttsJobs),
  ttsConfigs: many(ttsConfigs),
}));

// New Video Editor Relations
export const timelinesRelations = relations(timelines, ({ one, many }) => ({
  project: one(projects, {
    fields: [timelines.projectId],
    references: [projects.id],
  }),
  scenes: many(scenes),
}));

export const scenesRelations = relations(scenes, ({ one, many }) => ({
  timeline: one(timelines, {
    fields: [scenes.timelineId],
    references: [timelines.id],
  }),
  layers: many(layers),
  audioTracks: many(audioTracks),
  ttsJobs: many(ttsJobs),
}));

export const layersRelations = relations(layers, ({ one, many }) => ({
  scene: one(scenes, {
    fields: [layers.sceneId],
    references: [scenes.id],
  }),
  parentLayer: one(layers, {
    fields: [layers.parentLayerId],
    references: [layers.id],
  }),
  childLayers: many(layers),
  visualElements: many(visualElements),
  keyframes: many(keyframes),
}));

export const visualElementsRelations = relations(visualElements, ({ one, many }) => ({
  layer: one(layers, {
    fields: [visualElements.layerId],
    references: [layers.id],
  }),
  keyframes: many(keyframes),
}));

export const audioTracksRelations = relations(audioTracks, ({ one, many }) => ({
  scene: one(scenes, {
    fields: [audioTracks.sceneId],
    references: [scenes.id],
  }),
  keyframes: many(keyframes),
}));

export const keyframesRelations = relations(keyframes, ({ one }) => ({
  visualElement: one(visualElements, {
    fields: [keyframes.visualElementId],
    references: [visualElements.id],
  }),
  audioTrack: one(audioTracks, {
    fields: [keyframes.audioTrackId],
    references: [audioTracks.id],
  }),
  layer: one(layers, {
    fields: [keyframes.layerId],
    references: [layers.id],
  }),
}));

export const animationCurvesRelations = relations(animationCurves, ({ one }) => ({
  createdBy: one(users, {
    fields: [animationCurves.createdById],
    references: [users.id],
  }),
}));

// TTS Relations
export const ttsVoicesRelations = relations(ttsVoices, ({ many }) => ({
  ttsJobs: many(ttsJobs),
  ttsCache: many(ttsCache),
  ttsConfigs: many(ttsConfigs),
}));

export const ttsJobsRelations = relations(ttsJobs, ({ one }) => ({
  user: one(users, {
    fields: [ttsJobs.userId],
    references: [users.id],
  }),
  project: one(projects, {
    fields: [ttsJobs.projectId],
    references: [projects.id],
  }),
  scene: one(scenes, {
    fields: [ttsJobs.sceneId],
    references: [scenes.id],
  }),
  voice: one(ttsVoices, {
    fields: [ttsJobs.voiceId],
    references: [ttsVoices.voiceId],
  }),
}));

export const ttsCacheRelations = relations(ttsCache, ({ one }) => ({
  voice: one(ttsVoices, {
    fields: [ttsCache.voiceId],
    references: [ttsVoices.voiceId],
  }),
}));

export const ttsConfigsRelations = relations(ttsConfigs, ({ one }) => ({
  user: one(users, {
    fields: [ttsConfigs.userId],
    references: [users.id],
  }),
  project: one(projects, {
    fields: [ttsConfigs.projectId],
    references: [projects.id],
  }),
  defaultVoice: one(ttsVoices, {
    fields: [ttsConfigs.defaultVoiceId],
    references: [ttsVoices.voiceId],
  }),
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

// ========= VIDEO EDITOR ZOD SCHEMAS =========

// Timeline schemas
export const insertTimelineSchema = createInsertSchema(timelines).pick({
  fps: true,
  duration: true,
  totalFrames: true,
  width: true,
  height: true,
  backgroundColor: true,
  snapToGrid: true,
  gridSize: true,
  playhead: true,
});

export const updateTimelineSchema = createInsertSchema(timelines).pick({
  fps: true,
  duration: true,
  totalFrames: true,
  width: true,
  height: true,
  backgroundColor: true,
  snapToGrid: true,
  gridSize: true,
  playhead: true,
}).partial();

// Scene schemas
export const insertSceneSchema = createInsertSchema(scenes).pick({
  name: true,
  description: true,
  sceneNumber: true,
  startFrame: true,
  endFrame: true,
  duration: true,
  isVisible: true,
  isLocked: true,
  thumbnailUrl: true,
  metadata: true,
});

export const updateSceneSchema = createInsertSchema(scenes).pick({
  name: true,
  description: true,
  sceneNumber: true,
  startFrame: true,
  endFrame: true,
  duration: true,
  isVisible: true,
  isLocked: true,
  thumbnailUrl: true,
  metadata: true,
}).partial();

// Layer schemas
export const insertLayerSchema = createInsertSchema(layers).pick({
  parentLayerId: true,
  name: true,
  layerType: true,
  layerNumber: true,
  zIndex: true,
  isVisible: true,
  isLocked: true,
  isMuted: true,
  opacity: true,
  blendMode: true,
  transform: true,
});

export const updateLayerSchema = createInsertSchema(layers).pick({
  parentLayerId: true,
  name: true,
  layerType: true,
  layerNumber: true,
  zIndex: true,
  isVisible: true,
  isLocked: true,
  isMuted: true,
  opacity: true,
  blendMode: true,
  transform: true,
}).partial();

// Visual Element schemas
export const insertVisualElementSchema = createInsertSchema(visualElements).pick({
  elementType: true,
  name: true,
  startFrame: true,
  endFrame: true,
  duration: true,
  content: true,
  style: true,
  isVisible: true,
  isLocked: true,
  zIndex: true,
});

export const updateVisualElementSchema = createInsertSchema(visualElements).pick({
  elementType: true,
  name: true,
  startFrame: true,
  endFrame: true,
  duration: true,
  content: true,
  style: true,
  isVisible: true,
  isLocked: true,
  zIndex: true,
}).partial();

// Audio Track schemas
export const insertAudioTrackSchema = createInsertSchema(audioTracks).pick({
  name: true,
  trackType: true,
  trackNumber: true,
  sourceUrl: true,
  sourceType: true,
  duration: true,
  startFrame: true,
  endFrame: true,
  volume: true,
  pan: true,
  pitch: true,
  effects: true,
  fadeIn: true,
  fadeOut: true,
  isVisible: true,
  isLocked: true,
  isMuted: true,
});

export const updateAudioTrackSchema = createInsertSchema(audioTracks).pick({
  name: true,
  trackType: true,
  trackNumber: true,
  sourceUrl: true,
  sourceType: true,
  duration: true,
  startFrame: true,
  endFrame: true,
  volume: true,
  pan: true,
  pitch: true,
  effects: true,
  fadeIn: true,
  fadeOut: true,
  isVisible: true,
  isLocked: true,
  isMuted: true,
}).partial();

// Keyframe schemas
export const insertKeyframeSchema = createInsertSchema(keyframes).pick({
  frame: true,
  property: true,
  value: true,
  easing: true,
  tension: true,
  bias: true,
  continuity: true,
  controlPointIn: true,
  controlPointOut: true,
  isSelected: true,
  metadata: true,
});

export const updateKeyframeSchema = createInsertSchema(keyframes).pick({
  frame: true,
  property: true,
  value: true,
  easing: true,
  tension: true,
  bias: true,
  continuity: true,
  controlPointIn: true,
  controlPointOut: true,
  isSelected: true,
  metadata: true,
}).partial();

// Animation Curve schemas
export const insertAnimationCurveSchema = createInsertSchema(animationCurves).pick({
  name: true,
  description: true,
  curveType: true,
  curveData: true,
  isBuiltIn: true,
});

export const updateAnimationCurveSchema = createInsertSchema(animationCurves).pick({
  name: true,
  description: true,
  curveType: true,
  curveData: true,
  isBuiltIn: true,
}).partial();

// Type exports - Legacy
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

// Type exports - Video Editor
export type Timeline = typeof timelines.$inferSelect;
export type InsertTimeline = z.infer<typeof insertTimelineSchema>;
export type UpdateTimeline = z.infer<typeof updateTimelineSchema>;

export type Scene = typeof scenes.$inferSelect;
export type InsertScene = z.infer<typeof insertSceneSchema>;
export type UpdateScene = z.infer<typeof updateSceneSchema>;

export type Layer = typeof layers.$inferSelect;
export type InsertLayer = z.infer<typeof insertLayerSchema>;
export type UpdateLayer = z.infer<typeof updateLayerSchema>;

export type VisualElement = typeof visualElements.$inferSelect;
export type InsertVisualElement = z.infer<typeof insertVisualElementSchema>;
export type UpdateVisualElement = z.infer<typeof updateVisualElementSchema>;

export type AudioTrack = typeof audioTracks.$inferSelect;
export type InsertAudioTrack = z.infer<typeof insertAudioTrackSchema>;
export type UpdateAudioTrack = z.infer<typeof updateAudioTrackSchema>;

export type Keyframe = typeof keyframes.$inferSelect;
export type InsertKeyframe = z.infer<typeof insertKeyframeSchema>;
export type UpdateKeyframe = z.infer<typeof updateKeyframeSchema>;

export type AnimationCurve = typeof animationCurves.$inferSelect;
export type InsertAnimationCurve = z.infer<typeof insertAnimationCurveSchema>;
export type UpdateAnimationCurve = z.infer<typeof updateAnimationCurveSchema>;

// ========= TTS ZOD SCHEMAS =========

// TTS Voice schemas
export const insertTtsVoiceSchema = createInsertSchema(ttsVoices).pick({
  voiceId: true,
  name: true,
  description: true,
  category: true,
  language: true,
  accent: true,
  age: true,
  gender: true,
  useCase: true,
  previewUrl: true,
  settings: true,
  isActive: true,
  isPremium: true,
});

export const updateTtsVoiceSchema = createInsertSchema(ttsVoices).pick({
  name: true,
  description: true,
  category: true,
  language: true,
  accent: true,
  age: true,
  gender: true,
  useCase: true,
  previewUrl: true,
  settings: true,
  isActive: true,
  isPremium: true,
}).partial();

// TTS Job schemas
export const insertTtsJobSchema = createInsertSchema(ttsJobs).pick({
  text: true,
  voiceId: true,
  speed: true,
  pitch: true,
  volume: true,
  stability: true,
  similarityBoost: true,
  style: true,
  useSpeakerBoost: true,
  priority: true,
  maxRetries: true,
  targetTrackNumber: true,
  targetStartFrame: true,
  autoPlace: true,
});

export const updateTtsJobSchema = createInsertSchema(ttsJobs).pick({
  status: true,
  progress: true,
  errorMessage: true,
  retryCount: true,
  outputUrl: true,
  outputSize: true,
  duration: true,
  cacheKey: true,
  estimatedCost: true,
  actualCost: true,
  processingTime: true,
  completedAt: true,
}).partial();

// TTS Cache schemas  
export const insertTtsCacheSchema = createInsertSchema(ttsCache).pick({
  cacheKey: true,
  textHash: true,
  settingsHash: true,
  text: true,
  voiceId: true,
  speed: true,
  pitch: true,
  volume: true,
  stability: true,
  similarityBoost: true,
  style: true,
  useSpeakerBoost: true,
  audioUrl: true,
  audioFormat: true,
  audioSize: true,
  duration: true,
  originalCost: true,
});

export const updateTtsCacheSchema = createInsertSchema(ttsCache).pick({
  hitCount: true,
  lastAccessedAt: true,
  expiresAt: true,
  savedCost: true,
}).partial();

// TTS Config schemas
export const insertTtsConfigSchema = createInsertSchema(ttsConfigs).pick({
  defaultVoiceId: true,
  defaultSpeed: true,
  defaultPitch: true,
  defaultVolume: true,
  defaultStability: true,
  defaultSimilarityBoost: true,
  defaultStyle: true,
  defaultUseSpeakerBoost: true,
  autoPlace: true,
  preferredTrackType: true,
  fadeIn: true,
  fadeOut: true,
  preferredModel: true,
  maxRetries: true,
  cacheEnabled: true,
  monthlyBudget: true,
  budgetAlerts: true,
});

export const updateTtsConfigSchema = createInsertSchema(ttsConfigs).pick({
  defaultVoiceId: true,
  defaultSpeed: true,
  defaultPitch: true,
  defaultVolume: true,
  defaultStability: true,
  defaultSimilarityBoost: true,
  defaultStyle: true,
  defaultUseSpeakerBoost: true,
  autoPlace: true,
  preferredTrackType: true,
  fadeIn: true,
  fadeOut: true,
  preferredModel: true,
  maxRetries: true,
  cacheEnabled: true,
  monthlyBudget: true,
  currentMonthSpent: true,
  budgetAlerts: true,
}).partial();

// TTS Type exports
export type TtsVoice = typeof ttsVoices.$inferSelect;
export type InsertTtsVoice = z.infer<typeof insertTtsVoiceSchema>;
export type UpdateTtsVoice = z.infer<typeof updateTtsVoiceSchema>;

export type TtsJob = typeof ttsJobs.$inferSelect;
export type InsertTtsJob = z.infer<typeof insertTtsJobSchema>;
export type UpdateTtsJob = z.infer<typeof updateTtsJobSchema>;

export type TtsCache = typeof ttsCache.$inferSelect;
export type InsertTtsCache = z.infer<typeof insertTtsCacheSchema>;
export type UpdateTtsCache = z.infer<typeof updateTtsCacheSchema>;

export type TtsConfig = typeof ttsConfigs.$inferSelect;
export type InsertTtsConfig = z.infer<typeof insertTtsConfigSchema>;
export type UpdateTtsConfig = z.infer<typeof updateTtsConfigSchema>;

// ========= REMOTION VIDEO RENDERING SCHEMA =========

// Render Jobs table for video rendering queue
export const renderJobs = pgTable("render_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  projectId: varchar("project_id").references(() => projects.id),
  timelineId: varchar("timeline_id").references(() => timelines.id),
  
  // Job Configuration
  jobType: text("job_type").notNull().default("full"), // full, preview, section
  priority: integer("priority").notNull().default(0), // 0=normal, 1=high, 2=urgent
  
  // Render Settings
  resolution: text("resolution").notNull().default("1920x1080"), // 1280x720, 1920x1080, 3840x2160
  fps: integer("fps").notNull().default(30), // 24, 30, 60
  format: text("format").notNull().default("mp4"), // mp4, webm, mov
  codec: text("codec").notNull().default("h264"), // h264, h265, vp9
  quality: text("quality").notNull().default("high"), // low, medium, high, ultra
  compressionLevel: integer("compression_level").default(23), // CRF value for h264/h265
  
  // Audio Settings
  audioCodec: text("audio_codec").default("aac"), // aac, mp3, opus
  audioBitrate: integer("audio_bitrate").default(192), // kbps
  audioSampleRate: integer("audio_sample_rate").default(44100), // Hz
  
  // Render Range (optional)
  startFrame: integer("start_frame"),
  endFrame: integer("end_frame"),
  startTime: decimal("start_time"), // in seconds
  endTime: decimal("end_time"), // in seconds
  
  // Job Status
  status: text("status").notNull().default("pending"), // pending, queued, rendering, completed, failed, cancelled
  progress: integer("progress").notNull().default(0), // 0-100
  currentFrame: integer("current_frame").default(0),
  totalFrames: integer("total_frames"),
  estimatedTimeRemaining: integer("estimated_time_remaining"), // in seconds
  
  // Output
  outputUrl: text("output_url"),
  outputSize: integer("output_size"), // file size in bytes
  thumbnailUrl: text("thumbnail_url"),
  previewUrl: text("preview_url"), // low-res preview
  duration: decimal("duration"), // final duration in seconds
  
  // Performance Metrics
  renderStartedAt: timestamp("render_started_at"),
  renderCompletedAt: timestamp("render_completed_at"),
  totalRenderTime: integer("total_render_time"), // in seconds
  framesPerSecond: decimal("frames_per_second"), // avg render speed
  cpuUsage: decimal("cpu_usage"), // average CPU usage
  memoryUsage: decimal("memory_usage"), // peak memory usage in MB
  
  // Error Handling
  errorMessage: text("error_message"),
  errorStack: text("error_stack"),
  retryCount: integer("retry_count").default(0),
  maxRetries: integer("max_retries").default(3),
  
  // Caching
  cacheKey: text("cache_key"), // hash of project state for cache validation
  usedCache: boolean("used_cache").default(false),
  cacheHitRate: decimal("cache_hit_rate"), // percentage of frames from cache
  
  // Metadata
  metadata: json("metadata").$type<{
    remotionVersion?: string;
    ffmpegVersion?: string;
    nodeVersion?: string;
    serverInfo?: Record<string, any>;
    renderSettings?: Record<string, any>;
    audioTracks?: Array<{ id: string; url: string; volume: number }>;
    usedAssets?: Array<{ type: string; url: string; size: number }>;
  }>(),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Render Presets table for saved render configurations
export const renderPresets = pgTable("render_presets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").default("custom"), // youtube, instagram, tiktok, custom
  
  // Preset Settings (same as renderJobs)
  resolution: text("resolution").notNull(),
  fps: integer("fps").notNull(),
  format: text("format").notNull(),
  codec: text("codec").notNull(),
  quality: text("quality").notNull(),
  compressionLevel: integer("compression_level"),
  audioCodec: text("audio_codec"),
  audioBitrate: integer("audio_bitrate"),
  audioSampleRate: integer("audio_sample_rate"),
  
  // Usage Stats
  useCount: integer("use_count").default(0),
  lastUsedAt: timestamp("last_used_at"),
  
  isPublic: boolean("is_public").default(false),
  isDefault: boolean("is_default").default(false),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Render Assets Cache table for caching rendered segments
export const renderCache = pgTable("render_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").references(() => projects.id),
  
  cacheKey: text("cache_key").notNull().unique(), // hash of content + settings
  cacheType: text("cache_type").notNull(), // frame, segment, audio_mix
  
  // Cache Location
  fileUrl: text("file_url").notNull(),
  fileSize: integer("file_size").notNull(),
  
  // Cache Metadata
  startFrame: integer("start_frame"),
  endFrame: integer("end_frame"),
  resolution: text("resolution"),
  fps: integer("fps"),
  format: text("format"),
  
  // Usage Stats
  hitCount: integer("hit_count").default(0),
  lastAccessedAt: timestamp("last_accessed_at"),
  expiresAt: timestamp("expires_at"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Render Job schemas
export const insertRenderJobSchema = createInsertSchema(renderJobs).pick({
  jobType: true,
  priority: true,
  resolution: true,
  fps: true,
  format: true,
  codec: true,
  quality: true,
  compressionLevel: true,
  audioCodec: true,
  audioBitrate: true,
  audioSampleRate: true,
  startFrame: true,
  endFrame: true,
  startTime: true,
  endTime: true,
  maxRetries: true,
});

export const updateRenderJobSchema = createInsertSchema(renderJobs).pick({
  status: true,
  progress: true,
  currentFrame: true,
  totalFrames: true,
  estimatedTimeRemaining: true,
  outputUrl: true,
  outputSize: true,
  thumbnailUrl: true,
  previewUrl: true,
  duration: true,
  renderStartedAt: true,
  renderCompletedAt: true,
  totalRenderTime: true,
  framesPerSecond: true,
  cpuUsage: true,
  memoryUsage: true,
  errorMessage: true,
  errorStack: true,
  retryCount: true,
  cacheKey: true,
  usedCache: true,
  cacheHitRate: true,
  metadata: true,
}).partial();

// Render Preset schemas
export const insertRenderPresetSchema = createInsertSchema(renderPresets).pick({
  name: true,
  description: true,
  category: true,
  resolution: true,
  fps: true,
  format: true,
  codec: true,
  quality: true,
  compressionLevel: true,
  audioCodec: true,
  audioBitrate: true,
  audioSampleRate: true,
  isPublic: true,
  isDefault: true,
});

export const updateRenderPresetSchema = createInsertSchema(renderPresets).pick({
  name: true,
  description: true,
  category: true,
  resolution: true,
  fps: true,
  format: true,
  codec: true,
  quality: true,
  compressionLevel: true,
  audioCodec: true,
  audioBitrate: true,
  audioSampleRate: true,
  useCount: true,
  lastUsedAt: true,
  isPublic: true,
  isDefault: true,
}).partial();

// Render Cache schemas
export const insertRenderCacheSchema = createInsertSchema(renderCache).pick({
  cacheKey: true,
  cacheType: true,
  fileUrl: true,
  fileSize: true,
  startFrame: true,
  endFrame: true,
  resolution: true,
  fps: true,
  format: true,
  expiresAt: true,
});

export const updateRenderCacheSchema = createInsertSchema(renderCache).pick({
  hitCount: true,
  lastAccessedAt: true,
  expiresAt: true,
}).partial();

// Type exports
export type RenderJob = typeof renderJobs.$inferSelect;
export type InsertRenderJob = z.infer<typeof insertRenderJobSchema>;
export type UpdateRenderJob = z.infer<typeof updateRenderJobSchema>;

export type RenderPreset = typeof renderPresets.$inferSelect;
export type InsertRenderPreset = z.infer<typeof insertRenderPresetSchema>;
export type UpdateRenderPreset = z.infer<typeof updateRenderPresetSchema>;

export type RenderCache = typeof renderCache.$inferSelect;
export type InsertRenderCache = z.infer<typeof insertRenderCacheSchema>;
export type UpdateRenderCache = z.infer<typeof updateRenderCacheSchema>;
