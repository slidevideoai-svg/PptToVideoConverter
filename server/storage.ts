import { type User, type InsertUser, type Project, type InsertProject, type UpdateProject, type ApiConfig, type InsertApiConfig, type Template, type InsertTemplate, type Slide, type InsertSlide, type SlideElement, type InsertSlideElement, type Collaboration, type InsertCollaboration, type Notification, type InsertNotification, type ExportConfig, type InsertExportConfig, type Timeline, type InsertTimeline, type UpdateTimeline, type Scene, type InsertScene, type UpdateScene, type Layer, type InsertLayer, type UpdateLayer, type VisualElement, type InsertVisualElement, type UpdateVisualElement, type AudioTrack, type InsertAudioTrack, type UpdateAudioTrack, type Keyframe, type InsertKeyframe, type UpdateKeyframe, type AnimationCurve, type InsertAnimationCurve, type UpdateAnimationCurve, type TtsVoice, type InsertTtsVoice, type UpdateTtsVoice, type TtsJob, type InsertTtsJob, type UpdateTtsJob, type TtsCache, type InsertTtsCache, type UpdateTtsCache, type TtsConfig, type InsertTtsConfig, type UpdateTtsConfig, type RenderJob, type InsertRenderJob, type UpdateRenderJob, type RenderPreset, type InsertRenderPreset, type UpdateRenderPreset, type RenderCache, type InsertRenderCache, type UpdateRenderCache, type Caption, type InsertCaption, type UpdateCaption, type CaptionSegment, type InsertCaptionSegment, type UpdateCaptionSegment, type CaptionJob, type InsertCaptionJob, type UpdateCaptionJob } from "@shared/schema";
import { users, projects, apiConfigs, templates, slides, slideElements, collaborations, notifications, exportConfigs, timelines, scenes, layers, visualElements, audioTracks, keyframes, animationCurves, ttsVoices, ttsJobs, ttsCache, ttsConfigs, renderJobs, renderPresets, renderCache, captions, captionSegments, captionJobs } from "@shared/schema";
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

  // ========= VIDEO EDITOR OPERATIONS =========

  // Timeline operations
  getTimeline(id: string): Promise<Timeline | undefined>;
  getTimelinesByProjectId(projectId: string): Promise<Timeline[]>;
  createTimeline(timeline: InsertTimeline & { projectId: string }): Promise<Timeline>;
  updateTimeline(id: string, updates: UpdateTimeline): Promise<Timeline | undefined>;
  deleteTimeline(id: string): Promise<boolean>;

  // Scene operations
  getScene(id: string): Promise<Scene | undefined>;
  getScenesByTimelineId(timelineId: string): Promise<Scene[]>;
  createScene(scene: InsertScene & { timelineId: string }): Promise<Scene>;
  updateScene(id: string, updates: UpdateScene): Promise<Scene | undefined>;
  deleteScene(id: string): Promise<boolean>;

  // Layer operations
  getLayer(id: string): Promise<Layer | undefined>;
  getLayersBySceneId(sceneId: string): Promise<Layer[]>;
  getLayersByParentId(parentLayerId: string): Promise<Layer[]>;
  createLayer(layer: InsertLayer & { sceneId: string }): Promise<Layer>;
  updateLayer(id: string, updates: UpdateLayer): Promise<Layer | undefined>;
  deleteLayer(id: string): Promise<boolean>;

  // Visual Element operations
  getVisualElement(id: string): Promise<VisualElement | undefined>;
  getVisualElementsByLayerId(layerId: string): Promise<VisualElement[]>;
  getVisualElementsBySceneId(sceneId: string): Promise<VisualElement[]>;
  createVisualElement(element: InsertVisualElement & { layerId: string }): Promise<VisualElement>;
  updateVisualElement(id: string, updates: UpdateVisualElement): Promise<VisualElement | undefined>;
  deleteVisualElement(id: string): Promise<boolean>;

  // Audio Track operations
  getAudioTrack(id: string): Promise<AudioTrack | undefined>;
  getAudioTracksBySceneId(sceneId: string): Promise<AudioTrack[]>;
  createAudioTrack(track: InsertAudioTrack & { sceneId: string }): Promise<AudioTrack>;
  updateAudioTrack(id: string, updates: UpdateAudioTrack): Promise<AudioTrack | undefined>;
  deleteAudioTrack(id: string): Promise<boolean>;

  // Keyframe operations
  getKeyframe(id: string): Promise<Keyframe | undefined>;
  getKeyframesByVisualElementId(visualElementId: string): Promise<Keyframe[]>;
  getKeyframesByAudioTrackId(audioTrackId: string): Promise<Keyframe[]>;
  getKeyframesByLayerId(layerId: string): Promise<Keyframe[]>;
  getKeyframesByProperty(elementId: string, property: string): Promise<Keyframe[]>;
  createKeyframe(keyframe: InsertKeyframe & { visualElementId?: string; audioTrackId?: string; layerId?: string }): Promise<Keyframe>;
  updateKeyframe(id: string, updates: UpdateKeyframe): Promise<Keyframe | undefined>;
  deleteKeyframe(id: string): Promise<boolean>;
  deleteKeyframesByElement(elementId: string, elementType: 'visual' | 'audio' | 'layer'): Promise<boolean>;

  // Animation Curve operations
  getAnimationCurve(id: string): Promise<AnimationCurve | undefined>;
  getAnimationCurves(): Promise<AnimationCurve[]>;
  getAnimationCurvesByUserId(userId: string): Promise<AnimationCurve[]>;
  createAnimationCurve(curve: InsertAnimationCurve & { createdById: string }): Promise<AnimationCurve>;
  updateAnimationCurve(id: string, updates: UpdateAnimationCurve): Promise<AnimationCurve | undefined>;
  deleteAnimationCurve(id: string): Promise<boolean>;

  // ========= TTS OPERATIONS =========

  // TTS Voice operations
  getTtsVoice(id: string): Promise<TtsVoice | undefined>;
  getTtsVoiceByVoiceId(voiceId: string): Promise<TtsVoice | undefined>;
  getTtsVoices(filters?: { category?: string; language?: string; gender?: string; isActive?: boolean }): Promise<TtsVoice[]>;
  createTtsVoice(voice: InsertTtsVoice): Promise<TtsVoice>;
  updateTtsVoice(id: string, updates: UpdateTtsVoice): Promise<TtsVoice | undefined>;
  deleteTtsVoice(id: string): Promise<boolean>;
  syncTtsVoicesFromAPI(voices: InsertTtsVoice[]): Promise<void>;

  // TTS Job operations
  getTtsJob(id: string): Promise<TtsJob | undefined>;
  getTtsJobsByUserId(userId: string, options?: { status?: string; limit?: number; offset?: number }): Promise<TtsJob[]>;
  getTtsJobsByProjectId(projectId: string): Promise<TtsJob[]>;
  getTtsJobsBySceneId(sceneId: string): Promise<TtsJob[]>;
  getTtsJobsByStatus(status: string): Promise<TtsJob[]>;
  createTtsJob(job: InsertTtsJob & { userId: string; projectId?: string; sceneId?: string }): Promise<TtsJob>;
  updateTtsJob(id: string, updates: UpdateTtsJob): Promise<TtsJob | undefined>;
  deleteTtsJob(id: string): Promise<boolean>;

  // TTS Cache operations
  getTtsCache(id: string): Promise<TtsCache | undefined>;
  getTtsCacheByCacheKey(cacheKey: string): Promise<TtsCache | undefined>;
  getTtsCacheByTextHash(textHash: string, settingsHash: string): Promise<TtsCache[]>;
  createTtsCache(cache: InsertTtsCache): Promise<TtsCache>;
  updateTtsCache(id: string, updates: UpdateTtsCache): Promise<TtsCache | undefined>;
  deleteTtsCache(id: string): Promise<boolean>;
  cleanupExpiredTtsCache(expirationHours?: number): Promise<number>;

  // TTS Config operations
  getTtsConfig(id: string): Promise<TtsConfig | undefined>;
  getTtsConfigByUserId(userId: string, projectId?: string): Promise<TtsConfig | undefined>;
  getTtsConfigsByUserId(userId: string): Promise<TtsConfig[]>;
  createTtsConfig(config: InsertTtsConfig & { userId: string; projectId?: string }): Promise<TtsConfig>;
  updateTtsConfig(id: string, updates: UpdateTtsConfig): Promise<TtsConfig | undefined>;
  deleteTtsConfig(id: string): Promise<boolean>;

  // ========= REMOTION RENDER OPERATIONS =========
  
  // Render Job operations
  getRenderJob(id: string): Promise<RenderJob | undefined>;
  getRenderJobsByUserId(userId: string, options?: { status?: string; limit?: number; offset?: number }): Promise<RenderJob[]>;
  getRenderJobsByProjectId(projectId: string): Promise<RenderJob[]>;
  getRenderJobsByTimelineId(timelineId: string): Promise<RenderJob[]>;
  getRenderJobsByStatus(status: string): Promise<RenderJob[]>;
  createRenderJob(job: InsertRenderJob & { userId: string; projectId: string; timelineId?: string }): Promise<RenderJob>;
  updateRenderJob(id: string, updates: UpdateRenderJob): Promise<RenderJob | undefined>;
  deleteRenderJob(id: string): Promise<boolean>;
  getActiveRenderJobs(): Promise<RenderJob[]>;
  
  // Render Preset operations
  getRenderPreset(id: string): Promise<RenderPreset | undefined>;
  getRenderPresets(userId?: string): Promise<RenderPreset[]>;
  getRenderPresetsByCategory(category: string): Promise<RenderPreset[]>;
  createRenderPreset(preset: InsertRenderPreset & { userId: string }): Promise<RenderPreset>;
  updateRenderPreset(id: string, updates: UpdateRenderPreset): Promise<RenderPreset | undefined>;
  deleteRenderPreset(id: string): Promise<boolean>;
  getDefaultRenderPreset(): Promise<RenderPreset | undefined>;
  
  // Render Cache operations
  getRenderCache(id: string): Promise<RenderCache | undefined>;
  getRenderCacheByCacheKey(cacheKey: string): Promise<RenderCache | undefined>;
  getRenderCacheByProjectId(projectId: string): Promise<RenderCache[]>;
  createRenderCache(cache: InsertRenderCache & { projectId: string }): Promise<RenderCache>;
  updateRenderCache(id: string, updates: UpdateRenderCache): Promise<RenderCache | undefined>;
  deleteRenderCache(id: string): Promise<boolean>;
  cleanExpiredRenderCache(): Promise<number>;

  // ========= CAPTION/SUBTITLE OPERATIONS =========
  
  // Caption operations
  getCaption(id: string): Promise<Caption | undefined>;
  getCaptionsByProjectId(projectId: string): Promise<Caption[]>;
  getCaptionsByTimelineId(timelineId: string): Promise<Caption[]>;
  getCaptionsBySceneId(sceneId: string): Promise<Caption[]>;
  getCaptionByTtsJobId(ttsJobId: string): Promise<Caption | undefined>;
  getCaptionsByUserId(userId: string, options?: { status?: string; limit?: number; offset?: number }): Promise<Caption[]>;
  getCaptionsByStatus(status: string): Promise<Caption[]>;
  createCaption(caption: InsertCaption & { projectId: string; createdById: string; timelineId?: string; sceneId?: string }): Promise<Caption>;
  updateCaption(id: string, updates: UpdateCaption): Promise<Caption | undefined>;
  deleteCaption(id: string): Promise<boolean>;
  deleteCaptionsByProjectId(projectId: string): Promise<boolean>;
  
  // Caption Segment operations
  getCaptionSegment(id: string): Promise<CaptionSegment | undefined>;
  getCaptionSegmentsByCaptionId(captionId: string): Promise<CaptionSegment[]>;
  getCaptionSegmentsByTimeRange(captionId: string, startTime: number, endTime: number): Promise<CaptionSegment[]>;
  createCaptionSegment(segment: InsertCaptionSegment & { captionId: string }): Promise<CaptionSegment>;
  createCaptionSegments(segments: Array<InsertCaptionSegment & { captionId: string }>): Promise<CaptionSegment[]>;
  updateCaptionSegment(id: string, updates: UpdateCaptionSegment): Promise<CaptionSegment | undefined>;
  deleteCaptionSegment(id: string): Promise<boolean>;
  deleteCaptionSegmentsByCaptionId(captionId: string): Promise<boolean>;
  
  // Caption Job operations
  getCaptionJob(id: string): Promise<CaptionJob | undefined>;
  getCaptionJobsByUserId(userId: string, options?: { status?: string; limit?: number; offset?: number }): Promise<CaptionJob[]>;
  getCaptionJobsByProjectId(projectId: string): Promise<CaptionJob[]>;
  getCaptionJobByTtsJobId(ttsJobId: string): Promise<CaptionJob | undefined>;
  getCaptionJobsByStatus(status: string): Promise<CaptionJob[]>;
  createCaptionJob(job: InsertCaptionJob & { userId: string; projectId: string; ttsJobId?: string }): Promise<CaptionJob>;
  updateCaptionJob(id: string, updates: UpdateCaptionJob): Promise<CaptionJob | undefined>;
  deleteCaptionJob(id: string): Promise<boolean>;
}

// Legacy MemStorage removed - using DatabaseStorage now

// Validation errors for better error handling
export class ValidationError extends Error {
  constructor(message: string, public violations: string[]) {
    super(message);
    this.name = 'ValidationError';
  }
}

// Authorization helper - resolves project ownership for any resource
async function resolveProjectOwnership(resourceId: string, resourceType: string): Promise<string | null> {
  try {
    let projectId: string | null = null;
    
    switch (resourceType) {
      case 'project':
        projectId = resourceId;
        break;
      case 'timeline':
        const timeline = await db.select().from(timelines).where(eq(timelines.id, resourceId));
        projectId = timeline[0]?.projectId || null;
        break;
      case 'scene':
        const scene = await db.select({
          projectId: timelines.projectId
        }).from(scenes)
        .leftJoin(timelines, eq(scenes.timelineId, timelines.id))
        .where(eq(scenes.id, resourceId));
        projectId = scene[0]?.projectId || null;
        break;
      case 'layer':
        const layer = await db.select({
          projectId: timelines.projectId
        }).from(layers)
        .leftJoin(scenes, eq(layers.sceneId, scenes.id))
        .leftJoin(timelines, eq(scenes.timelineId, timelines.id))
        .where(eq(layers.id, resourceId));
        projectId = layer[0]?.projectId || null;
        break;
      case 'visual_element':
        const visualElement = await db.select({
          projectId: timelines.projectId
        }).from(visualElements)
        .leftJoin(layers, eq(visualElements.layerId, layers.id))
        .leftJoin(scenes, eq(layers.sceneId, scenes.id))
        .leftJoin(timelines, eq(scenes.timelineId, timelines.id))
        .where(eq(visualElements.id, resourceId));
        projectId = visualElement[0]?.projectId || null;
        break;
      case 'audio_track':
        const audioTrack = await db.select({
          projectId: timelines.projectId
        }).from(audioTracks)
        .leftJoin(scenes, eq(audioTracks.sceneId, scenes.id))
        .leftJoin(timelines, eq(scenes.timelineId, timelines.id))
        .where(eq(audioTracks.id, resourceId));
        projectId = audioTrack[0]?.projectId || null;
        break;
      case 'keyframe':
        const keyframe = await db.select({
          projectId: timelines.projectId
        }).from(keyframes)
        .leftJoin(visualElements, eq(keyframes.visualElementId, visualElements.id))
        .leftJoin(audioTracks, eq(keyframes.audioTrackId, audioTracks.id))
        .leftJoin(layers, sql`${keyframes.layerId} = ${layers.id} OR ${visualElements.layerId} = ${layers.id}`)
        .leftJoin(scenes, sql`${audioTracks.sceneId} = ${scenes.id} OR ${layers.sceneId} = ${scenes.id}`)
        .leftJoin(timelines, eq(scenes.timelineId, timelines.id))
        .where(eq(keyframes.id, resourceId));
        projectId = keyframe[0]?.projectId || null;
        break;
      default:
        return null;
    }
    
    return projectId;
  } catch (error) {
    console.error(`Error resolving project ownership for ${resourceType} ${resourceId}:`, error);
    return null;
  }
}

// Validation helper functions
function validateTimelineInvariants(data: any): string[] {
  const violations: string[] = [];
  
  if (data.fps && data.duration && data.totalFrames) {
    const expectedFrames = Math.ceil(data.fps * data.duration);
    if (data.totalFrames !== expectedFrames) {
      violations.push(`Invalid timeline frames: totalFrames (${data.totalFrames}) must equal fps * duration (${expectedFrames})`);
    }
  }
  
  if (data.fps && data.fps <= 0) {
    violations.push(`Invalid fps: must be greater than 0 (got ${data.fps})`);
  }
  
  if (data.duration && data.duration <= 0) {
    violations.push(`Invalid duration: must be greater than 0 (got ${data.duration})`);
  }
  
  return violations;
}

function validateFrameRange(data: any, parentBounds?: { startFrame?: number; endFrame?: number }): string[] {
  const violations: string[] = [];
  
  if (data.startFrame !== undefined && data.endFrame !== undefined) {
    if (data.endFrame <= data.startFrame) {
      violations.push(`Invalid frame range: endFrame (${data.endFrame}) must be greater than startFrame (${data.startFrame})`);
    }
    
    if (data.duration !== undefined) {
      const expectedDuration = data.endFrame - data.startFrame;
      if (data.duration !== expectedDuration) {
        violations.push(`Invalid duration: duration (${data.duration}) must equal endFrame - startFrame (${expectedDuration})`);
      }
    }
  }
  
  if (parentBounds) {
    if (data.startFrame !== undefined && parentBounds.startFrame !== undefined && data.startFrame < parentBounds.startFrame) {
      violations.push(`Element startFrame (${data.startFrame}) cannot be before parent startFrame (${parentBounds.startFrame})`);
    }
    
    if (data.endFrame !== undefined && parentBounds.endFrame !== undefined && data.endFrame > parentBounds.endFrame) {
      violations.push(`Element endFrame (${data.endFrame}) cannot exceed parent endFrame (${parentBounds.endFrame})`);
    }
  }
  
  return violations;
}

export class DatabaseStorage implements IStorage {
  
  // Authorization check helper
  async checkProjectAccess(projectId: string, userId: string): Promise<boolean> {
    const project = await this.getProject(projectId);
    if (!project) return false;
    
    // Check if user owns the project
    if (project.userId === userId) return true;
    
    // Check if user is a collaborator
    const collaborations = await this.getCollaborationsByProjectId(projectId);
    return collaborations.some(c => c.userId === userId);
  }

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
    const whereConditions = [eq(notifications.userId, userId)];
    
    if (options?.unreadOnly) {
      whereConditions.push(eq(notifications.isRead, false));
    }
    
    const baseQuery = db.select().from(notifications)
      .where(and(...whereConditions))
      .orderBy(desc(notifications.createdAt));
    
    if (options?.limit && options?.offset) {
      return await baseQuery.limit(options.limit).offset(options.offset);
    } else if (options?.limit) {
      return await baseQuery.limit(options.limit);
    } else if (options?.offset) {
      return await baseQuery.offset(options.offset);
    }
    
    return await baseQuery;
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

  // ========= VIDEO EDITOR IMPLEMENTATIONS =========

  // Timeline operations
  async getTimeline(id: string): Promise<Timeline | undefined> {
    const [timeline] = await db.select().from(timelines).where(eq(timelines.id, id));
    return timeline || undefined;
  }

  async getTimelinesByProjectId(projectId: string): Promise<Timeline[]> {
    return await db.select().from(timelines).where(eq(timelines.projectId, projectId));
  }

  async createTimeline(timelineData: InsertTimeline & { projectId: string }): Promise<Timeline> {
    // Validate timeline invariants
    const violations = validateTimelineInvariants(timelineData);
    if (violations.length > 0) {
      throw new ValidationError('Timeline validation failed', violations);
    }
    
    const [timeline] = await db.insert(timelines).values(timelineData).returning();
    return timeline;
  }

  async updateTimeline(id: string, updates: UpdateTimeline): Promise<Timeline | undefined> {
    // Get current timeline data for validation
    const current = await this.getTimeline(id);
    if (!current) return undefined;
    
    // Merge current data with updates for validation
    const mergedData = { ...current, ...updates };
    const violations = validateTimelineInvariants(mergedData);
    if (violations.length > 0) {
      throw new ValidationError('Timeline validation failed', violations);
    }
    
    const [timeline] = await db.update(timelines)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(timelines.id, id))
      .returning();
    return timeline || undefined;
  }

  async deleteTimeline(id: string): Promise<boolean> {
    return await db.transaction(async (tx) => {
      // Get all scenes for this timeline
      const scenesInTimeline = await tx.select().from(scenes).where(eq(scenes.timelineId, id));
      
      // Delete cascading data for each scene
      for (const scene of scenesInTimeline) {
        // Get all layers for this scene
        const layersInScene = await tx.select().from(layers).where(eq(layers.sceneId, scene.id));
        
        // Delete keyframes for all layers and their visual elements
        for (const layer of layersInScene) {
          // Delete layer keyframes
          await tx.delete(keyframes).where(eq(keyframes.layerId, layer.id));
          
          // Get visual elements for this layer
          const elements = await tx.select().from(visualElements).where(eq(visualElements.layerId, layer.id));
          for (const element of elements) {
            // Delete element keyframes
            await tx.delete(keyframes).where(eq(keyframes.visualElementId, element.id));
          }
          
          // Delete visual elements
          await tx.delete(visualElements).where(eq(visualElements.layerId, layer.id));
        }
        
        // Delete layers
        await tx.delete(layers).where(eq(layers.sceneId, scene.id));
        
        // Get audio tracks for this scene and delete their keyframes
        const audioTracksInScene = await tx.select().from(audioTracks).where(eq(audioTracks.sceneId, scene.id));
        for (const track of audioTracksInScene) {
          await tx.delete(keyframes).where(eq(keyframes.audioTrackId, track.id));
        }
        
        // Delete audio tracks
        await tx.delete(audioTracks).where(eq(audioTracks.sceneId, scene.id));
      }
      
      // Delete scenes
      await tx.delete(scenes).where(eq(scenes.timelineId, id));
      
      // Finally delete the timeline
      const result = await tx.delete(timelines).where(eq(timelines.id, id));
      return (result.rowCount ?? 0) > 0;
    });
  }

  // Scene operations
  async getScene(id: string): Promise<Scene | undefined> {
    const [scene] = await db.select().from(scenes).where(eq(scenes.id, id));
    return scene || undefined;
  }

  async getScenesByTimelineId(timelineId: string): Promise<Scene[]> {
    return await db.select().from(scenes)
      .where(eq(scenes.timelineId, timelineId))
      .orderBy(scenes.sceneNumber);
  }

  async createScene(sceneData: InsertScene & { timelineId: string }): Promise<Scene> {
    // Get timeline bounds for validation
    const timeline = await this.getTimeline(sceneData.timelineId);
    if (!timeline) {
      throw new ValidationError('Timeline not found', ['Invalid timelineId']);
    }
    
    const timelineBounds = {
      startFrame: 0,
      endFrame: timeline.totalFrames || 0
    };
    
    // Validate frame ranges against timeline
    const violations = validateFrameRange(sceneData, timelineBounds);
    if (violations.length > 0) {
      throw new ValidationError('Scene validation failed', violations);
    }
    
    const [scene] = await db.insert(scenes).values(sceneData).returning();
    return scene;
  }

  async updateScene(id: string, updates: UpdateScene): Promise<Scene | undefined> {
    // Get current scene and its timeline for validation
    const current = await this.getScene(id);
    if (!current) return undefined;
    
    const timeline = await this.getTimeline(current.timelineId!);
    if (!timeline) return undefined;
    
    const timelineBounds = {
      startFrame: 0,
      endFrame: timeline.totalFrames || 0
    };
    
    // Merge current data with updates for validation
    const mergedData = { ...current, ...updates };
    const violations = validateFrameRange(mergedData, timelineBounds);
    if (violations.length > 0) {
      throw new ValidationError('Scene validation failed', violations);
    }
    
    const [scene] = await db.update(scenes)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(scenes.id, id))
      .returning();
    return scene || undefined;
  }

  async deleteScene(id: string): Promise<boolean> {
    return await db.transaction(async (tx) => {
      // Get all layers for this scene
      const layersInScene = await tx.select().from(layers).where(eq(layers.sceneId, id));
      
      // Delete keyframes for all layers and their visual elements
      for (const layer of layersInScene) {
        // Delete layer keyframes
        await tx.delete(keyframes).where(eq(keyframes.layerId, layer.id));
        
        // Get visual elements for this layer
        const elements = await tx.select().from(visualElements).where(eq(visualElements.layerId, layer.id));
        for (const element of elements) {
          // Delete element keyframes
          await tx.delete(keyframes).where(eq(keyframes.visualElementId, element.id));
        }
        
        // Delete visual elements
        await tx.delete(visualElements).where(eq(visualElements.layerId, layer.id));
      }
      
      // Delete layers
      await tx.delete(layers).where(eq(layers.sceneId, id));
      
      // Get audio tracks for this scene and delete their keyframes
      const audioTracksInScene = await tx.select().from(audioTracks).where(eq(audioTracks.sceneId, id));
      for (const track of audioTracksInScene) {
        await tx.delete(keyframes).where(eq(keyframes.audioTrackId, track.id));
      }
      
      // Delete audio tracks
      await tx.delete(audioTracks).where(eq(audioTracks.sceneId, id));
      
      // Finally delete the scene
      const result = await tx.delete(scenes).where(eq(scenes.id, id));
      return (result.rowCount ?? 0) > 0;
    });
  }

  // Layer operations
  async getLayer(id: string): Promise<Layer | undefined> {
    const result = await db.select().from(layers).where(eq(layers.id, id));
    return result[0] as Layer | undefined;
  }

  async getLayersBySceneId(sceneId: string): Promise<Layer[]> {
    const result = await db.select().from(layers)
      .where(eq(layers.sceneId, sceneId))
      .orderBy(layers.layerNumber);
    return result as Layer[];
  }

  async getLayersByParentId(parentLayerId: string): Promise<Layer[]> {
    const result = await db.select().from(layers)
      .where(eq(layers.parentLayerId, parentLayerId))
      .orderBy(layers.layerNumber);
    return result as Layer[];
  }

  async createLayer(layerData: InsertLayer & { sceneId: string }): Promise<Layer> {
    // Validate parent layer if specified
    if ((layerData as any).parentLayerId) {
      const parentLayer = await this.getLayer((layerData as any).parentLayerId);
      if (!parentLayer) {
        throw new ValidationError('Parent layer not found', ['Invalid parentLayerId']);
      }
      
      // Parent layer must be in the same scene
      if (parentLayer.sceneId !== layerData.sceneId) {
        throw new ValidationError('Parent layer must be in the same scene', ['Invalid parent-child relationship']);
      }
    }
    
    const result = await db.insert(layers).values(layerData as any).returning();
    if (Array.isArray(result) && result.length > 0) {
      return result[0] as Layer;
    }
    throw new Error('Failed to create layer');
  }

  async updateLayer(id: string, updates: UpdateLayer): Promise<Layer | undefined> {
    const current = await this.getLayer(id);
    if (!current) return undefined;
    
    // Validate parent layer if being updated
    if ((updates as any).parentLayerId) {
      // Prevent circular references
      if ((updates as any).parentLayerId === id) {
        throw new ValidationError('Cannot set layer as its own parent', ['Circular reference']);
      }
      
      const parentLayer = await this.getLayer((updates as any).parentLayerId);
      if (!parentLayer) {
        throw new ValidationError('Parent layer not found', ['Invalid parentLayerId']);
      }
      
      // Parent layer must be in the same scene
      if (parentLayer.sceneId !== current.sceneId) {
        throw new ValidationError('Parent layer must be in the same scene', ['Invalid parent-child relationship']);
      }
      
      // Check for deeper circular references
      let checkParent: Layer | undefined = parentLayer;
      while (checkParent && (checkParent as any).parentLayerId) {
        if ((checkParent as any).parentLayerId === id) {
          throw new ValidationError('Cannot create circular reference', ['Circular reference']);
        }
        checkParent = await this.getLayer((checkParent as any).parentLayerId);
      }
    }
    
    const result = await db.update(layers)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(layers.id, id))
      .returning();
    return result[0] as Layer | undefined;
  }

  async deleteLayer(id: string): Promise<boolean> {
    return await db.transaction(async (tx) => {
      // Get all child layers
      const childLayers = await tx.select().from(layers).where(eq(layers.parentLayerId, id));
      
      // Recursively delete child layers
      for (const childLayer of childLayers) {
        await this.deleteLayer(childLayer.id);
      }
      
      // Delete layer keyframes
      await tx.delete(keyframes).where(eq(keyframes.layerId, id));
      
      // Get visual elements for this layer
      const elements = await tx.select().from(visualElements).where(eq(visualElements.layerId, id));
      for (const element of elements) {
        // Delete element keyframes
        await tx.delete(keyframes).where(eq(keyframes.visualElementId, element.id));
      }
      
      // Delete visual elements
      await tx.delete(visualElements).where(eq(visualElements.layerId, id));
      
      // Finally delete the layer
      const result = await tx.delete(layers).where(eq(layers.id, id));
      return (result.rowCount ?? 0) > 0;
    });
  }

  // Visual Element operations
  async getVisualElement(id: string): Promise<VisualElement | undefined> {
    const [element] = await db.select().from(visualElements).where(eq(visualElements.id, id));
    return element || undefined;
  }

  async getVisualElementsByLayerId(layerId: string): Promise<VisualElement[]> {
    return await db.select().from(visualElements)
      .where(eq(visualElements.layerId, layerId))
      .orderBy(visualElements.startFrame, visualElements.zIndex);
  }

  async getVisualElementsBySceneId(sceneId: string): Promise<VisualElement[]> {
    return await db.select({
      id: visualElements.id,
      layerId: visualElements.layerId,
      elementType: visualElements.elementType,
      name: visualElements.name,
      startFrame: visualElements.startFrame,
      endFrame: visualElements.endFrame,
      duration: visualElements.duration,
      content: visualElements.content,
      style: visualElements.style,
      isVisible: visualElements.isVisible,
      isLocked: visualElements.isLocked,
      zIndex: visualElements.zIndex,
      createdAt: visualElements.createdAt,
      updatedAt: visualElements.updatedAt,
    })
    .from(visualElements)
    .leftJoin(layers, eq(visualElements.layerId, layers.id))
    .where(eq(layers.sceneId, sceneId))
    .orderBy(visualElements.startFrame, visualElements.zIndex);
  }

  async createVisualElement(elementData: InsertVisualElement & { layerId: string }): Promise<VisualElement> {
    // Get layer and scene bounds for validation
    const layer = await this.getLayer(elementData.layerId);
    if (!layer) {
      throw new ValidationError('Layer not found', ['Invalid layerId']);
    }
    
    const scene = await this.getScene(layer.sceneId!);
    if (!scene) {
      throw new ValidationError('Scene not found', ['Invalid scene for layer']);
    }
    
    const sceneBounds = {
      startFrame: scene.startFrame || 0,
      endFrame: scene.endFrame || 0
    };
    
    // Validate frame ranges against scene
    const violations = validateFrameRange(elementData, sceneBounds);
    if (violations.length > 0) {
      throw new ValidationError('Visual element validation failed', violations);
    }
    
    const result = await db.insert(visualElements).values(elementData as any).returning();
    return result[0] as VisualElement;
  }

  async updateVisualElement(id: string, updates: UpdateVisualElement): Promise<VisualElement | undefined> {
    // Get current element, layer, and scene for validation
    const current = await this.getVisualElement(id);
    if (!current) return undefined;
    
    const layer = await this.getLayer(current.layerId!);
    if (!layer) return undefined;
    
    const scene = await this.getScene(layer.sceneId!);
    if (!scene) return undefined;
    
    const sceneBounds = {
      startFrame: scene.startFrame || 0,
      endFrame: scene.endFrame || 0
    };
    
    // Merge current data with updates for validation
    const mergedData = { ...current, ...updates };
    const violations = validateFrameRange(mergedData, sceneBounds);
    if (violations.length > 0) {
      throw new ValidationError('Visual element validation failed', violations);
    }
    
    const result = await db.update(visualElements)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(visualElements.id, id))
      .returning();
    return result[0] as VisualElement | undefined;
  }

  async deleteVisualElement(id: string): Promise<boolean> {
    return await db.transaction(async (tx) => {
      // Delete element keyframes
      await tx.delete(keyframes).where(eq(keyframes.visualElementId, id));
      
      // Delete the visual element
      const result = await tx.delete(visualElements).where(eq(visualElements.id, id));
      return (result.rowCount ?? 0) > 0;
    });
  }

  // Audio Track operations
  async getAudioTrack(id: string): Promise<AudioTrack | undefined> {
    const [track] = await db.select().from(audioTracks).where(eq(audioTracks.id, id));
    return track || undefined;
  }

  async getAudioTracksBySceneId(sceneId: string): Promise<AudioTrack[]> {
    return await db.select().from(audioTracks)
      .where(eq(audioTracks.sceneId, sceneId))
      .orderBy(audioTracks.trackNumber, audioTracks.startFrame);
  }

  async createAudioTrack(trackData: InsertAudioTrack & { sceneId: string }): Promise<AudioTrack> {
    // Get scene bounds for validation
    const scene = await this.getScene(trackData.sceneId);
    if (!scene) {
      throw new ValidationError('Scene not found', ['Invalid sceneId']);
    }
    
    const sceneBounds = {
      startFrame: scene.startFrame || 0,
      endFrame: scene.endFrame || 0
    };
    
    // Validate frame ranges against scene
    const violations = validateFrameRange(trackData, sceneBounds);
    if (violations.length > 0) {
      throw new ValidationError('Audio track validation failed', violations);
    }
    
    const result = await db.insert(audioTracks).values(trackData as any).returning();
    return result[0] as AudioTrack;
  }

  async updateAudioTrack(id: string, updates: UpdateAudioTrack): Promise<AudioTrack | undefined> {
    // Get current track and scene for validation
    const current = await this.getAudioTrack(id);
    if (!current) return undefined;
    
    const scene = await this.getScene(current.sceneId!);
    if (!scene) return undefined;
    
    const sceneBounds = {
      startFrame: scene.startFrame || 0,
      endFrame: scene.endFrame || 0
    };
    
    // Merge current data with updates for validation
    const mergedData = { ...current, ...updates };
    const violations = validateFrameRange(mergedData, sceneBounds);
    if (violations.length > 0) {
      throw new ValidationError('Audio track validation failed', violations);
    }
    
    const result = await db.update(audioTracks)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(audioTracks.id, id))
      .returning();
    return result[0] as AudioTrack | undefined;
  }

  async deleteAudioTrack(id: string): Promise<boolean> {
    return await db.transaction(async (tx) => {
      // Delete track keyframes
      await tx.delete(keyframes).where(eq(keyframes.audioTrackId, id));
      
      // Delete the audio track
      const result = await tx.delete(audioTracks).where(eq(audioTracks.id, id));
      return (result.rowCount ?? 0) > 0;
    });
  }

  // Keyframe operations
  async getKeyframe(id: string): Promise<Keyframe | undefined> {
    const [keyframe] = await db.select().from(keyframes).where(eq(keyframes.id, id));
    return keyframe || undefined;
  }

  async getKeyframesByVisualElementId(visualElementId: string): Promise<Keyframe[]> {
    return await db.select().from(keyframes)
      .where(eq(keyframes.visualElementId, visualElementId))
      .orderBy(keyframes.frame);
  }

  async getKeyframesByAudioTrackId(audioTrackId: string): Promise<Keyframe[]> {
    return await db.select().from(keyframes)
      .where(eq(keyframes.audioTrackId, audioTrackId))
      .orderBy(keyframes.frame);
  }

  async getKeyframesByLayerId(layerId: string): Promise<Keyframe[]> {
    return await db.select().from(keyframes)
      .where(eq(keyframes.layerId, layerId))
      .orderBy(keyframes.frame);
  }

  async getKeyframesByProperty(elementId: string, property: string): Promise<Keyframe[]> {
    return await db.select().from(keyframes)
      .where(and(
        eq(keyframes.property, property),
        sql`(${keyframes.visualElementId} = ${elementId} OR ${keyframes.audioTrackId} = ${elementId} OR ${keyframes.layerId} = ${elementId})`
      ))
      .orderBy(keyframes.frame);
  }

  async createKeyframe(keyframeData: InsertKeyframe & { visualElementId?: string; audioTrackId?: string; layerId?: string }): Promise<Keyframe> {
    // Validate that at least one element reference exists
    if (!keyframeData.visualElementId && !keyframeData.audioTrackId && !keyframeData.layerId) {
      throw new ValidationError('Keyframe must be associated with an element', ['Missing element reference']);
    }
    
    // Validate frame is within bounds of the associated element
    let elementBounds: { startFrame?: number; endFrame?: number } | null = null;
    
    if (keyframeData.visualElementId) {
      const element = await this.getVisualElement(keyframeData.visualElementId);
      if (!element) {
        throw new ValidationError('Visual element not found', ['Invalid visualElementId']);
      }
      elementBounds = { startFrame: element.startFrame || 0, endFrame: element.endFrame || 0 };
    } else if (keyframeData.audioTrackId) {
      const track = await this.getAudioTrack(keyframeData.audioTrackId);
      if (!track) {
        throw new ValidationError('Audio track not found', ['Invalid audioTrackId']);
      }
      elementBounds = { startFrame: track.startFrame || 0, endFrame: track.endFrame || 0 };
    } else if (keyframeData.layerId) {
      const layer = await this.getLayer(keyframeData.layerId);
      if (!layer) {
        throw new ValidationError('Layer not found', ['Invalid layerId']);
      }
      // For layer keyframes, use the scene bounds
      const scene = await this.getScene(layer.sceneId!);
      if (scene) {
        elementBounds = { startFrame: scene.startFrame || 0, endFrame: scene.endFrame || 0 };
      }
    }
    
    // Validate keyframe frame is within element bounds
    if (elementBounds && keyframeData.frame !== undefined) {
      if (keyframeData.frame < (elementBounds.startFrame || 0) || 
          keyframeData.frame > (elementBounds.endFrame || 0)) {
        throw new ValidationError('Keyframe frame out of bounds', 
          [`Frame ${keyframeData.frame} must be between ${elementBounds.startFrame} and ${elementBounds.endFrame}`]);
      }
    }
    
    const [keyframe] = await db.insert(keyframes).values(keyframeData).returning();
    return keyframe;
  }

  async updateKeyframe(id: string, updates: UpdateKeyframe): Promise<Keyframe | undefined> {
    const current = await this.getKeyframe(id);
    if (!current) return undefined;
    
    // If frame is being updated, validate bounds
    if (updates.frame !== undefined) {
      let elementBounds: { startFrame?: number; endFrame?: number } | null = null;
      
      if (current.visualElementId) {
        const element = await this.getVisualElement(current.visualElementId);
        if (element) {
          elementBounds = { startFrame: element.startFrame || 0, endFrame: element.endFrame || 0 };
        }
      } else if (current.audioTrackId) {
        const track = await this.getAudioTrack(current.audioTrackId);
        if (track) {
          elementBounds = { startFrame: track.startFrame || 0, endFrame: track.endFrame || 0 };
        }
      } else if (current.layerId) {
        const layer = await this.getLayer(current.layerId);
        if (layer) {
          const scene = await this.getScene(layer.sceneId!);
          if (scene) {
            elementBounds = { startFrame: scene.startFrame || 0, endFrame: scene.endFrame || 0 };
          }
        }
      }
      
      if (elementBounds && (updates.frame < (elementBounds.startFrame || 0) || 
          updates.frame > (elementBounds.endFrame || 0))) {
        throw new ValidationError('Keyframe frame out of bounds', 
          [`Frame ${updates.frame} must be between ${elementBounds.startFrame} and ${elementBounds.endFrame}`]);
      }
    }
    
    const [keyframe] = await db.update(keyframes)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(keyframes.id, id))
      .returning();
    return keyframe || undefined;
  }

  async deleteKeyframe(id: string): Promise<boolean> {
    const result = await db.delete(keyframes).where(eq(keyframes.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async deleteKeyframesByElement(elementId: string, elementType: 'visual' | 'audio' | 'layer'): Promise<boolean> {
    let result;
    
    if (elementType === 'visual') {
      result = await db.delete(keyframes).where(eq(keyframes.visualElementId, elementId));
    } else if (elementType === 'audio') {
      result = await db.delete(keyframes).where(eq(keyframes.audioTrackId, elementId));
    } else if (elementType === 'layer') {
      result = await db.delete(keyframes).where(eq(keyframes.layerId, elementId));
    } else {
      return false;
    }
    
    return (result.rowCount ?? 0) >= 0;
  }

  // Animation Curve operations
  async getAnimationCurve(id: string): Promise<AnimationCurve | undefined> {
    const [curve] = await db.select().from(animationCurves).where(eq(animationCurves.id, id));
    return curve || undefined;
  }

  async getAnimationCurves(): Promise<AnimationCurve[]> {
    return await db.select().from(animationCurves)
      .where(eq(animationCurves.isBuiltIn, true))
      .orderBy(animationCurves.name);
  }

  async getAnimationCurvesByUserId(userId: string): Promise<AnimationCurve[]> {
    return await db.select().from(animationCurves)
      .where(eq(animationCurves.createdById, userId))
      .orderBy(animationCurves.name);
  }

  async createAnimationCurve(curveData: InsertAnimationCurve & { createdById: string }): Promise<AnimationCurve> {
    const result = await db.insert(animationCurves).values(curveData as any).returning();
    return result[0] as AnimationCurve;
  }

  async updateAnimationCurve(id: string, updates: UpdateAnimationCurve): Promise<AnimationCurve | undefined> {
    const result = await db.update(animationCurves)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(animationCurves.id, id))
      .returning();
    return result[0] as AnimationCurve | undefined;
  }

  async deleteAnimationCurve(id: string): Promise<boolean> {
    const result = await db.delete(animationCurves).where(eq(animationCurves.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // ========= TTS STORAGE IMPLEMENTATIONS =========

  // TTS Voice operations
  async getTtsVoice(id: string): Promise<TtsVoice | undefined> {
    const [voice] = await db.select().from(ttsVoices).where(eq(ttsVoices.id, id));
    return voice || undefined;
  }

  async getTtsVoiceByVoiceId(voiceId: string): Promise<TtsVoice | undefined> {
    const [voice] = await db.select().from(ttsVoices).where(eq(ttsVoices.voiceId, voiceId));
    return voice || undefined;
  }

  async getTtsVoices(filters?: { category?: string; language?: string; gender?: string; isActive?: boolean }): Promise<TtsVoice[]> {
    let query = db.select().from(ttsVoices);
    
    if (filters?.isActive !== undefined) {
      query = query.where(eq(ttsVoices.isActive, filters.isActive));
    }
    if (filters?.category) {
      query = query.where(eq(ttsVoices.category, filters.category));
    }
    if (filters?.language) {
      query = query.where(eq(ttsVoices.language, filters.language));
    }
    if (filters?.gender) {
      query = query.where(eq(ttsVoices.gender, filters.gender));
    }
    
    return await query.orderBy(ttsVoices.name);
  }

  async createTtsVoice(voice: InsertTtsVoice): Promise<TtsVoice> {
    const [result] = await db.insert(ttsVoices).values(voice as any).returning();
    return result as TtsVoice;
  }

  async updateTtsVoice(id: string, updates: UpdateTtsVoice): Promise<TtsVoice | undefined> {
    const [result] = await db.update(ttsVoices)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(ttsVoices.id, id))
      .returning();
    return result as TtsVoice | undefined;
  }

  async deleteTtsVoice(id: string): Promise<boolean> {
    const result = await db.delete(ttsVoices).where(eq(ttsVoices.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async syncTtsVoicesFromAPI(voices: InsertTtsVoice[]): Promise<void> {
    for (const voice of voices) {
      const existing = await this.getTtsVoiceByVoiceId(voice.voiceId);
      
      if (existing) {
        await this.updateTtsVoice(existing.id, {
          name: voice.name,
          description: voice.description,
          category: voice.category,
          language: voice.language,
          accent: voice.accent,
          age: voice.age,
          gender: voice.gender,
          useCase: voice.useCase,
          previewUrl: voice.previewUrl,
          settings: voice.settings,
          isPremium: voice.isPremium,
        });
      } else {
        await this.createTtsVoice(voice);
      }
    }
  }

  // TTS Job operations
  async getTtsJob(id: string): Promise<TtsJob | undefined> {
    const [job] = await db.select().from(ttsJobs).where(eq(ttsJobs.id, id));
    return job || undefined;
  }

  async getTtsJobsByUserId(userId: string, options?: { status?: string; limit?: number; offset?: number }): Promise<TtsJob[]> {
    let query = db.select().from(ttsJobs).where(eq(ttsJobs.userId, userId));
    
    if (options?.status) {
      query = query.where(eq(ttsJobs.status, options.status));
    }
    
    query = query.orderBy(desc(ttsJobs.createdAt));
    
    if (options?.limit) {
      query = query.limit(options.limit);
    }
    if (options?.offset) {
      query = query.offset(options.offset);
    }
    
    return await query;
  }

  async getTtsJobsByProjectId(projectId: string): Promise<TtsJob[]> {
    return await db.select().from(ttsJobs)
      .where(eq(ttsJobs.projectId, projectId))
      .orderBy(desc(ttsJobs.createdAt));
  }

  async getTtsJobsBySceneId(sceneId: string): Promise<TtsJob[]> {
    return await db.select().from(ttsJobs)
      .where(eq(ttsJobs.sceneId, sceneId))
      .orderBy(desc(ttsJobs.createdAt));
  }

  async getTtsJobsByStatus(status: string): Promise<TtsJob[]> {
    return await db.select().from(ttsJobs)
      .where(eq(ttsJobs.status, status))
      .orderBy(ttsJobs.createdAt);
  }

  async createTtsJob(job: InsertTtsJob & { userId: string; projectId?: string; sceneId?: string }): Promise<TtsJob> {
    const [result] = await db.insert(ttsJobs).values(job as any).returning();
    return result as TtsJob;
  }

  async updateTtsJob(id: string, updates: UpdateTtsJob): Promise<TtsJob | undefined> {
    const [result] = await db.update(ttsJobs)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(ttsJobs.id, id))
      .returning();
    return result as TtsJob | undefined;
  }

  async deleteTtsJob(id: string): Promise<boolean> {
    const result = await db.delete(ttsJobs).where(eq(ttsJobs.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // TTS Cache operations
  async getTtsCache(id: string): Promise<TtsCache | undefined> {
    const [cache] = await db.select().from(ttsCache).where(eq(ttsCache.id, id));
    return cache || undefined;
  }

  async getTtsCacheByCacheKey(cacheKey: string): Promise<TtsCache | undefined> {
    const [cache] = await db.select().from(ttsCache).where(eq(ttsCache.cacheKey, cacheKey));
    return cache || undefined;
  }

  async getTtsCacheByTextHash(textHash: string, settingsHash: string): Promise<TtsCache[]> {
    return await db.select().from(ttsCache)
      .where(and(
        eq(ttsCache.textHash, textHash),
        eq(ttsCache.settingsHash, settingsHash)
      ))
      .orderBy(desc(ttsCache.lastAccessedAt));
  }

  async createTtsCache(cache: InsertTtsCache): Promise<TtsCache> {
    const [result] = await db.insert(ttsCache).values(cache as any).returning();
    return result as TtsCache;
  }

  async updateTtsCache(id: string, updates: UpdateTtsCache): Promise<TtsCache | undefined> {
    const [result] = await db.update(ttsCache)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(ttsCache.id, id))
      .returning();
    return result as TtsCache | undefined;
  }

  async deleteTtsCache(id: string): Promise<boolean> {
    const result = await db.delete(ttsCache).where(eq(ttsCache.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async cleanupExpiredTtsCache(expirationHours: number = 168): Promise<number> { // 7 days default
    const expirationTime = new Date();
    expirationTime.setHours(expirationTime.getHours() - expirationHours);
    
    const result = await db.delete(ttsCache)
      .where(sql`${ttsCache.lastAccessedAt} < ${expirationTime}`);
    
    return result.rowCount ?? 0;
  }

  // TTS Config operations
  async getTtsConfig(id: string): Promise<TtsConfig | undefined> {
    const [config] = await db.select().from(ttsConfigs).where(eq(ttsConfigs.id, id));
    return config || undefined;
  }

  async getTtsConfigByUserId(userId: string, projectId?: string): Promise<TtsConfig | undefined> {
    let query = db.select().from(ttsConfigs).where(eq(ttsConfigs.userId, userId));
    
    if (projectId) {
      query = query.where(eq(ttsConfigs.projectId, projectId));
    }
    
    const [config] = await query.orderBy(desc(ttsConfigs.updatedAt));
    return config || undefined;
  }

  async getTtsConfigsByUserId(userId: string): Promise<TtsConfig[]> {
    return await db.select().from(ttsConfigs)
      .where(eq(ttsConfigs.userId, userId))
      .orderBy(desc(ttsConfigs.updatedAt));
  }

  async createTtsConfig(config: InsertTtsConfig & { userId: string; projectId?: string }): Promise<TtsConfig> {
    const [result] = await db.insert(ttsConfigs).values(config as any).returning();
    return result as TtsConfig;
  }

  async updateTtsConfig(id: string, updates: UpdateTtsConfig): Promise<TtsConfig | undefined> {
    const [result] = await db.update(ttsConfigs)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(ttsConfigs.id, id))
      .returning();
    return result as TtsConfig | undefined;
  }

  async deleteTtsConfig(id: string): Promise<boolean> {
    const result = await db.delete(ttsConfigs).where(eq(ttsConfigs.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // ========= REMOTION RENDER OPERATIONS IMPLEMENTATION =========
  
  // Render Job operations
  async getRenderJob(id: string): Promise<RenderJob | undefined> {
    const [job] = await db.select().from(renderJobs).where(eq(renderJobs.id, id));
    return job || undefined;
  }

  async getRenderJobsByUserId(userId: string, options?: { status?: string; limit?: number; offset?: number }): Promise<RenderJob[]> {
    let query = db.select().from(renderJobs).where(eq(renderJobs.userId, userId));
    
    if (options?.status) {
      query = query.where(and(eq(renderJobs.userId, userId), eq(renderJobs.status, options.status))) as any;
    }
    
    query = query.orderBy(desc(renderJobs.createdAt)) as any;
    
    if (options?.limit) {
      query = query.limit(options.limit) as any;
    }
    
    if (options?.offset) {
      query = query.offset(options.offset) as any;
    }
    
    return await query;
  }

  async getRenderJobsByProjectId(projectId: string): Promise<RenderJob[]> {
    return await db.select().from(renderJobs)
      .where(eq(renderJobs.projectId, projectId))
      .orderBy(desc(renderJobs.createdAt));
  }

  async getRenderJobsByTimelineId(timelineId: string): Promise<RenderJob[]> {
    return await db.select().from(renderJobs)
      .where(eq(renderJobs.timelineId, timelineId))
      .orderBy(desc(renderJobs.createdAt));
  }

  async getRenderJobsByStatus(status: string): Promise<RenderJob[]> {
    return await db.select().from(renderJobs)
      .where(eq(renderJobs.status, status))
      .orderBy(desc(renderJobs.createdAt));
  }

  async createRenderJob(job: InsertRenderJob & { userId: string; projectId: string; timelineId?: string }): Promise<RenderJob> {
    const [result] = await db.insert(renderJobs).values(job as any).returning();
    return result as RenderJob;
  }

  async updateRenderJob(id: string, updates: UpdateRenderJob): Promise<RenderJob | undefined> {
    const [result] = await db.update(renderJobs)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(renderJobs.id, id))
      .returning();
    return result as RenderJob | undefined;
  }

  async deleteRenderJob(id: string): Promise<boolean> {
    const result = await db.delete(renderJobs).where(eq(renderJobs.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async getActiveRenderJobs(): Promise<RenderJob[]> {
    return await db.select().from(renderJobs)
      .where(sql`${renderJobs.status} IN ('pending', 'queued', 'rendering')`)
      .orderBy(desc(renderJobs.priority), renderJobs.createdAt);
  }
  
  // Render Preset operations
  async getRenderPreset(id: string): Promise<RenderPreset | undefined> {
    const [preset] = await db.select().from(renderPresets).where(eq(renderPresets.id, id));
    return preset || undefined;
  }

  async getRenderPresets(userId?: string): Promise<RenderPreset[]> {
    if (userId) {
      return await db.select().from(renderPresets)
        .where(sql`${renderPresets.userId} = ${userId} OR ${renderPresets.isPublic} = true`)
        .orderBy(desc(renderPresets.useCount));
    }
    return await db.select().from(renderPresets)
      .where(eq(renderPresets.isPublic, true))
      .orderBy(desc(renderPresets.useCount));
  }

  async getRenderPresetsByCategory(category: string): Promise<RenderPreset[]> {
    return await db.select().from(renderPresets)
      .where(eq(renderPresets.category, category))
      .orderBy(desc(renderPresets.useCount));
  }

  async createRenderPreset(preset: InsertRenderPreset & { userId: string }): Promise<RenderPreset> {
    const [result] = await db.insert(renderPresets).values(preset as any).returning();
    return result as RenderPreset;
  }

  async updateRenderPreset(id: string, updates: UpdateRenderPreset): Promise<RenderPreset | undefined> {
    const [result] = await db.update(renderPresets)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(renderPresets.id, id))
      .returning();
    return result as RenderPreset | undefined;
  }

  async deleteRenderPreset(id: string): Promise<boolean> {
    const result = await db.delete(renderPresets).where(eq(renderPresets.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async getDefaultRenderPreset(): Promise<RenderPreset | undefined> {
    const [preset] = await db.select().from(renderPresets)
      .where(eq(renderPresets.isDefault, true))
      .limit(1);
    return preset || undefined;
  }
  
  // Render Cache operations
  async getRenderCache(id: string): Promise<RenderCache | undefined> {
    const [cache] = await db.select().from(renderCache).where(eq(renderCache.id, id));
    return cache || undefined;
  }

  async getRenderCacheByCacheKey(cacheKey: string): Promise<RenderCache | undefined> {
    const [cache] = await db.select().from(renderCache).where(eq(renderCache.cacheKey, cacheKey));
    return cache || undefined;
  }

  async getRenderCacheByProjectId(projectId: string): Promise<RenderCache[]> {
    return await db.select().from(renderCache)
      .where(eq(renderCache.projectId, projectId))
      .orderBy(desc(renderCache.createdAt));
  }

  async createRenderCache(cache: InsertRenderCache & { projectId: string }): Promise<RenderCache> {
    const [result] = await db.insert(renderCache).values(cache as any).returning();
    return result as RenderCache;
  }

  async updateRenderCache(id: string, updates: UpdateRenderCache): Promise<RenderCache | undefined> {
    const [result] = await db.update(renderCache)
      .set(updates as any)
      .where(eq(renderCache.id, id))
      .returning();
    return result as RenderCache | undefined;
  }

  async deleteRenderCache(id: string): Promise<boolean> {
    const result = await db.delete(renderCache).where(eq(renderCache.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async cleanExpiredRenderCache(): Promise<number> {
    const result = await db.delete(renderCache)
      .where(sql`${renderCache.expiresAt} < NOW()`);
    return result.rowCount ?? 0;
  }

  // ========= CAPTION/SUBTITLE OPERATIONS IMPLEMENTATION =========
  
  // Caption operations
  async getCaption(id: string): Promise<Caption | undefined> {
    const [caption] = await db.select().from(captions).where(eq(captions.id, id));
    return caption || undefined;
  }

  async getCaptionsByProjectId(projectId: string): Promise<Caption[]> {
    return await db.select().from(captions)
      .where(eq(captions.projectId, projectId))
      .orderBy(desc(captions.createdAt));
  }

  async getCaptionsByTimelineId(timelineId: string): Promise<Caption[]> {
    return await db.select().from(captions)
      .where(eq(captions.timelineId, timelineId))
      .orderBy(desc(captions.createdAt));
  }

  async getCaptionsBySceneId(sceneId: string): Promise<Caption[]> {
    return await db.select().from(captions)
      .where(eq(captions.sceneId, sceneId))
      .orderBy(desc(captions.createdAt));
  }

  async getCaptionByTtsJobId(ttsJobId: string): Promise<Caption | undefined> {
    const [caption] = await db.select().from(captions)
      .where(eq(captions.ttsJobId, ttsJobId))
      .limit(1);
    return caption || undefined;
  }

  async getCaptionsByUserId(userId: string, options?: { status?: string; limit?: number; offset?: number }): Promise<Caption[]> {
    let query = db.select().from(captions)
      .where(eq(captions.createdById, userId));
    
    if (options?.status) {
      query = query.where(eq(captions.status, options.status)) as any;
    }
    
    if (options?.limit) {
      query = query.limit(options.limit) as any;
    }
    
    if (options?.offset) {
      query = query.offset(options.offset) as any;
    }
    
    return await query.orderBy(desc(captions.createdAt));
  }

  async getCaptionsByStatus(status: string): Promise<Caption[]> {
    return await db.select().from(captions)
      .where(eq(captions.status, status))
      .orderBy(desc(captions.createdAt));
  }

  async createCaption(caption: InsertCaption & { projectId: string; createdById: string; timelineId?: string; sceneId?: string }): Promise<Caption> {
    const [result] = await db.insert(captions).values(caption as any).returning();
    return result as Caption;
  }

  async updateCaption(id: string, updates: UpdateCaption): Promise<Caption | undefined> {
    const [result] = await db.update(captions)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(captions.id, id))
      .returning();
    return result as Caption | undefined;
  }

  async deleteCaption(id: string): Promise<boolean> {
    // Also delete related segments
    await db.delete(captionSegments).where(eq(captionSegments.captionId, id));
    
    const result = await db.delete(captions).where(eq(captions.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async deleteCaptionsByProjectId(projectId: string): Promise<boolean> {
    // First get all caption IDs for this project
    const projectCaptions = await db.select({ id: captions.id })
      .from(captions)
      .where(eq(captions.projectId, projectId));
    
    const captionIds = projectCaptions.map(c => c.id);
    
    if (captionIds.length > 0) {
      // Delete segments first
      await db.delete(captionSegments)
        .where(sql`${captionSegments.captionId} = ANY(${captionIds})`);
      
      // Delete captions
      const result = await db.delete(captions).where(eq(captions.projectId, projectId));
      return (result.rowCount ?? 0) > 0;
    }
    
    return true;
  }
  
  // Caption Segment operations
  async getCaptionSegment(id: string): Promise<CaptionSegment | undefined> {
    const [segment] = await db.select().from(captionSegments).where(eq(captionSegments.id, id));
    return segment || undefined;
  }

  async getCaptionSegmentsByCaptionId(captionId: string): Promise<CaptionSegment[]> {
    return await db.select().from(captionSegments)
      .where(eq(captionSegments.captionId, captionId))
      .orderBy(captionSegments.sequenceNumber);
  }

  async getCaptionSegmentsByTimeRange(captionId: string, startTime: number, endTime: number): Promise<CaptionSegment[]> {
    return await db.select().from(captionSegments)
      .where(and(
        eq(captionSegments.captionId, captionId),
        sql`${captionSegments.startTime} <= ${endTime}`,
        sql`${captionSegments.endTime} >= ${startTime}`
      ))
      .orderBy(captionSegments.sequenceNumber);
  }

  async createCaptionSegment(segment: InsertCaptionSegment & { captionId: string }): Promise<CaptionSegment> {
    const [result] = await db.insert(captionSegments).values(segment as any).returning();
    return result as CaptionSegment;
  }

  async createCaptionSegments(segments: Array<InsertCaptionSegment & { captionId: string }>): Promise<CaptionSegment[]> {
    const results = await db.insert(captionSegments).values(segments as any).returning();
    return results as CaptionSegment[];
  }

  async updateCaptionSegment(id: string, updates: UpdateCaptionSegment): Promise<CaptionSegment | undefined> {
    const [result] = await db.update(captionSegments)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(captionSegments.id, id))
      .returning();
    return result as CaptionSegment | undefined;
  }

  async deleteCaptionSegment(id: string): Promise<boolean> {
    const result = await db.delete(captionSegments).where(eq(captionSegments.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async deleteCaptionSegmentsByCaptionId(captionId: string): Promise<boolean> {
    const result = await db.delete(captionSegments).where(eq(captionSegments.captionId, captionId));
    return (result.rowCount ?? 0) > 0;
  }
  
  // Caption Job operations
  async getCaptionJob(id: string): Promise<CaptionJob | undefined> {
    const [job] = await db.select().from(captionJobs).where(eq(captionJobs.id, id));
    return job || undefined;
  }

  async getCaptionJobsByUserId(userId: string, options?: { status?: string; limit?: number; offset?: number }): Promise<CaptionJob[]> {
    let query = db.select().from(captionJobs)
      .where(eq(captionJobs.userId, userId));
    
    if (options?.status) {
      query = query.where(eq(captionJobs.status, options.status)) as any;
    }
    
    if (options?.limit) {
      query = query.limit(options.limit) as any;
    }
    
    if (options?.offset) {
      query = query.offset(options.offset) as any;
    }
    
    return await query.orderBy(desc(captionJobs.createdAt));
  }

  async getCaptionJobsByProjectId(projectId: string): Promise<CaptionJob[]> {
    return await db.select().from(captionJobs)
      .where(eq(captionJobs.projectId, projectId))
      .orderBy(desc(captionJobs.createdAt));
  }

  async getCaptionJobByTtsJobId(ttsJobId: string): Promise<CaptionJob | undefined> {
    const [job] = await db.select().from(captionJobs)
      .where(eq(captionJobs.ttsJobId, ttsJobId))
      .limit(1);
    return job || undefined;
  }

  async getCaptionJobsByStatus(status: string): Promise<CaptionJob[]> {
    return await db.select().from(captionJobs)
      .where(eq(captionJobs.status, status))
      .orderBy(desc(captionJobs.createdAt));
  }

  async createCaptionJob(job: InsertCaptionJob & { userId: string; projectId: string; ttsJobId?: string }): Promise<CaptionJob> {
    const [result] = await db.insert(captionJobs).values(job as any).returning();
    return result as CaptionJob;
  }

  async updateCaptionJob(id: string, updates: UpdateCaptionJob): Promise<CaptionJob | undefined> {
    const [result] = await db.update(captionJobs)
      .set({ ...updates, updatedAt: new Date() } as any)
      .where(eq(captionJobs.id, id))
      .returning();
    return result as CaptionJob | undefined;
  }

  async deleteCaptionJob(id: string): Promise<boolean> {
    const result = await db.delete(captionJobs).where(eq(captionJobs.id, id));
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
