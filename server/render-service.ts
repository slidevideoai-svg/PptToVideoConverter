import { bundle } from "@remotion/bundler";
import { renderMedia, renderFrames, stitchFramesToVideo, getCompositions } from "@remotion/renderer";
import { createFFmpeg, fetchFile } from "@ffmpeg/ffmpeg";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import { storage } from "./storage";
import { notificationService } from "./notification-service";
import type { RenderJob, InsertRenderJob, UpdateRenderJob } from "@shared/schema";
import os from "os";

// Render service configuration
const RENDER_OUTPUT_DIR = "uploads/rendered";
const RENDER_CACHE_DIR = "uploads/render_cache";
const REMOTION_ENTRY_POINT = path.join(process.cwd(), "client/src/remotion/index.tsx");

interface RenderConfig {
  fps: number;
  width: number;
  height: number;
  codec: "h264" | "h265" | "vp9";
  crf?: number;
  pixelFormat?: "yuv420p" | "yuv444p";
  audioCodec?: "aac" | "mp3" | "opus";
  audioBitrate?: string;
}

interface RenderProgress {
  renderedFrames: number;
  encodedFrames: number;
  totalFrames: number;
  renderedDoneIn: string | null;
  encodedDoneIn: string | null;
  progress: number;
}

class RenderService {
  private activeJobs = new Map<string, { controller: AbortController; promise: Promise<void> }>();
  private progressCallbacks = new Map<string, (progress: RenderProgress) => void>();

  constructor() {
    // Ensure output directories exist
    this.initializeDirectories();
    // Start processing queue on initialization
    this.startQueueProcessor();
  }

  private async initializeDirectories() {
    try {
      await fs.mkdir(RENDER_OUTPUT_DIR, { recursive: true });
      await fs.mkdir(RENDER_CACHE_DIR, { recursive: true });
    } catch (error) {
      console.error("Failed to create render directories:", error);
    }
  }

  /**
   * Start processing render queue
   */
  private async startQueueProcessor() {
    setInterval(async () => {
      try {
        await this.processNextJob();
      } catch (error) {
        console.error("Queue processor error:", error);
      }
    }, 5000); // Check every 5 seconds
  }

  /**
   * Process next job in queue
   */
  private async processNextJob() {
    // Get pending jobs sorted by priority
    const activeJobs = await storage.getActiveRenderJobs();
    
    // Filter out jobs already being processed
    const pendingJobs = activeJobs.filter(job => !this.activeJobs.has(job.id));
    
    if (pendingJobs.length === 0) return;

    // Limit concurrent renders based on CPU cores
    const maxConcurrent = Math.max(1, os.cpus().length / 2);
    if (this.activeJobs.size >= maxConcurrent) return;

    // Process next job
    const job = pendingJobs[0];
    await this.processJob(job);
  }

  /**
   * Process a single render job
   */
  private async processJob(job: RenderJob) {
    const controller = new AbortController();
    
    const promise = this.executeRender(job, controller.signal);
    this.activeJobs.set(job.id, { controller, promise });

    try {
      await promise;
    } finally {
      this.activeJobs.delete(job.id);
    }
  }

  /**
   * Execute the actual render
   */
  private async executeRender(job: RenderJob, signal: AbortSignal): Promise<void> {
    try {
      // Update job status to rendering
      await storage.updateRenderJob(job.id, {
        status: "rendering",
        renderStartedAt: new Date(),
      });

      // Generate cache key based on project state
      const cacheKey = await this.generateCacheKey(job);
      
      // Check cache first
      const cachedResult = await this.checkCache(cacheKey);
      if (cachedResult && job.jobType !== "preview") {
        await this.useCachedResult(job, cachedResult);
        return;
      }

      // Parse resolution
      const [width, height] = job.resolution.split("x").map(Number);

      // Prepare render config
      const config: RenderConfig = {
        fps: job.fps,
        width,
        height,
        codec: job.codec as "h264" | "h265" | "vp9",
        crf: job.compressionLevel || 23,
        audioCodec: (job.audioCodec || "aac") as "aac" | "mp3" | "opus",
        audioBitrate: `${job.audioBitrate || 192}k`,
      };

      // Bundle Remotion project
      const bundleLocation = await this.bundleProject(signal);

      // Get composition info
      const compositions = await getCompositions(bundleLocation, {
        inputProps: await this.prepareInputProps(job),
      });

      const composition = compositions.find(c => c.id === "Main");
      if (!composition) {
        throw new Error("Main composition not found");
      }

      // Calculate frame range
      const startFrame = job.startFrame || 0;
      const endFrame = job.endFrame || composition.durationInFrames - 1;
      const totalFrames = endFrame - startFrame + 1;

      // Update total frames
      await storage.updateRenderJob(job.id, { totalFrames });

      // Generate output path
      const outputFileName = `${job.projectId}_${Date.now()}.${job.format}`;
      const outputPath = path.join(RENDER_OUTPUT_DIR, outputFileName);

      // Render video
      await renderMedia({
        composition,
        serveUrl: bundleLocation,
        codec: config.codec,
        outputLocation: outputPath,
        inputProps: await this.prepareInputProps(job),
        crf: config.crf,
        imageFormat: "jpeg",
        pixelFormat: config.pixelFormat || "yuv420p",
        audioCodec: config.audioCodec,
        audioBitrate: config.audioBitrate,
        from: startFrame,
        to: endFrame,
        onProgress: (progress) => {
          this.handleRenderProgress(job.id, progress);
        },
        cancelSignal: signal,
        concurrency: os.cpus().length,
        everyNthFrame: job.jobType === "preview" ? 2 : 1, // Skip frames for preview
      });

      // Get file size
      const stats = await fs.stat(outputPath);
      const fileSize = stats.size;

      // Generate thumbnail
      const thumbnailPath = await this.generateThumbnail(outputPath, job.format);

      // Save to cache
      if (job.jobType !== "preview") {
        await this.saveToCache(cacheKey, outputPath, job);
      }

      // Calculate render metrics
      const renderEndTime = new Date();
      const totalRenderTime = Math.floor(
        (renderEndTime.getTime() - (job.renderStartedAt?.getTime() || Date.now())) / 1000
      );

      // Update job as completed
      await storage.updateRenderJob(job.id, {
        status: "completed",
        progress: 100,
        outputUrl: `/api/render-jobs/${job.id}/download`,
        outputSize: fileSize,
        thumbnailUrl: thumbnailPath ? `/api/render-jobs/${job.id}/thumbnail` : undefined,
        duration: totalFrames / config.fps,
        renderCompletedAt: renderEndTime,
        totalRenderTime,
        framesPerSecond: totalFrames / totalRenderTime,
        cacheKey,
        usedCache: false,
        metadata: {
          remotionVersion: "4.0.0", // Get from package.json
          ffmpegVersion: "5.1.0", // Get from ffmpeg
          nodeVersion: process.version,
          renderSettings: config,
        },
      });

      // Send notification
      await notificationService.createNotification({
        userId: job.userId!,
        projectId: job.projectId,
        type: "export_complete",
        title: "Render Complete",
        message: `Your video has been rendered successfully (${job.resolution} @ ${job.fps}fps)`,
        metadata: {
          renderJobId: job.id,
          outputUrl: `/api/render-jobs/${job.id}/download`,
        },
      });

    } catch (error: any) {
      console.error("Render error:", error);
      
      // Update job as failed
      await storage.updateRenderJob(job.id, {
        status: "failed",
        errorMessage: error.message,
        errorStack: error.stack,
        retryCount: (job.retryCount || 0) + 1,
      });

      // Retry if under limit
      if ((job.retryCount || 0) < (job.maxRetries || 3)) {
        setTimeout(() => {
          storage.updateRenderJob(job.id, { status: "queued" });
        }, 5000 * Math.pow(2, job.retryCount || 0)); // Exponential backoff
      }

      // Send error notification
      await notificationService.createNotification({
        userId: job.userId!,
        projectId: job.projectId,
        type: "export_failed",
        title: "Render Failed",
        message: `Failed to render video: ${error.message}`,
        metadata: {
          renderJobId: job.id,
          error: error.message,
        },
      });
    }
  }

  /**
   * Bundle Remotion project
   */
  private async bundleProject(signal?: AbortSignal): Promise<string> {
    const bundleLocation = await bundle({
      entryPoint: REMOTION_ENTRY_POINT,
      onProgress: (progress) => {
        console.log(`Bundling: ${Math.floor(progress * 100)}%`);
      },
    });

    return bundleLocation;
  }

  /**
   * Prepare input props for Remotion composition
   */
  private async prepareInputProps(job: RenderJob): Promise<any> {
    // Fetch project data
    const project = await storage.getProject(job.projectId);
    if (!project) throw new Error("Project not found");

    // Fetch timeline
    const timelines = await storage.getTimelinesByProjectId(job.projectId);
    const timeline = timelines.find(t => t.id === job.timelineId) || timelines[0];
    if (!timeline) throw new Error("Timeline not found");

    // Fetch scenes
    const scenes = await storage.getScenesByTimelineId(timeline.id);

    // Build scene data with all elements
    const sceneData = await Promise.all(scenes.map(async (scene) => {
      const layers = await storage.getLayersBySceneId(scene.id);
      
      const layerData = await Promise.all(layers.map(async (layer) => {
        const visualElements = await storage.getVisualElementsByLayerId(layer.id);
        const keyframes = await Promise.all(
          visualElements.map(element => storage.getKeyframesByElementId(element.id))
        );
        
        return {
          ...layer,
          visualElements: visualElements.map((element, idx) => ({
            ...element,
            keyframes: keyframes[idx],
          })),
        };
      }));

      // Get audio tracks for this scene
      const audioTracks = await storage.getAudioTracksBySceneId(scene.id);

      return {
        ...scene,
        layers: layerData,
        audioTracks,
      };
    }));

    return {
      projectId: job.projectId,
      projectName: project.name,
      timeline: {
        ...timeline,
        scenes: sceneData,
      },
      renderSettings: {
        fps: job.fps,
        width: parseInt(job.resolution.split("x")[0]),
        height: parseInt(job.resolution.split("x")[1]),
        quality: job.quality,
      },
      startFrame: job.startFrame,
      endFrame: job.endFrame,
    };
  }

  /**
   * Handle render progress updates
   */
  private handleRenderProgress(jobId: string, progress: RenderProgress) {
    // Update database
    storage.updateRenderJob(jobId, {
      progress: Math.floor(progress.progress * 100),
      currentFrame: progress.renderedFrames,
      estimatedTimeRemaining: this.estimateTimeRemaining(progress),
    });

    // Call progress callback if registered
    const callback = this.progressCallbacks.get(jobId);
    if (callback) {
      callback(progress);
    }
  }

  /**
   * Estimate time remaining
   */
  private estimateTimeRemaining(progress: RenderProgress): number | null {
    if (!progress.renderedFrames || progress.renderedFrames === 0) return null;
    
    const framesRemaining = progress.totalFrames - progress.renderedFrames;
    const averageFrameTime = 
      (progress.renderedDoneIn ? parseInt(progress.renderedDoneIn) : 0) / progress.renderedFrames;
    
    return Math.ceil(framesRemaining * averageFrameTime / 1000); // Return in seconds
  }

  /**
   * Generate cache key for render job
   */
  private async generateCacheKey(job: RenderJob): Promise<string> {
    const project = await storage.getProject(job.projectId);
    const timeline = job.timelineId ? await storage.getTimeline(job.timelineId) : null;
    
    const cacheData = {
      projectId: job.projectId,
      projectUpdatedAt: project?.updatedAt,
      timelineUpdatedAt: timeline?.updatedAt,
      resolution: job.resolution,
      fps: job.fps,
      codec: job.codec,
      quality: job.quality,
      startFrame: job.startFrame,
      endFrame: job.endFrame,
    };

    return crypto
      .createHash("sha256")
      .update(JSON.stringify(cacheData))
      .digest("hex");
  }

  /**
   * Check if cached result exists
   */
  private async checkCache(cacheKey: string): Promise<string | null> {
    const cache = await storage.getRenderCacheByCacheKey(cacheKey);
    
    if (cache && cache.fileUrl) {
      // Check if file still exists
      try {
        await fs.access(cache.fileUrl);
        
        // Update cache hit count
        await storage.updateRenderCache(cache.id, {
          hitCount: (cache.hitCount || 0) + 1,
          lastAccessedAt: new Date(),
        });
        
        return cache.fileUrl;
      } catch {
        // File doesn't exist, remove from cache
        await storage.deleteRenderCache(cache.id);
      }
    }
    
    return null;
  }

  /**
   * Use cached result for render job
   */
  private async useCachedResult(job: RenderJob, cachedPath: string) {
    const stats = await fs.stat(cachedPath);
    
    await storage.updateRenderJob(job.id, {
      status: "completed",
      progress: 100,
      outputUrl: `/api/render-jobs/${job.id}/download`,
      outputSize: stats.size,
      renderCompletedAt: new Date(),
      totalRenderTime: 0,
      usedCache: true,
      cacheKey: await this.generateCacheKey(job),
      cacheHitRate: 100,
    });

    await notificationService.createNotification({
      userId: job.userId!,
      projectId: job.projectId,
      type: "export_complete",
      title: "Render Complete (Cached)",
      message: `Your video was retrieved from cache`,
      metadata: {
        renderJobId: job.id,
        outputUrl: `/api/render-jobs/${job.id}/download`,
      },
    });
  }

  /**
   * Save render result to cache
   */
  private async saveToCache(cacheKey: string, outputPath: string, job: RenderJob) {
    const stats = await fs.stat(outputPath);
    
    // Copy to cache directory
    const cacheFileName = `${cacheKey}.${job.format}`;
    const cachePath = path.join(RENDER_CACHE_DIR, cacheFileName);
    await fs.copyFile(outputPath, cachePath);

    // Save to database
    await storage.createRenderCache({
      projectId: job.projectId,
      cacheKey,
      cacheType: "full",
      fileUrl: cachePath,
      fileSize: stats.size,
      startFrame: job.startFrame,
      endFrame: job.endFrame,
      resolution: job.resolution,
      fps: job.fps,
      format: job.format,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    });
  }

  /**
   * Generate thumbnail for video
   */
  private async generateThumbnail(videoPath: string, format: string): Promise<string | null> {
    try {
      // For now, return null. Will implement with ffmpeg later
      return null;
    } catch (error) {
      console.error("Failed to generate thumbnail:", error);
      return null;
    }
  }

  /**
   * Create a new render job
   */
  async createRenderJob(
    userId: string,
    projectId: string,
    settings: Partial<InsertRenderJob>
  ): Promise<RenderJob> {
    // Get project to validate
    const project = await storage.getProject(projectId);
    if (!project) throw new Error("Project not found");

    // Get timeline
    const timelines = await storage.getTimelinesByProjectId(projectId);
    const timeline = timelines[0];
    if (!timeline) throw new Error("No timeline found for project");

    // Create render job
    const job = await storage.createRenderJob({
      ...settings,
      userId,
      projectId,
      timelineId: timeline.id,
      status: "queued",
    });

    return job;
  }

  /**
   * Cancel a render job
   */
  async cancelRenderJob(jobId: string): Promise<boolean> {
    const activeJob = this.activeJobs.get(jobId);
    
    if (activeJob) {
      // Abort active render
      activeJob.controller.abort();
      this.activeJobs.delete(jobId);
    }

    // Update status
    await storage.updateRenderJob(jobId, {
      status: "cancelled",
      errorMessage: "Render cancelled by user",
    });

    return true;
  }

  /**
   * Register progress callback for SSE
   */
  registerProgressCallback(jobId: string, callback: (progress: RenderProgress) => void) {
    this.progressCallbacks.set(jobId, callback);
  }

  /**
   * Unregister progress callback
   */
  unregisterProgressCallback(jobId: string) {
    this.progressCallbacks.delete(jobId);
  }

  /**
   * Get render job file path
   */
  async getRenderJobFilePath(jobId: string): Promise<string | null> {
    const job = await storage.getRenderJob(jobId);
    
    if (!job || !job.outputUrl) return null;

    // Extract filename from URL
    const fileName = job.outputUrl.split("/").pop();
    if (!fileName) return null;

    const filePath = path.join(RENDER_OUTPUT_DIR, fileName);
    
    // Check if file exists
    try {
      await fs.access(filePath);
      return filePath;
    } catch {
      return null;
    }
  }

  /**
   * Clean up old render cache
   */
  async cleanupCache() {
    const deletedCount = await storage.cleanExpiredRenderCache();
    console.log(`Cleaned up ${deletedCount} expired cache entries`);

    // Also clean up orphaned files
    try {
      const files = await fs.readdir(RENDER_CACHE_DIR);
      for (const file of files) {
        const filePath = path.join(RENDER_CACHE_DIR, file);
        const stats = await fs.stat(filePath);
        
        // Delete files older than 30 days
        if (Date.now() - stats.mtime.getTime() > 30 * 24 * 60 * 60 * 1000) {
          await fs.unlink(filePath);
        }
      }
    } catch (error) {
      console.error("Failed to cleanup cache files:", error);
    }
  }
}

// Export singleton instance
export const renderService = new RenderService();