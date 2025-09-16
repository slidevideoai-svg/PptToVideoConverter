import { EventEmitter } from "events";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { storage } from "./storage";
import { notificationService } from "./notification-service";
import type { 
  Caption, 
  InsertCaption, 
  UpdateCaption,
  CaptionSegment,
  InsertCaptionSegment,
  CaptionJob,
  InsertCaptionJob,
  UpdateCaptionJob,
  TtsJob 
} from "@shared/schema";

export interface CaptionGenerationSettings {
  maxCharsPerLine: number;
  maxLinesPerSegment: number;
  minSegmentDuration: number; // seconds
  maxSegmentDuration: number; // seconds
  segmentGap: number; // seconds between segments
  wordsPerMinute: number; // for timing calculations
  autoSync: boolean; // sync with audio timing
  splitOnPunctuation: boolean;
  preserveParagraphs: boolean;
  language: string;
  format: 'srt' | 'vtt' | 'ass' | 'sbv';
}

export interface CaptionSegmentData {
  sequenceNumber: number;
  startTime: number;
  endTime: number;
  text: string;
  originalText: string;
  confidence?: number;
}

export interface SRTGenerationResult {
  filePath: string;
  fileSize: number;
  segments: CaptionSegmentData[];
  totalDuration: number;
  quality: {
    readingSpeed: 'slow' | 'normal' | 'fast';
    wordsPerMinute: number;
    qualityScore: number; // 0-100
  };
}

export interface CaptionGenerationProgress {
  captionJobId: string;
  stage: 'analyzing' | 'processing' | 'generating' | 'writing' | 'completed' | 'failed';
  progress: number; // 0-100
  message: string;
  estimatedTimeRemaining?: number;
}

// Default settings for caption generation
export const DEFAULT_CAPTION_SETTINGS: CaptionGenerationSettings = {
  maxCharsPerLine: 32,
  maxLinesPerSegment: 2,
  minSegmentDuration: 1.0,
  maxSegmentDuration: 6.0,
  segmentGap: 0.1,
  wordsPerMinute: 180, // Average reading speed
  autoSync: true,
  splitOnPunctuation: true,
  preserveParagraphs: false,
  language: 'en',
  format: 'srt'
};

class CaptionService extends EventEmitter {
  private captionsDir = path.join(process.cwd(), 'uploads', 'captions');
  private processingJobs = new Map<string, boolean>();

  constructor() {
    super();
    this.ensureDirectories();
  }

  /**
   * Ensure required directories exist
   */
  private async ensureDirectories(): Promise<void> {
    try {
      await fs.mkdir(this.captionsDir, { recursive: true });
      console.log(`Caption directory ensured: ${this.captionsDir}`);
    } catch (error) {
      console.error('Error creating caption directories:', error);
    }
  }

  /**
   * Generate captions from TTS job
   */
  async generateFromTtsJob(
    ttsJob: TtsJob, 
    userId: string, 
    settings: Partial<CaptionGenerationSettings> = {}
  ): Promise<Caption> {
    const finalSettings = { ...DEFAULT_CAPTION_SETTINGS, ...settings };
    
    try {
      // Create caption job for tracking
      const captionJob = await storage.createCaptionJob({
        userId,
        projectId: ttsJob.projectId!,
        ttsJobId: ttsJob.id,
        sourceType: 'tts_job',
        sourceContent: ttsJob.text,
        targetFormat: finalSettings.format,
        language: finalSettings.language,
        settings: finalSettings as any
      });

      this.processingJobs.set(captionJob.id, true);
      
      try {
        // Update job status
        await storage.updateCaptionJob(captionJob.id, { 
          status: 'processing', 
          progress: 10 
        });

        this.emitProgress({
          captionJobId: captionJob.id,
          stage: 'analyzing',
          progress: 10,
          message: 'Analyzing TTS audio and text content'
        });

        // Generate caption segments with timing
        const segments = await this.generateSegmentsFromTts(ttsJob, finalSettings);
        
        await storage.updateCaptionJob(captionJob.id, { progress: 40 });
        this.emitProgress({
          captionJobId: captionJob.id,
          stage: 'processing',
          progress: 40,
          message: `Generated ${segments.length} caption segments`
        });

        // Create SRT file
        const srtResult = await this.generateSRTFile(segments, finalSettings);
        
        await storage.updateCaptionJob(captionJob.id, { progress: 70 });
        this.emitProgress({
          captionJobId: captionJob.id,
          stage: 'writing',
          progress: 70,
          message: 'Writing caption file'
        });

        // Create caption record
        const caption = await storage.createCaption({
          projectId: ttsJob.projectId!,
          timelineId: undefined, // Will be set when added to timeline
          ttsJobId: ttsJob.id,
          sceneId: ttsJob.sceneId,
          name: `Generated Captions - ${ttsJob.text.substring(0, 30)}...`,
          description: `Auto-generated from TTS job ${ttsJob.id}`,
          language: finalSettings.language,
          languageCode: this.getLanguageCode(finalSettings.language),
          sourceText: ttsJob.text,
          sourceType: 'tts',
          ttsVoiceId: ttsJob.voiceId,
          format: finalSettings.format,
          filePath: srtResult.filePath,
          fileSize: srtResult.fileSize,
          totalDuration: srtResult.totalDuration,
          totalSegments: segments.length,
          startTime: segments[0]?.startTime || 0,
          endTime: segments[segments.length - 1]?.endTime || srtResult.totalDuration,
          status: 'processing',
          progress: 80,
          maxCharsPerLine: finalSettings.maxCharsPerLine,
          maxLinesPerSegment: finalSettings.maxLinesPerSegment,
          minSegmentDuration: finalSettings.minSegmentDuration,
          maxSegmentDuration: finalSettings.maxSegmentDuration,
          segmentGap: finalSettings.segmentGap,
          wordsPerMinute: srtResult.quality.wordsPerMinute,
          readingSpeed: srtResult.quality.readingSpeed,
          qualityScore: srtResult.quality.qualityScore,
          createdById: userId
        });

        // Create caption segments in database
        const segmentInserts = segments.map((seg, index) => ({
          captionId: caption.id,
          sequenceNumber: seg.sequenceNumber,
          segmentIndex: index,
          startTime: seg.startTime,
          endTime: seg.endTime,
          duration: seg.endTime - seg.startTime,
          text: seg.text,
          originalText: seg.originalText,
          lineCount: seg.text.split('\n').length,
          characterCount: seg.text.length,
          wordCount: seg.text.split(/\s+/).length,
          confidence: seg.confidence,
          sourceWordStart: 0, // TODO: Calculate word indices
          sourceWordEnd: 0,
          sourceCharStart: 0, // TODO: Calculate character indices  
          sourceCharEnd: 0
        }));

        await storage.createCaptionSegments(segmentInserts);

        // Update completion status
        await storage.updateCaption(caption.id, {
          status: 'completed',
          progress: 100
        });

        await storage.updateCaptionJob(captionJob.id, {
          status: 'completed',
          progress: 100,
          outputCaptionId: caption.id,
          processingTime: Date.now() - new Date(captionJob.createdAt).getTime(),
          completedAt: new Date()
        });

        this.emitProgress({
          captionJobId: captionJob.id,
          stage: 'completed',
          progress: 100,
          message: 'Caption generation completed successfully'
        });

        // Send notification
        await notificationService.createNotification({
          userId,
          projectId: ttsJob.projectId!,
          type: 'caption_generated',
          title: 'Captions Generated',
          message: `Captions have been generated for "${ttsJob.text.substring(0, 50)}..."`,
          data: {
            captionId: caption.id,
            ttsJobId: ttsJob.id,
            format: finalSettings.format,
            segments: segments.length
          }
        });

        console.log(`Caption generation completed: ${caption.id}`);
        return caption;

      } catch (error) {
        // Handle processing error
        const errorMessage = (error as Error).message || 'Unknown error occurred';
        
        await storage.updateCaptionJob(captionJob.id, {
          status: 'failed',
          errorMessage,
          completedAt: new Date()
        });

        this.emitProgress({
          captionJobId: captionJob.id,
          stage: 'failed',
          progress: 0,
          message: `Caption generation failed: ${errorMessage}`
        });

        console.error('Caption generation error:', error);
        throw error;
      } finally {
        this.processingJobs.delete(captionJob.id);
      }

    } catch (error) {
      console.error('Error in generateFromTtsJob:', error);
      throw error;
    }
  }

  /**
   * Generate caption segments from TTS job with precise timing
   */
  private async generateSegmentsFromTts(
    ttsJob: TtsJob, 
    settings: CaptionGenerationSettings
  ): Promise<CaptionSegmentData[]> {
    const text = ttsJob.text;
    const duration = ttsJob.duration || 10; // fallback duration
    
    // Calculate timing based on audio duration and text length
    const wordsPerMinute = settings.wordsPerMinute;
    const words = text.split(/\s+/);
    const totalWords = words.length;
    
    // Calculate expected reading time vs actual audio duration
    const expectedDuration = (totalWords / wordsPerMinute) * 60; // seconds
    const actualDuration = duration;
    const timingRatio = actualDuration / expectedDuration;

    // Split text into segments
    const segments = this.splitTextIntoSegments(text, settings);
    
    // Calculate timing for each segment
    let currentTime = 0;
    const captionSegments: CaptionSegmentData[] = [];

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      const segmentWords = segment.split(/\s+/).length;
      
      // Calculate segment duration based on word count and timing ratio
      let segmentDuration = (segmentWords / wordsPerMinute) * 60 * timingRatio;
      
      // Apply min/max constraints
      segmentDuration = Math.max(settings.minSegmentDuration, segmentDuration);
      segmentDuration = Math.min(settings.maxSegmentDuration, segmentDuration);
      
      const startTime = currentTime;
      const endTime = startTime + segmentDuration;

      captionSegments.push({
        sequenceNumber: i + 1,
        startTime,
        endTime,
        text: segment.trim(),
        originalText: segment.trim(),
        confidence: 0.95 // High confidence for TTS-based captions
      });

      currentTime = endTime + settings.segmentGap;
    }

    // Adjust final segment to match total duration
    if (captionSegments.length > 0) {
      const lastSegment = captionSegments[captionSegments.length - 1];
      if (lastSegment.endTime > actualDuration) {
        lastSegment.endTime = actualDuration;
      }
    }

    return captionSegments;
  }

  /**
   * Split text into caption-appropriate segments
   */
  private splitTextIntoSegments(text: string, settings: CaptionGenerationSettings): string[] {
    const segments: string[] = [];
    const maxChars = settings.maxCharsPerLine * settings.maxLinesPerSegment;
    
    // Split by sentences first if punctuation splitting is enabled
    let sentences: string[] = [];
    
    if (settings.splitOnPunctuation) {
      sentences = text.split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 0);
    } else {
      sentences = [text];
    }

    for (const sentence of sentences) {
      if (sentence.length <= maxChars) {
        segments.push(sentence);
      } else {
        // Split long sentences into chunks
        const words = sentence.split(/\s+/);
        let currentSegment = '';
        
        for (const word of words) {
          const testSegment = currentSegment ? `${currentSegment} ${word}` : word;
          
          if (testSegment.length <= maxChars) {
            currentSegment = testSegment;
          } else {
            if (currentSegment) {
              segments.push(currentSegment);
              currentSegment = word;
            } else {
              // Single word is too long, split it
              segments.push(word.substring(0, maxChars));
              currentSegment = word.substring(maxChars);
            }
          }
        }
        
        if (currentSegment) {
          segments.push(currentSegment);
        }
      }
    }

    // Format segments with proper line breaks
    return segments.map(segment => this.formatSegmentText(segment, settings));
  }

  /**
   * Format segment text with proper line breaks
   */
  private formatSegmentText(text: string, settings: CaptionGenerationSettings): string {
    const maxCharsPerLine = settings.maxCharsPerLine;
    const maxLines = settings.maxLinesPerSegment;
    
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      
      if (testLine.length <= maxCharsPerLine) {
        currentLine = testLine;
      } else {
        if (currentLine) {
          lines.push(currentLine);
          currentLine = word;
          
          if (lines.length >= maxLines) {
            break;
          }
        } else {
          // Word is too long for a line, split it
          lines.push(word.substring(0, maxCharsPerLine));
          currentLine = word.substring(maxCharsPerLine);
        }
      }
    }

    if (currentLine && lines.length < maxLines) {
      lines.push(currentLine);
    }

    return lines.join('\n');
  }

  /**
   * Generate SRT file from segments
   */
  private async generateSRTFile(
    segments: CaptionSegmentData[], 
    settings: CaptionGenerationSettings
  ): Promise<SRTGenerationResult> {
    const filename = `captions_${Date.now()}_${crypto.randomBytes(8).toString('hex')}.srt`;
    const filePath = path.join(this.captionsDir, filename);
    
    let srtContent = '';
    
    for (const segment of segments) {
      const startTime = this.formatSRTTimestamp(segment.startTime);
      const endTime = this.formatSRTTimestamp(segment.endTime);
      
      srtContent += `${segment.sequenceNumber}\n`;
      srtContent += `${startTime} --> ${endTime}\n`;
      srtContent += `${segment.text}\n\n`;
    }

    await fs.writeFile(filePath, srtContent.trim(), 'utf-8');
    const stats = await fs.stat(filePath);
    
    // Calculate quality metrics
    const totalWords = segments.reduce((sum, seg) => sum + seg.text.split(/\s+/).length, 0);
    const totalDuration = segments.length > 0 ? segments[segments.length - 1].endTime : 0;
    const wordsPerMinute = totalDuration > 0 ? (totalWords / totalDuration) * 60 : 0;
    
    let readingSpeed: 'slow' | 'normal' | 'fast' = 'normal';
    if (wordsPerMinute < 140) readingSpeed = 'slow';
    else if (wordsPerMinute > 220) readingSpeed = 'fast';
    
    const qualityScore = this.calculateQualityScore(segments, settings);

    return {
      filePath,
      fileSize: stats.size,
      segments,
      totalDuration,
      quality: {
        readingSpeed,
        wordsPerMinute,
        qualityScore
      }
    };
  }

  /**
   * Format timestamp for SRT format (HH:MM:SS,mmm)
   */
  private formatSRTTimestamp(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const milliseconds = Math.floor((seconds % 1) * 1000);
    
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')},${milliseconds.toString().padStart(3, '0')}`;
  }

  /**
   * Calculate quality score for generated captions
   */
  private calculateQualityScore(segments: CaptionSegmentData[], settings: CaptionGenerationSettings): number {
    let score = 100;
    
    for (const segment of segments) {
      const lines = segment.text.split('\n');
      const duration = segment.endTime - segment.startTime;
      const characterCount = segment.text.length;
      
      // Check line length constraints
      for (const line of lines) {
        if (line.length > settings.maxCharsPerLine) {
          score -= 5; // Penalty for long lines
        }
      }
      
      // Check line count constraints
      if (lines.length > settings.maxLinesPerSegment) {
        score -= 10; // Penalty for too many lines
      }
      
      // Check duration constraints
      if (duration < settings.minSegmentDuration) {
        score -= 3; // Penalty for too short segments
      }
      if (duration > settings.maxSegmentDuration) {
        score -= 5; // Penalty for too long segments
      }
      
      // Check reading speed (characters per second)
      const readingRate = characterCount / duration;
      if (readingRate > 20) { // Too fast to read comfortably
        score -= 8;
      }
    }
    
    return Math.max(0, Math.min(100, score));
  }

  /**
   * Get language code from language string
   */
  private getLanguageCode(language: string): string {
    const languageMap: Record<string, string> = {
      'en': 'en-US',
      'es': 'es-ES',
      'fr': 'fr-FR',
      'de': 'de-DE',
      'it': 'it-IT',
      'pt': 'pt-BR',
      'zh': 'zh-CN',
      'ja': 'ja-JP',
      'ko': 'ko-KR'
    };
    
    return languageMap[language] || 'en-US';
  }

  /**
   * Generate captions from text content
   */
  async generateFromText(
    text: string,
    userId: string,
    projectId: string,
    settings: Partial<CaptionGenerationSettings> = {}
  ): Promise<Caption> {
    const finalSettings = { ...DEFAULT_CAPTION_SETTINGS, ...settings };
    
    // Create a mock TTS job for text-based generation
    const mockTtsJob: TtsJob = {
      id: crypto.randomUUID(),
      userId,
      projectId,
      sceneId: null,
      text,
      voiceId: null,
      speed: 1.0,
      pitch: 0.0,
      volume: 1.0,
      stability: 0.5,
      similarityBoost: 0.75,
      style: 0.0,
      useSpeakerBoost: true,
      status: 'completed',
      progress: 100,
      priority: 'normal',
      errorMessage: null,
      retryCount: 0,
      maxRetries: 3,
      outputUrl: null,
      outputSize: null,
      duration: this.estimateTextDuration(text, finalSettings.wordsPerMinute),
      cacheKey: null,
      targetTrackNumber: null,
      targetStartFrame: null,
      autoPlace: true,
      estimatedCost: null,
      actualCost: null,
      processingTime: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      completedAt: new Date()
    };

    return this.generateFromTtsJob(mockTtsJob, userId, settings);
  }

  /**
   * Estimate duration for text based on reading speed
   */
  private estimateTextDuration(text: string, wordsPerMinute: number): number {
    const wordCount = text.split(/\s+/).length;
    return (wordCount / wordsPerMinute) * 60; // Convert to seconds
  }

  /**
   * Download caption file as SRT
   */
  async downloadCaption(captionId: string): Promise<{ filePath: string; filename: string }> {
    const caption = await storage.getCaption(captionId);
    if (!caption) {
      throw new Error('Caption not found');
    }

    if (!caption.filePath || !await this.fileExists(caption.filePath)) {
      throw new Error('Caption file not found');
    }

    const filename = `${caption.name.replace(/[^a-zA-Z0-9]/g, '_')}.${caption.format}`;
    return {
      filePath: caption.filePath,
      filename
    };
  }

  /**
   * Delete caption and associated files
   */
  async deleteCaption(captionId: string): Promise<boolean> {
    const caption = await storage.getCaption(captionId);
    if (!caption) {
      return false;
    }

    try {
      // Delete file if it exists
      if (caption.filePath && await this.fileExists(caption.filePath)) {
        await fs.unlink(caption.filePath);
      }

      // Delete from database (this also deletes segments)
      return await storage.deleteCaption(captionId);
    } catch (error) {
      console.error('Error deleting caption:', error);
      return false;
    }
  }

  /**
   * Check if file exists
   */
  private async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Emit progress update
   */
  private emitProgress(progress: CaptionGenerationProgress): void {
    this.emit('progress', progress);
  }

  /**
   * Get processing status
   */
  getProcessingStatus(): { processing: string[] } {
    return {
      processing: Array.from(this.processingJobs.keys())
    };
  }

  /**
   * Update caption segments
   */
  async updateCaptionSegments(captionId: string, segments: Partial<CaptionSegment>[]): Promise<void> {
    for (const segmentUpdate of segments) {
      if (segmentUpdate.id) {
        await storage.updateCaptionSegment(segmentUpdate.id, segmentUpdate);
      }
    }

    // Regenerate SRT file with updated segments
    const updatedSegments = await storage.getCaptionSegmentsByCaptionId(captionId);
    const caption = await storage.getCaption(captionId);
    
    if (caption && updatedSegments.length > 0) {
      const segmentData: CaptionSegmentData[] = updatedSegments.map(seg => ({
        sequenceNumber: seg.sequenceNumber,
        startTime: seg.startTime,
        endTime: seg.endTime,
        text: seg.text,
        originalText: seg.originalText || seg.text,
        confidence: seg.confidence || undefined
      }));

      const srtResult = await this.generateSRTFile(segmentData, {
        ...DEFAULT_CAPTION_SETTINGS,
        format: caption.format as any,
        maxCharsPerLine: caption.maxCharsPerLine,
        maxLinesPerSegment: caption.maxLinesPerSegment
      });

      // Update caption with new file info
      await storage.updateCaption(captionId, {
        filePath: srtResult.filePath,
        fileSize: srtResult.fileSize,
        totalDuration: srtResult.totalDuration,
        wordsPerMinute: srtResult.quality.wordsPerMinute,
        readingSpeed: srtResult.quality.readingSpeed,
        qualityScore: srtResult.quality.qualityScore,
        updatedAt: new Date()
      });
    }
  }
}

// Export singleton instance
export const captionService = new CaptionService();
export default captionService;