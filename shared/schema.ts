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

// ========= CAPTIONS/SUBTITLES SYSTEM SCHEMA =========

// Captions table for subtitle files
export const captions = pgTable("captions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").references(() => projects.id),
  timelineId: varchar("timeline_id").references(() => timelines.id),
  ttsJobId: varchar("tts_job_id").references(() => ttsJobs.id), // source TTS job
  sceneId: varchar("scene_id").references(() => scenes.id),
  
  // Caption metadata
  name: text("name").notNull().default("Generated Captions"),
  description: text("description"),
  language: text("language").notNull().default("en"),
  languageCode: text("language_code").default("en-US"), // BCP 47 code
  
  // Source information
  sourceText: text("source_text").notNull(), // original text content
  sourceType: text("source_type").notNull().default("tts"), // tts, manual, upload
  ttsVoiceId: text("tts_voice_id").references(() => ttsVoices.voiceId),
  
  // Caption file details
  format: text("format").notNull().default("srt"), // srt, vtt, ass, sbv
  filePath: text("file_path"), // path to generated caption file
  fileSize: integer("file_size"), // file size in bytes
  
  // Timing information
  totalDuration: real("total_duration").notNull(), // total duration in seconds
  totalSegments: integer("total_segments").notNull(), // number of subtitle segments
  startTime: real("start_time").default(0.0), // start time in timeline (seconds)
  endTime: real("end_time"), // end time in timeline (seconds)
  
  // Processing status
  status: text("status").notNull().default("pending"), // pending, processing, completed, failed
  progress: integer("progress").default(0), // 0-100%
  errorMessage: text("error_message"),
  
  // Generation settings
  maxCharsPerLine: integer("max_chars_per_line").default(32),
  maxLinesPerSegment: integer("max_lines_per_segment").default(2),
  minSegmentDuration: real("min_segment_duration").default(1.0), // minimum duration per segment
  maxSegmentDuration: real("max_segment_duration").default(6.0), // maximum duration per segment
  segmentGap: real("segment_gap").default(0.1), // gap between segments in seconds
  
  // Styling and appearance
  fontFamily: text("font_family").default("Arial"),
  fontSize: integer("font_size").default(16),
  fontColor: text("font_color").default("#FFFFFF"),
  backgroundColor: text("background_color").default("#000000"),
  backgroundOpacity: real("background_opacity").default(0.8),
  position: text("position").default("bottom"), // bottom, top, center
  alignment: text("alignment").default("center"), // left, center, right
  
  // Quality metrics
  wordsPerMinute: real("words_per_minute"), // calculated WPM for readability
  readingSpeed: text("reading_speed").default("normal"), // slow, normal, fast
  qualityScore: real("quality_score"), // 0-100 quality assessment
  
  // Collaboration and versioning
  version: integer("version").default(1),
  isDefault: boolean("is_default").default(true),
  createdById: varchar("created_by_id").references(() => users.id),
  lastModifiedById: varchar("last_modified_by_id").references(() => users.id),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Caption segments for individual subtitle entries
export const captionSegments = pgTable("caption_segments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  captionId: varchar("caption_id").references(() => captions.id),
  
  // Segment identification
  sequenceNumber: integer("sequence_number").notNull(), // SRT sequence number
  segmentIndex: integer("segment_index").notNull(), // 0-based index
  
  // Timing (in seconds, high precision)
  startTime: real("start_time").notNull(),
  endTime: real("end_time").notNull(),
  duration: real("duration").notNull(),
  
  // Text content
  text: text("text").notNull(), // subtitle text content
  originalText: text("original_text"), // original text before processing
  lineCount: integer("line_count").default(1),
  characterCount: integer("character_count").notNull(),
  wordCount: integer("word_count").notNull(),
  
  // Positioning and styling
  position: json("position").$type<{
    x: number; // horizontal position (0-100%)
    y: number; // vertical position (0-100%)
    width?: number; // width percentage
    height?: number; // height percentage
  }>(),
  
  // Style overrides (if different from caption defaults)
  styleOverrides: json("style_overrides").$type<{
    fontFamily?: string;
    fontSize?: number;
    fontColor?: string;
    backgroundColor?: string;
    backgroundOpacity?: number;
    fontWeight?: string;
    fontStyle?: string;
    textDecoration?: string;
    alignment?: string;
  }>(),
  
  // Metadata and flags
  isVisible: boolean("is_visible").default(true),
  isLocked: boolean("is_locked").default(false),
  confidence: real("confidence"), // AI confidence score if generated
  needsReview: boolean("needs_review").default(false),
  
  // Source tracking
  sourceWordStart: integer("source_word_start"), // starting word index in source text
  sourceWordEnd: integer("source_word_end"), // ending word index in source text
  sourceCharStart: integer("source_char_start"), // starting character index
  sourceCharEnd: integer("source_char_end"), // ending character index
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Caption processing jobs for async generation
export const captionJobs = pgTable("caption_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  projectId: varchar("project_id").references(() => projects.id),
  ttsJobId: varchar("tts_job_id").references(() => ttsJobs.id),
  
  // Job configuration
  sourceType: text("source_type").notNull(), // tts_job, audio_file, text_file
  sourceContent: text("source_content").notNull(), // text content to process
  targetFormat: text("target_format").notNull().default("srt"),
  language: text("language").notNull().default("en"),
  
  // Generation settings
  settings: json("settings").$type<{
    maxCharsPerLine: number;
    maxLinesPerSegment: number;
    minSegmentDuration: number;
    maxSegmentDuration: number;
    segmentGap: number;
    wordsPerMinute: number;
    autoSync: boolean;
    splitOnPunctuation: boolean;
    preserveParagraphs: boolean;
  }>(),
  
  // Processing status
  status: text("status").notNull().default("pending"), // pending, processing, completed, failed
  progress: integer("progress").default(0),
  errorMessage: text("error_message"),
  
  // Results
  outputCaptionId: varchar("output_caption_id").references(() => captions.id),
  processingTime: integer("processing_time"), // milliseconds
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

// Caption schemas for validation and types
export const insertCaptionSchema = createInsertSchema(captions).pick({
  name: true,
  description: true,
  language: true,
  languageCode: true,
  sourceText: true,
  sourceType: true,
  ttsVoiceId: true,
  format: true,
  totalDuration: true,
  totalSegments: true,
  startTime: true,
  endTime: true,
  maxCharsPerLine: true,
  maxLinesPerSegment: true,
  minSegmentDuration: true,
  maxSegmentDuration: true,
  segmentGap: true,
  fontFamily: true,
  fontSize: true,
  fontColor: true,
  backgroundColor: true,
  backgroundOpacity: true,
  position: true,
  alignment: true,
  readingSpeed: true,
  version: true,
  isDefault: true,
});

export const updateCaptionSchema = createInsertSchema(captions).pick({
  name: true,
  description: true,
  language: true,
  languageCode: true,
  sourceText: true,
  format: true,
  filePath: true,
  fileSize: true,
  totalDuration: true,
  totalSegments: true,
  startTime: true,
  endTime: true,
  status: true,
  progress: true,
  errorMessage: true,
  maxCharsPerLine: true,
  maxLinesPerSegment: true,
  minSegmentDuration: true,
  maxSegmentDuration: true,
  segmentGap: true,
  fontFamily: true,
  fontSize: true,
  fontColor: true,
  backgroundColor: true,
  backgroundOpacity: true,
  position: true,
  alignment: true,
  wordsPerMinute: true,
  readingSpeed: true,
  qualityScore: true,
  version: true,
  isDefault: true,
  lastModifiedById: true,
}).partial();

export const insertCaptionSegmentSchema = createInsertSchema(captionSegments).pick({
  sequenceNumber: true,
  segmentIndex: true,
  startTime: true,
  endTime: true,
  duration: true,
  text: true,
  originalText: true,
  lineCount: true,
  characterCount: true,
  wordCount: true,
  position: true,
  styleOverrides: true,
  isVisible: true,
  isLocked: true,
  confidence: true,
  needsReview: true,
  sourceWordStart: true,
  sourceWordEnd: true,
  sourceCharStart: true,
  sourceCharEnd: true,
});

export const updateCaptionSegmentSchema = createInsertSchema(captionSegments).pick({
  sequenceNumber: true,
  segmentIndex: true,
  startTime: true,
  endTime: true,
  duration: true,
  text: true,
  originalText: true,
  lineCount: true,
  characterCount: true,
  wordCount: true,
  position: true,
  styleOverrides: true,
  isVisible: true,
  isLocked: true,
  confidence: true,
  needsReview: true,
  sourceWordStart: true,
  sourceWordEnd: true,
  sourceCharStart: true,
  sourceCharEnd: true,
}).partial();

export const insertCaptionJobSchema = createInsertSchema(captionJobs).pick({
  sourceType: true,
  sourceContent: true,
  targetFormat: true,
  language: true,
  settings: true,
});

export const updateCaptionJobSchema = createInsertSchema(captionJobs).pick({
  status: true,
  progress: true,
  errorMessage: true,
  outputCaptionId: true,
  processingTime: true,
}).partial();

// Caption type exports
export type Caption = typeof captions.$inferSelect;
export type InsertCaption = z.infer<typeof insertCaptionSchema>;
export type UpdateCaption = z.infer<typeof updateCaptionSchema>;

export type CaptionSegment = typeof captionSegments.$inferSelect;
export type InsertCaptionSegment = z.infer<typeof insertCaptionSegmentSchema>;
export type UpdateCaptionSegment = z.infer<typeof updateCaptionSegmentSchema>;

export type CaptionJob = typeof captionJobs.$inferSelect;
export type InsertCaptionJob = z.infer<typeof insertCaptionJobSchema>;
export type UpdateCaptionJob = z.infer<typeof updateCaptionJobSchema>;

// ========= ASSET LIBRARIES SYSTEM SCHEMA =========

// Asset cache for external API results (Unsplash, Pexels, Freesound)
export const assetCache = pgTable("asset_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // External provider information
  providerId: text("provider_id").notNull(), // unique ID from external provider (Unsplash: photo ID, Pexels: photo/video ID, Freesound: sound ID)
  providerName: text("provider_name").notNull(), // unsplash, pexels, freesound
  providerUrl: text("provider_url").notNull(), // original provider URL
  
  // Asset metadata
  assetType: text("asset_type").notNull(), // image, video, audio
  title: text("title"),
  description: text("description"),
  tags: text("tags").array(), // search tags
  categories: text("categories").array(), // category classifications
  
  // Content information
  format: text("format").notNull(), // jpg, png, mp4, mp3, wav, etc.
  fileSize: integer("file_size"), // bytes
  duration: real("duration"), // seconds (for video/audio)
  
  // Asset URLs and thumbnails
  originalUrl: text("original_url").notNull(), // high-res download URL
  thumbnailUrl: text("thumbnail_url"), // small preview
  previewUrl: text("preview_url"), // medium preview  
  largeUrl: text("large_url"), // large preview
  downloadUrl: text("download_url"), // cached local URL after download
  
  // Dimensions (for images/videos)
  width: integer("width"),
  height: integer("height"),
  aspectRatio: real("aspect_ratio"), // calculated width/height
  orientation: text("orientation"), // landscape, portrait, square
  
  // Color information (for images)
  dominantColors: text("dominant_colors").array(), // hex color codes
  averageColor: text("average_color"), // dominant color hex
  colorPalette: json("color_palette").$type<Array<{color: string; percentage: number}>>(),
  
  // Audio-specific metadata
  bpm: integer("bpm"), // beats per minute
  key: text("key"), // musical key
  genre: text("genre"),
  instrument: text("instrument"),
  mood: text("mood"),
  
  // Attribution and licensing
  creatorName: text("creator_name"),
  creatorUsername: text("creator_username"),
  creatorProfileUrl: text("creator_profile_url"),
  creatorAvatarUrl: text("creator_avatar_url"),
  licenseType: text("license_type").notNull(), // free, premium, attribution_required
  licenseUrl: text("license_url"),
  attributionText: text("attribution_text"), // pre-formatted attribution
  
  // Quality and popularity metrics
  views: integer("views").default(0),
  downloads: integer("downloads").default(0),
  likes: integer("likes").default(0),
  qualityScore: real("quality_score"), // 0-100 quality rating
  popularityScore: real("popularity_score"), // 0-100 popularity rating
  
  // Caching and usage
  hitCount: integer("hit_count").default(0), // times this asset was accessed
  lastAccessedAt: timestamp("last_accessed_at").defaultNow(),
  isDownloaded: boolean("is_downloaded").default(false),
  localFilePath: text("local_file_path"), // local file path if downloaded
  localThumbnailPath: text("local_thumbnail_path"),
  
  // Search optimization
  searchText: text("search_text"), // concatenated searchable text
  searchVector: text("search_vector"), // full-text search vector
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at"), // cache expiration
});

// Asset favorites - user's favorite assets
export const assetFavorites = pgTable("asset_favorites", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  assetCacheId: varchar("asset_cache_id").references(() => assetCache.id),
  
  // Organization
  collectionId: varchar("collection_id").references(() => assetCollections.id),
  tags: text("tags").array(), // user's personal tags
  notes: text("notes"), // user's personal notes
  
  // Usage tracking
  timesUsed: integer("times_used").default(0),
  lastUsedAt: timestamp("last_used_at"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Asset collections - user-organized asset groups
export const assetCollections = pgTable("asset_collections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  projectId: varchar("project_id").references(() => projects.id), // optional project binding
  
  name: text("name").notNull(),
  description: text("description"),
  color: text("color").default("#3B82F6"), // collection color theme
  thumbnailUrl: text("thumbnail_url"), // collection cover image
  
  // Settings
  isPublic: boolean("is_public").default(false),
  isDefault: boolean("is_default").default(false),
  sortOrder: text("sort_order").default("created_desc"), // created_desc, name_asc, etc.
  
  // Statistics
  assetCount: integer("asset_count").default(0),
  totalSize: integer("total_size").default(0), // total size in bytes
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Asset downloads - tracking asset download history
export const assetDownloads = pgTable("asset_downloads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  projectId: varchar("project_id").references(() => projects.id),
  assetCacheId: varchar("asset_cache_id").references(() => assetCache.id),
  
  // Download information
  downloadType: text("download_type").notNull(), // preview, full, thumbnail
  requestedFormat: text("requested_format"), // format user requested
  requestedSize: text("requested_size"), // size/quality requested
  
  // Processing status
  status: text("status").notNull().default("pending"), // pending, processing, completed, failed
  progress: integer("progress").default(0), // 0-100
  errorMessage: text("error_message"),
  
  // Output information
  localFilePath: text("local_file_path"),
  fileSize: integer("file_size"), // downloaded file size
  processingTime: integer("processing_time"), // download time in ms
  
  // Usage context
  slideId: varchar("slide_id").references(() => slides.id),
  elementId: varchar("element_id").references(() => slideElements.id),
  usageContext: text("usage_context"), // background, element, audio_track, etc.
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

// Asset search cache - caching search results from external APIs
export const assetSearchCache = pgTable("asset_search_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Search parameters (forms cache key)
  searchHash: text("search_hash").notNull().unique(), // hash of all search params
  query: text("query").notNull(), // search query
  provider: text("provider").notNull(), // unsplash, pexels, freesound, all
  assetType: text("asset_type"), // image, video, audio
  
  // Search filters
  filters: json("filters").$type<{
    category?: string;
    orientation?: string; // landscape, portrait, square
    size?: string; // small, medium, large
    color?: string; // hex color or color name
    duration?: { min: number; max: number }; // for audio/video
    format?: string[];
    quality?: string;
    license?: string;
    bpm?: { min: number; max: number }; // for audio
    genre?: string; // for audio
  }>(),
  
  // Pagination
  page: integer("page").default(1),
  limit: integer("limit").default(20),
  
  // Results metadata
  totalResults: integer("total_results"),
  resultsPerPage: integer("results_per_page"),
  totalPages: integer("total_pages"),
  
  // Cached data
  results: json("results").$type<Array<{
    assetCacheId: string;
    relevanceScore: number;
    position: number;
  }>>(),
  
  // Performance metrics
  searchTime: integer("search_time"), // API response time in ms
  processingTime: integer("processing_time"), // total processing time
  
  // Cache management
  hitCount: integer("hit_count").default(0),
  lastAccessedAt: timestamp("last_accessed_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(), // search cache expiration
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Asset usage tracking - track how assets are used in projects
export const assetUsage = pgTable("asset_usage", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  projectId: varchar("project_id").references(() => projects.id),
  assetCacheId: varchar("asset_cache_id").references(() => assetCache.id),
  
  // Usage context
  slideId: varchar("slide_id").references(() => slides.id),
  elementId: varchar("element_id").references(() => slideElements.id),
  layerId: varchar("layer_id").references(() => layers.id),
  audioTrackId: varchar("audio_track_id").references(() => audioTracks.id),
  
  // Usage details
  usageType: text("usage_type").notNull(), // background, element, audio, overlay
  transformData: json("transform_data").$type<{
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    scaleX: number;
    scaleY: number;
    opacity: number;
  }>(),
  
  // Timeline information
  startFrame: integer("start_frame"),
  endFrame: integer("end_frame"),
  duration: integer("duration"),
  
  // Status
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  removedAt: timestamp("removed_at"),
});

// Asset attribution requirements - tracking attribution compliance
export const assetAttributions = pgTable("asset_attributions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").references(() => projects.id),
  assetCacheId: varchar("asset_cache_id").references(() => assetCache.id),
  
  // Attribution requirements
  requiresAttribution: boolean("requires_attribution").notNull().default(true),
  attributionText: text("attribution_text").notNull(),
  attributionUrl: text("attribution_url"),
  
  // Attribution display settings
  displayLocation: text("display_location").default("end_credits"), // end_credits, overlay, description
  displayDuration: integer("display_duration").default(3), // seconds to display
  displayStyle: json("display_style").$type<{
    fontSize: number;
    fontColor: string;
    backgroundColor: string;
    opacity: number;
    position: string; // bottom_left, bottom_right, etc.
  }>(),
  
  // Compliance tracking
  isCompliant: boolean("is_compliant").default(false),
  complianceCheckedAt: timestamp("compliance_checked_at"),
  complianceNotes: text("compliance_notes"),
  
  // Export tracking
  includedInExports: text("included_in_exports").array(), // export IDs where attribution was included
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Asset provider configs - API key management for external providers
export const assetProviderConfigs = pgTable("asset_provider_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  
  // Provider information
  providerName: text("provider_name").notNull(), // unsplash, pexels, freesound
  apiKey: text("api_key"),
  apiSecret: text("api_secret"),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  
  // Configuration settings
  isEnabled: boolean("is_enabled").default(true),
  rateLimit: integer("rate_limit").default(50), // requests per hour
  currentUsage: integer("current_usage").default(0),
  usageResetAt: timestamp("usage_reset_at"),
  
  // Feature toggles
  features: json("features").$type<{
    search: boolean;
    download: boolean;
    collections: boolean;
    trending: boolean;
    analytics: boolean;
  }>().default({
    search: true,
    download: true,
    collections: true,
    trending: true,
    analytics: false
  }),
  
  // Quality preferences
  preferences: json("preferences").$type<{
    defaultQuality: string; // small, medium, large, full
    downloadFormat: string; // original, webp, jpg
    thumbnailSize: string; // small, medium, large
    searchResultsPerPage: number;
    cacheExpiration: number; // minutes
  }>(),
  
  // Status and metrics
  lastUsedAt: timestamp("last_used_at"),
  totalRequests: integer("total_requests").default(0),
  totalDownloads: integer("total_downloads").default(0),
  errorCount: integer("error_count").default(0),
  lastError: text("last_error"),
  lastErrorAt: timestamp("last_error_at"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Asset schemas for validation and types
export const insertAssetCacheSchema = createInsertSchema(assetCache).pick({
  providerId: true,
  providerName: true,
  providerUrl: true,
  assetType: true,
  title: true,
  description: true,
  tags: true,
  categories: true,
  format: true,
  fileSize: true,
  duration: true,
  originalUrl: true,
  thumbnailUrl: true,
  previewUrl: true,
  largeUrl: true,
  width: true,
  height: true,
  aspectRatio: true,
  orientation: true,
  dominantColors: true,
  averageColor: true,
  colorPalette: true,
  bpm: true,
  key: true,
  genre: true,
  instrument: true,
  mood: true,
  creatorName: true,
  creatorUsername: true,
  creatorProfileUrl: true,
  creatorAvatarUrl: true,
  licenseType: true,
  licenseUrl: true,
  attributionText: true,
  views: true,
  downloads: true,
  likes: true,
  qualityScore: true,
  popularityScore: true,
  searchText: true,
  searchVector: true,
  expiresAt: true,
});

export const updateAssetCacheSchema = createInsertSchema(assetCache).pick({
  title: true,
  description: true,
  tags: true,
  categories: true,
  downloadUrl: true,
  hitCount: true,
  lastAccessedAt: true,
  isDownloaded: true,
  localFilePath: true,
  localThumbnailPath: true,
  searchText: true,
  searchVector: true,
}).partial();

export const insertAssetFavoriteSchema = createInsertSchema(assetFavorites).pick({
  collectionId: true,
  tags: true,
  notes: true,
});

export const insertAssetCollectionSchema = createInsertSchema(assetCollections).pick({
  projectId: true,
  name: true,
  description: true,
  color: true,
  thumbnailUrl: true,
  isPublic: true,
  isDefault: true,
  sortOrder: true,
});

export const updateAssetCollectionSchema = createInsertSchema(assetCollections).pick({
  name: true,
  description: true,
  color: true,
  thumbnailUrl: true,
  isPublic: true,
  sortOrder: true,
  assetCount: true,
  totalSize: true,
}).partial();

export const insertAssetDownloadSchema = createInsertSchema(assetDownloads).pick({
  downloadType: true,
  requestedFormat: true,
  requestedSize: true,
  slideId: true,
  elementId: true,
  usageContext: true,
});

export const updateAssetDownloadSchema = createInsertSchema(assetDownloads).pick({
  status: true,
  progress: true,
  errorMessage: true,
  localFilePath: true,
  fileSize: true,
  processingTime: true,
}).partial();

export const insertAssetProviderConfigSchema = createInsertSchema(assetProviderConfigs).pick({
  providerName: true,
  apiKey: true,
  apiSecret: true,
  accessToken: true,
  refreshToken: true,
  isEnabled: true,
  rateLimit: true,
  features: true,
  preferences: true,
});

export const updateAssetProviderConfigSchema = createInsertSchema(assetProviderConfigs).pick({
  apiKey: true,
  apiSecret: true,
  accessToken: true,
  refreshToken: true,
  isEnabled: true,
  rateLimit: true,
  currentUsage: true,
  usageResetAt: true,
  features: true,
  preferences: true,
  lastUsedAt: true,
  totalRequests: true,
  totalDownloads: true,
  errorCount: true,
  lastError: true,
  lastErrorAt: true,
}).partial();

// Asset type exports
export type AssetCache = typeof assetCache.$inferSelect;
export type InsertAssetCache = z.infer<typeof insertAssetCacheSchema>;
export type UpdateAssetCache = z.infer<typeof updateAssetCacheSchema>;

export type AssetFavorite = typeof assetFavorites.$inferSelect;
export type InsertAssetFavorite = z.infer<typeof insertAssetFavoriteSchema>;

export type AssetCollection = typeof assetCollections.$inferSelect;
export type InsertAssetCollection = z.infer<typeof insertAssetCollectionSchema>;
export type UpdateAssetCollection = z.infer<typeof updateAssetCollectionSchema>;

export type AssetDownload = typeof assetDownloads.$inferSelect;
export type InsertAssetDownload = z.infer<typeof insertAssetDownloadSchema>;
export type UpdateAssetDownload = z.infer<typeof updateAssetDownloadSchema>;

export type AssetSearchCache = typeof assetSearchCache.$inferSelect;
export type AssetUsage = typeof assetUsage.$inferSelect;
export type AssetAttribution = typeof assetAttributions.$inferSelect;

export type AssetProviderConfig = typeof assetProviderConfigs.$inferSelect;
export type InsertAssetProviderConfig = z.infer<typeof insertAssetProviderConfigSchema>;
export type UpdateAssetProviderConfig = z.infer<typeof updateAssetProviderConfigSchema>;
