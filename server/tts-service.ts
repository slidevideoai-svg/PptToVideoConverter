import { EventEmitter } from "events";
import crypto from "crypto";
import { storage } from "./storage";
import { notificationService } from "./notification-service";
import elevenLabsService, { TTSGenerationRequest, TTSGenerationResponse } from "./elevenlabs-service";
import { captionService } from "./caption-service";
import type { TtsJob, TtsCache, InsertTtsJob, UpdateTtsJob, InsertTtsCache } from "@shared/schema";

export interface TTSJobQueueItem {
  job: TtsJob;
  retryCount: number;
  startTime?: Date;
  endTime?: Date;
}

export interface TTSProgress {
  jobId: string;
  stage: 'queued' | 'processing' | 'caching' | 'completed' | 'failed';
  progress: number;
  message: string;
  estimatedTimeRemaining?: number;
}

class TTSService extends EventEmitter {
  private queue: TTSJobQueueItem[] = [];
  private currentJob: TTSJobQueueItem | null = null;
  private isProcessing = false;
  private maxConcurrentJobs = 1; // Process one TTS job at a time to avoid rate limits

  constructor() {
    super();
    this.startQueue();
  }

  /**
   * Generate hash for caching purposes
   */
  private generateCacheKey(job: TtsJob): string {
    const cacheData = {
      text: job.text,
      voiceId: job.voiceId,
      speed: job.speed,
      pitch: job.pitch,
      stability: job.stability,
      similarityBoost: job.similarityBoost,
      style: job.style,
      useSpeakerBoost: job.useSpeakerBoost,
    };
    
    return crypto.createHash('sha256')
      .update(JSON.stringify(cacheData))
      .digest('hex');
  }

  /**
   * Generate text hash for cache lookup
   */
  private generateTextHash(text: string): string {
    return crypto.createHash('sha256')
      .update(text.trim().toLowerCase())
      .digest('hex');
  }

  /**
   * Generate settings hash
   */
  private generateSettingsHash(job: TtsJob): string {
    const settings = {
      voiceId: job.voiceId,
      speed: job.speed,
      pitch: job.pitch,
      stability: job.stability,
      similarityBoost: job.similarityBoost,
      style: job.style,
      useSpeakerBoost: job.useSpeakerBoost,
    };
    
    return crypto.createHash('sha256')
      .update(JSON.stringify(settings))
      .digest('hex');
  }

  /**
   * Check cache for existing audio
   */
  private async checkCache(job: TtsJob): Promise<TtsCache | null> {
    try {
      const cacheKey = this.generateCacheKey(job);
      return await storage.getTtsCacheByCacheKey(cacheKey);
    } catch (error) {
      console.error('Error checking cache:', error);
      return null;
    }
  }

  /**
   * Save generated audio to cache
   */
  private async saveToCache(job: TtsJob, response: TTSGenerationResponse): Promise<void> {
    try {
      const cacheKey = this.generateCacheKey(job);
      const textHash = this.generateTextHash(job.text);
      const settingsHash = this.generateSettingsHash(job);

      const cacheData: InsertTtsCache & { userId?: string } = {
        cacheKey,
        textHash,
        settingsHash,
        text: job.text,
        voiceId: job.voiceId!,
        speed: job.speed!,
        pitch: job.pitch!,
        volume: job.volume!,
        stability: job.stability!,
        similarityBoost: job.similarityBoost!,
        style: job.style!,
        useSpeakerBoost: job.useSpeakerBoost!,
        audioUrl: response.audio_url!,
        audioFormat: 'mp3',
        audioSize: response.size,
        duration: response.duration!,
        originalCost: String(response.cost_estimate || 0),
      };

      await storage.createTtsCache(cacheData);
      console.log(`TTS audio cached with key: ${cacheKey}`);
    } catch (error) {
      console.error('Error saving to cache:', error);
    }
  }

  /**
   * Create new TTS job and add to queue for processing
   */
  async createTtsJob(jobData: InsertTtsJob & { userId: string }): Promise<TtsJob> {
    try {
      // Validate job data
      this.validateJobData(jobData);

      // Create job in database
      const job = await storage.createTtsJob(jobData);
      
      // Add to processing queue
      await this.addToQueue(job.id);
      
      console.log(`TTS job created: ${job.id} for text: "${job.text.substring(0, 50)}..."`);
      
      return job;
    } catch (error) {
      console.error('Error creating TTS job:', error);
      throw error;
    }
  }

  /**
   * Add TTS job to queue
   */
  async addToQueue(jobId: string): Promise<void> {
    try {
      const job = await storage.getTtsJob(jobId);
      if (!job) {
        throw new Error('TTS job not found');
      }

      const queueItem: TTSJobQueueItem = {
        job,
        retryCount: job.retryCount || 0,
      };

      this.queue.push(queueItem);
      console.log(`TTS job ${jobId} added to queue. Queue length: ${this.queue.length}`);

      // Update job status
      await storage.updateTtsJob(jobId, { status: 'pending' });
      
      this.emit('jobQueued', queueItem);
      this.processNext();
    } catch (error) {
      console.error('Error adding TTS job to queue:', error);
      await this.updateJobStatus(jobId, 'failed', 0, (error as Error).message);
    }
  }

  /**
   * Remove job from queue
   */
  async removeFromQueue(jobId: string): Promise<boolean> {
    const index = this.queue.findIndex(item => item.job.id === jobId);
    if (index !== -1) {
      this.queue.splice(index, 1);
      console.log(`TTS job ${jobId} removed from queue`);
      return true;
    }

    // If currently processing, cancel it
    if (this.currentJob && this.currentJob.job.id === jobId) {
      await this.cancelCurrentJob();
      return true;
    }

    return false;
  }

  /**
   * Get queue status
   */
  getQueueStatus(): { queue: TTSJobQueueItem[], current: TTSJobQueueItem | null, isProcessing: boolean } {
    return {
      queue: [...this.queue],
      current: this.currentJob,
      isProcessing: this.isProcessing
    };
  }

  /**
   * Start processing queue
   */
  private startQueue() {
    setInterval(() => {
      this.processNext();
    }, 2000); // Check every 2 seconds
  }

  /**
   * Process next job in queue
   */
  private async processNext() {
    if (this.isProcessing || this.queue.length === 0) {
      return;
    }

    this.currentJob = this.queue.shift()!;
    this.isProcessing = true;

    console.log(`Starting TTS processing for job ${this.currentJob.job.id}`);

    try {
      await this.processTTSJob(this.currentJob);
    } catch (error) {
      console.error(`Error processing TTS job ${this.currentJob.job.id}:`, error);
      await this.handleJobError(this.currentJob, error as Error);
    } finally {
      this.currentJob = null;
      this.isProcessing = false;
    }
  }

  /**
   * Process a single TTS job
   */
  private async processTTSJob(queueItem: TTSJobQueueItem): Promise<void> {
    const { job } = queueItem;
    const jobId = job.id;
    
    try {
      queueItem.startTime = new Date();
      await this.updateJobStatus(jobId, 'processing', 0);
      await this.updateProgress(jobId, 'processing', 10, 'Checking cache...');

      // Check cache first
      const cachedAudio = await this.checkCache(job);
      if (cachedAudio) {
        console.log(`Using cached audio for job ${jobId}`);
        
        // Update cache hit count
        await storage.updateTtsCache(cachedAudio.id, { 
          hitCount: cachedAudio.hitCount + 1,
          lastAccessedAt: new Date()
        });

        // Complete job with cached audio
        const updates: UpdateTtsJob = {
          status: 'completed',
          progress: 100,
          outputUrl: cachedAudio.audioUrl,
          outputSize: cachedAudio.audioSize,
          duration: Math.floor(cachedAudio.duration),
          cacheKey: cachedAudio.cacheKey,
          completedAt: new Date(),
          processingTime: Date.now() - queueItem.startTime!.getTime(),
        };

        await storage.updateTtsJob(jobId, updates);
        await this.updateProgress(jobId, 'completed', 100, 'Completed (from cache)');
        
        // Handle timeline placement
        if (job.autoPlace) {
          await this.addToTimeline(job);
        }

        queueItem.endTime = new Date();
        this.emit('jobCompleted', queueItem);
        await this.sendCompletionNotification(job);
        return;
      }

      // Generate new TTS
      await this.updateProgress(jobId, 'processing', 30, 'Generating speech...');
      
      if (!elevenLabsService.isConfigured()) {
        throw new Error('ElevenLabs API not configured');
      }

      // Prepare TTS request
      const ttsRequest: TTSGenerationRequest = {
        text: job.text,
        voice_id: job.voiceId!,
        voice_settings: {
          stability: job.stability!,
          similarity_boost: job.similarityBoost!,
          style: job.style!,
          use_speaker_boost: job.useSpeakerBoost!,
        },
      };

      // Generate TTS
      const response = await elevenLabsService.generateTTS(ttsRequest);
      await this.updateProgress(jobId, 'processing', 80, 'Processing audio...');

      // Save to cache
      await this.updateProgress(jobId, 'caching', 90, 'Caching audio...');
      await this.saveToCache(job, response);

      // Update job with results
      const updates: UpdateTtsJob = {
        status: 'completed',
        progress: 100,
        outputUrl: response.audio_url,
        outputSize: response.size,
        duration: response.duration,
        cacheKey: this.generateCacheKey(job),
        actualCost: String(response.cost_estimate || 0),
        completedAt: new Date(),
        processingTime: Date.now() - queueItem.startTime!.getTime(),
      };

      await storage.updateTtsJob(jobId, updates);
      await this.updateProgress(jobId, 'completed', 100, 'TTS generation completed');

      // Handle timeline placement
      if (job.autoPlace) {
        await this.addToTimeline(job);
      }

      // Automatically generate captions for completed TTS job
      await this.generateCaptionsForJob(job);

      queueItem.endTime = new Date();
      this.emit('jobCompleted', queueItem);
      await this.sendCompletionNotification(job);

      console.log(`TTS job ${jobId} completed successfully`);

    } catch (error) {
      await this.handleJobError(queueItem, error as Error);
    }
  }

  /**
   * Handle job errors and retries
   */
  private async handleJobError(queueItem: TTSJobQueueItem, error: Error): Promise<void> {
    const { job } = queueItem;
    const jobId = job.id;
    
    queueItem.retryCount++;
    
    if (queueItem.retryCount <= (job.maxRetries || 3)) {
      console.log(`Retrying TTS job ${jobId} (attempt ${queueItem.retryCount})`);
      
      // Add back to queue for retry
      this.queue.unshift(queueItem);
      
      await storage.updateTtsJob(jobId, {
        retryCount: queueItem.retryCount,
        errorMessage: error.message,
      });
      
      this.emit('jobRetry', queueItem);
    } else {
      console.error(`TTS job ${jobId} failed after ${queueItem.retryCount} attempts:`, error);
      
      await this.updateJobStatus(jobId, 'failed', 0, error.message);
      await this.sendFailureNotification(job, error.message);
      
      queueItem.endTime = new Date();
      this.emit('jobFailed', queueItem, error);
    }
  }

  /**
   * Cancel current job
   */
  private async cancelCurrentJob(): Promise<void> {
    if (!this.currentJob) return;

    const jobId = this.currentJob.job.id;
    await this.updateJobStatus(jobId, 'cancelled', 0, 'Job cancelled by user');
    
    console.log(`TTS job ${jobId} cancelled`);
    this.emit('jobCancelled', this.currentJob);
  }

  /**
   * Update job status in database
   */
  private async updateJobStatus(
    jobId: string, 
    status: string, 
    progress: number = 0, 
    errorMessage?: string
  ): Promise<void> {
    const updates: UpdateTtsJob = { status, progress };
    
    if (errorMessage) {
      updates.errorMessage = errorMessage;
    }

    await storage.updateTtsJob(jobId, updates);
  }

  /**
   * Update job progress with real-time notifications
   */
  private async updateProgress(
    jobId: string, 
    stage: TTSProgress['stage'], 
    progress: number, 
    message: string,
    estimatedTimeRemaining?: number
  ): Promise<void> {
    const progressData: TTSProgress = {
      jobId,
      stage,
      progress,
      message,
      estimatedTimeRemaining
    };

    // Update job progress in database
    await storage.updateTtsJob(jobId, { progress });

    // Emit progress event for real-time updates
    this.emit('progress', progressData);

    // Broadcast via notification service
    if (notificationService) {
      notificationService.broadcastTtsProgress?.(progressData);
    }

    console.log(`TTS Job ${jobId}: ${stage} - ${progress}% - ${message}`);
  }

  /**
   * Add generated audio to timeline
   */
  private async addToTimeline(job: TtsJob): Promise<void> {
    try {
      if (!job.sceneId || !job.outputUrl) return;

      const scene = await storage.getScene(job.sceneId);
      if (!scene) return;

      // Create audio track from TTS output
      await storage.createAudioTrack({
        sceneId: job.sceneId,
        name: `TTS: ${job.text.substring(0, 30)}...`,
        trackType: 'narration',
        trackNumber: job.targetTrackNumber || 1,
        sourceUrl: job.outputUrl,
        sourceType: 'tts',
        duration: job.duration || 0,
        startFrame: job.targetStartFrame || 0,
        endFrame: (job.targetStartFrame || 0) + (job.duration || 0) * 30, // Assume 30fps
        volume: job.volume || 1.0,
        pan: 0.0,
        pitch: job.pitch || 0.0,
      });

      console.log(`Added TTS audio to timeline for job ${job.id}`);
    } catch (error) {
      console.error('Error adding TTS to timeline:', error);
    }
  }

  /**
   * Send completion notification
   */
  private async sendCompletionNotification(job: TtsJob): Promise<void> {
    try {
      if (!job.userId) return;

      await notificationService.createNotification(
        job.userId,
        'tts_completed' as any,
        {
          projectId: job.projectId,
          jobId: job.id,
          text: job.text.substring(0, 50) + (job.text.length > 50 ? '...' : ''),
          voiceId: job.voiceId,
          duration: job.duration,
          outputUrl: job.outputUrl
        }
      );
    } catch (error) {
      console.error('Error sending TTS completion notification:', error);
    }
  }

  /**
   * Send failure notification
   */
  private async sendFailureNotification(job: TtsJob, errorMessage: string): Promise<void> {
    try {
      if (!job.userId) return;

      await notificationService.createNotification(
        job.userId,
        'tts_failed' as any,
        {
          projectId: job.projectId,
          jobId: job.id,
          text: job.text.substring(0, 50) + (job.text.length > 50 ? '...' : ''),
          errorMessage
        }
      );
    } catch (error) {
      console.error('Error sending TTS failure notification:', error);
    }
  }

  /**
   * Get job statistics
   */
  getStats(): {
    queueLength: number,
    isProcessing: boolean,
    currentJob: string | null,
    totalProcessed: number
  } {
    return {
      queueLength: this.queue.length,
      isProcessing: this.isProcessing,
      currentJob: this.currentJob?.job.id || null,
      totalProcessed: 0 // Could be tracked with persistent storage
    };
  }

  /**
   * Estimate cost for text
   */
  estimateCost(text: string, voiceId?: string): number {
    // Basic estimation - actual cost depends on voice type and subscription
    const baseRate = 0.0002; // per character
    const premiumMultiplier = voiceId?.includes('premium') ? 2 : 1;
    return text.length * baseRate * premiumMultiplier;
  }

  /**
   * Sync voices from ElevenLabs API to local database
   */
  async syncVoicesFromAPI(): Promise<{ success: boolean; message?: string; count?: number }> {
    try {
      if (!elevenLabsService.isConfigured()) {
        throw new Error('ElevenLabs API not configured');
      }

      // Get voices from ElevenLabs API
      const apiVoices = await elevenLabsService.getVoices();
      
      if (!apiVoices || apiVoices.length === 0) {
        return { success: false, message: 'No voices found in ElevenLabs API' };
      }

      let syncedCount = 0;

      // Sync each voice to database
      for (const apiVoice of apiVoices) {
        try {
          const voiceData = {
            voiceId: apiVoice.voice_id,
            name: apiVoice.name,
            gender: apiVoice.labels?.gender || 'unknown',
            age: apiVoice.labels?.age || 'adult',
            language: 'English', // Default since ElevenLabs doesn't always provide this
            accent: apiVoice.labels?.accent || null,
            category: apiVoice.category || 'general',
            description: apiVoice.description || apiVoice.labels?.description || null,
            isPremium: false, // Default to false, could be enhanced based on category
            previewUrl: apiVoice.preview_url || null,
            stability: apiVoice.settings?.stability || 0.5,
            similarityBoost: apiVoice.settings?.similarity_boost || 0.75,
            style: apiVoice.settings?.style || 0.0,
            useSpeakerBoost: apiVoice.settings?.use_speaker_boost || true,
          };

          // Check if voice already exists
          const existingVoice = await storage.getTtsVoiceByVoiceId(apiVoice.voice_id);
          
          if (existingVoice) {
            // Update existing voice
            await storage.updateTtsVoice(existingVoice.id, {
              ...voiceData,
              lastSyncedAt: new Date(),
            });
          } else {
            // Create new voice
            await storage.createTtsVoice(voiceData);
          }
          
          syncedCount++;
        } catch (voiceError) {
          console.error(`Error syncing voice ${apiVoice.voice_id}:`, voiceError);
        }
      }

      console.log(`Successfully synced ${syncedCount} voices from ElevenLabs API`);
      
      return { 
        success: true, 
        message: `Successfully synced ${syncedCount} voices`, 
        count: syncedCount 
      };

    } catch (error) {
      console.error('Error syncing voices from API:', error);
      return { 
        success: false, 
        message: error instanceof Error ? error.message : 'Unknown error occurred' 
      };
    }
  }

  /**
   * Validate TTS job data
   */
  validateJobData(jobData: InsertTtsJob): boolean {
    if (!jobData.text || jobData.text.trim().length === 0) {
      throw new Error('Text is required');
    }

    if (jobData.text.length > 5000) {
      throw new Error('Text too long. Maximum 5000 characters.');
    }

    if (!jobData.voiceId) {
      throw new Error('Voice ID is required');
    }

    // Validate ranges
    if (jobData.speed !== undefined && (jobData.speed < 0.25 || jobData.speed > 4.0)) {
      throw new Error('Speed must be between 0.25 and 4.0');
    }

    if (jobData.pitch !== undefined && (jobData.pitch < -12 || jobData.pitch > 12)) {
      throw new Error('Pitch must be between -12 and +12 semitones');
    }

    if (jobData.stability !== undefined && (jobData.stability < 0 || jobData.stability > 1)) {
      throw new Error('Stability must be between 0 and 1');
    }

    if (jobData.similarityBoost !== undefined && (jobData.similarityBoost < 0 || jobData.similarityBoost > 1)) {
      throw new Error('Similarity boost must be between 0 and 1');
    }

    return true;
  }

  /**
   * Generate captions automatically for completed TTS job
   */
  private async generateCaptionsForJob(job: TtsJob): Promise<void> {
    try {
      if (!job.userId || !job.projectId) {
        console.log(`Skipping caption generation for job ${job.id}: missing user or project ID`);
        return;
      }

      // Check if captions already exist for this TTS job
      const existingCaption = await storage.getCaptionByTtsJobId(job.id);
      if (existingCaption) {
        console.log(`Captions already exist for TTS job ${job.id}`);
        return;
      }

      console.log(`Generating captions for TTS job ${job.id}`);

      // Generate captions using the caption service
      await captionService.generateFromTtsJob(job, job.userId, {
        // Use default settings, but can be customized based on project preferences
        format: 'srt',
        language: 'en',
        maxCharsPerLine: 32,
        maxLinesPerSegment: 2,
        minSegmentDuration: 1.0,
        maxSegmentDuration: 6.0,
        segmentGap: 0.2,
        wordsPerMinute: 180,
        autoSync: true,
        splitOnPunctuation: true,
        preserveParagraphs: false
      });

      console.log(`Captions generated successfully for TTS job ${job.id}`);

    } catch (error) {
      console.error(`Error generating captions for TTS job ${job.id}:`, error);
      // Don't throw error to prevent TTS job completion from failing
      // Caption generation is optional and shouldn't block TTS completion
    }
  }
}

// Create singleton instance
export const ttsService = new TTSService();

export default ttsService;