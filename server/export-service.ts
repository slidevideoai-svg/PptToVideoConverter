import { EventEmitter } from "events";
import { storage } from "./storage";
import { notificationService } from "./notification-service";
import type { ExportConfig, Project } from "@shared/schema";
import path from "path";
import fs from "fs";

export interface ExportJob {
  id: string;
  exportConfig: ExportConfig;
  project: Project;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  startTime?: Date;
  endTime?: Date;
  errorMessage?: string;
}

export interface ExportProgress {
  exportId: string;
  stage: 'queued' | 'preparing' | 'processing_slides' | 'rendering_video' | 'encoding' | 'finalizing' | 'completed' | 'failed';
  progress: number;
  message: string;
  estimatedTimeRemaining?: number;
}

class ExportService extends EventEmitter {
  private queue: ExportJob[] = [];
  private currentJob: ExportJob | null = null;
  private isProcessing = false;
  private maxConcurrentJobs = 1; // Process one export at a time
  private exportDirectory = path.join(process.cwd(), 'exports');

  constructor() {
    super();
    this.ensureExportDirectory();
    this.startQueue();
  }

  private ensureExportDirectory() {
    if (!fs.existsSync(this.exportDirectory)) {
      fs.mkdirSync(this.exportDirectory, { recursive: true });
    }
  }

  // Add export to queue
  async addToQueue(exportId: string): Promise<void> {
    try {
      const exportConfig = await storage.getExportConfig(exportId);
      if (!exportConfig) {
        throw new Error('Export configuration not found');
      }

      const project = await storage.getProject(exportConfig.projectId!);
      if (!project) {
        throw new Error('Project not found');
      }

      const job: ExportJob = {
        id: exportId,
        exportConfig,
        project,
        status: 'pending',
        progress: 0
      };

      this.queue.push(job);
      console.log(`Export ${exportId} added to queue. Queue length: ${this.queue.length}`);
      
      this.emit('jobQueued', job);
      this.processNext();
    } catch (error) {
      console.error('Error adding export to queue:', error);
      await this.updateExportStatus(exportId, 'failed', 0, (error as Error).message);
    }
  }

  // Remove export from queue
  async removeFromQueue(exportId: string): Promise<boolean> {
    const index = this.queue.findIndex(job => job.id === exportId);
    if (index !== -1) {
      this.queue.splice(index, 1);
      console.log(`Export ${exportId} removed from queue`);
      return true;
    }

    // If currently processing, cancel it
    if (this.currentJob && this.currentJob.id === exportId) {
      await this.cancelCurrentJob();
      return true;
    }

    return false;
  }

  // Get queue status
  getQueueStatus(): { queue: ExportJob[], current: ExportJob | null, isProcessing: boolean } {
    return {
      queue: [...this.queue],
      current: this.currentJob,
      isProcessing: this.isProcessing
    };
  }

  // Get position in queue
  getQueuePosition(exportId: string): number {
    const index = this.queue.findIndex(job => job.id === exportId);
    return index === -1 ? -1 : index + 1;
  }

  // Start processing queue
  private startQueue() {
    setInterval(() => {
      this.processNext();
    }, 5000); // Check every 5 seconds
  }

  // Process next job in queue
  private async processNext() {
    if (this.isProcessing || this.queue.length === 0) {
      return;
    }

    this.currentJob = this.queue.shift()!;
    this.isProcessing = true;

    console.log(`Starting export processing for job ${this.currentJob.id}`);
    
    try {
      await this.processExport(this.currentJob);
    } catch (error) {
      console.error(`Error processing export ${this.currentJob.id}:`, error);
      await this.updateExportStatus(
        this.currentJob.id, 
        'failed', 
        0, 
        (error as Error).message
      );
    } finally {
      this.currentJob = null;
      this.isProcessing = false;
    }
  }

  // Process a single export job
  private async processExport(job: ExportJob): Promise<void> {
    const { id, exportConfig, project } = job;
    
    try {
      job.startTime = new Date();
      await this.updateExportStatus(id, 'processing', 0);
      
      // Stage 1: Preparing (5%)
      await this.updateProgress(id, 'preparing', 5, 'Preparing export...');
      await this.sleep(1000);

      // Stage 2: Processing slides (20%)
      await this.updateProgress(id, 'processing_slides', 20, 'Processing slides...');
      await this.simulateSlideProcessing(id, project.slideCount || 1);

      // Stage 3: Rendering video (60%)
      await this.updateProgress(id, 'rendering_video', 60, 'Rendering video...');
      await this.simulateVideoRendering(id, exportConfig);

      // Stage 4: Encoding (85%)
      await this.updateProgress(id, 'encoding', 85, 'Encoding video...');
      await this.simulateEncoding(id, exportConfig);

      // Stage 5: Finalizing (95%)
      await this.updateProgress(id, 'finalizing', 95, 'Finalizing export...');
      
      // Generate output file path
      const fileName = `${project.name}_${exportConfig.quality}_${exportConfig.format}_${Date.now()}.${exportConfig.format}`;
      const outputPath = path.join(this.exportDirectory, fileName);
      
      // Simulate file creation
      await this.createMockVideoFile(outputPath, exportConfig);
      
      // Calculate file size
      const stats = fs.statSync(outputPath);
      const fileSize = stats.size;

      // Update export with completion details
      await storage.updateExportConfig(id, {
        status: 'completed',
        outputUrl: outputPath,
        fileSize
      });

      await this.updateProgress(id, 'completed', 100, 'Export completed successfully!');
      
      job.endTime = new Date();
      job.status = 'completed';

      // Send completion notification
      await this.sendCompletionNotification(job, outputPath);

      console.log(`Export ${id} completed successfully`);
      this.emit('jobCompleted', job);

    } catch (error) {
      job.status = 'failed';
      job.errorMessage = (error as Error).message;
      
      await this.updateExportStatus(id, 'failed', 0, (error as Error).message);
      await this.sendFailureNotification(job, (error as Error).message);
      
      console.error(`Export ${id} failed:`, error);
      this.emit('jobFailed', job, error);
    }
  }

  // Cancel current job
  private async cancelCurrentJob(): Promise<void> {
    if (!this.currentJob) return;

    const jobId = this.currentJob.id;
    this.currentJob.status = 'cancelled';
    
    await this.updateExportStatus(jobId, 'cancelled', 0, 'Export cancelled by user');
    
    console.log(`Export ${jobId} cancelled`);
    this.emit('jobCancelled', this.currentJob);
  }

  // Update export status in database
  private async updateExportStatus(
    exportId: string, 
    status: string, 
    progress: number = 0, 
    errorMessage?: string
  ): Promise<void> {
    const updates: any = { status };
    
    if (errorMessage) {
      updates.errorMessage = errorMessage;
    }

    await storage.updateExportConfig(exportId, updates);
  }

  // Update export progress
  private async updateProgress(
    exportId: string, 
    stage: ExportProgress['stage'], 
    progress: number, 
    message: string,
    estimatedTimeRemaining?: number
  ): Promise<void> {
    const progressData: ExportProgress = {
      exportId,
      stage,
      progress,
      message,
      estimatedTimeRemaining
    };

    // Emit progress event for real-time updates
    this.emit('progress', progressData);

    // Also broadcast via notification service if available
    if (notificationService && notificationService.broadcastExportProgress) {
      notificationService.broadcastExportProgress(progressData);
    }

    console.log(`Export ${exportId}: ${stage} - ${progress}% - ${message}`);
  }

  // Simulate slide processing
  private async simulateSlideProcessing(exportId: string, slideCount: number): Promise<void> {
    const baseProgress = 20;
    const maxProgress = 40;
    const progressIncrement = (maxProgress - baseProgress) / slideCount;

    for (let i = 0; i < slideCount; i++) {
      const currentProgress = baseProgress + (progressIncrement * (i + 1));
      await this.updateProgress(
        exportId, 
        'processing_slides', 
        Math.round(currentProgress), 
        `Processing slide ${i + 1} of ${slideCount}...`
      );
      await this.sleep(500 + Math.random() * 1000); // 0.5-1.5 seconds per slide
    }
  }

  // Simulate video rendering
  private async simulateVideoRendering(exportId: string, config: ExportConfig): Promise<void> {
    const steps = 4;
    const baseProgress = 40;
    const maxProgress = 70;
    const progressIncrement = (maxProgress - baseProgress) / steps;

    const renderingSteps = [
      'Combining slides...',
      'Adding transitions...',
      'Processing effects...',
      'Optimizing video...'
    ];

    for (let i = 0; i < steps; i++) {
      const currentProgress = baseProgress + (progressIncrement * (i + 1));
      await this.updateProgress(
        exportId, 
        'rendering_video', 
        Math.round(currentProgress), 
        renderingSteps[i]
      );
      // Longer processing time for higher quality
      const delay = config.quality === '4k' ? 3000 : config.quality === '1080p' ? 2000 : 1000;
      await this.sleep(delay + Math.random() * 1000);
    }
  }

  // Simulate encoding
  private async simulateEncoding(exportId: string, config: ExportConfig): Promise<void> {
    const baseProgress = 70;
    const maxProgress = 90;
    const steps = 3;
    const progressIncrement = (maxProgress - baseProgress) / steps;

    const encodingSteps = [
      `Encoding to ${config.format.toUpperCase()}...`,
      'Applying compression...',
      'Finalizing file...'
    ];

    for (let i = 0; i < steps; i++) {
      const currentProgress = baseProgress + (progressIncrement * (i + 1));
      await this.updateProgress(
        exportId, 
        'encoding', 
        Math.round(currentProgress), 
        encodingSteps[i]
      );
      // Encoding time varies by format
      const delay = ['mov', 'avi'].includes(config.format!) ? 2000 : 1500;
      await this.sleep(delay + Math.random() * 1000);
    }
  }

  // Create mock video file for demonstration
  private async createMockVideoFile(outputPath: string, config: ExportConfig): Promise<void> {
    // Create a simple text file to simulate video output
    // In a real implementation, this would be actual video processing
    const content = `Mock video file
Format: ${config.format}
Quality: ${config.quality}
Frame Rate: ${config.frameRate}fps
Created: ${new Date().toISOString()}
`;
    
    // Simulate different file sizes based on quality
    const qualitySizes = {
      '480p': 1024 * 1024 * 10,    // 10MB
      '720p': 1024 * 1024 * 25,    // 25MB
      '1080p': 1024 * 1024 * 50,   // 50MB
      '1440p': 1024 * 1024 * 100,  // 100MB
      '4k': 1024 * 1024 * 200      // 200MB
    };

    const targetSize = qualitySizes[config.quality as keyof typeof qualitySizes] || qualitySizes['720p'];
    const paddingSize = Math.max(0, targetSize - content.length);
    const padding = 'x'.repeat(paddingSize);

    fs.writeFileSync(outputPath, content + padding);
  }

  // Send completion notification
  private async sendCompletionNotification(job: ExportJob, outputPath: string): Promise<void> {
    try {
      // Get project owner
      const project = job.project;
      
      await storage.createNotification({
        userId: project.userId!,
        projectId: project.id,
        type: "export_completed",
        title: "Export Completed",
        message: `Your export of "${project.name}" is ready for download`,
        data: {
          exportId: job.id,
          format: job.exportConfig.format,
          quality: job.exportConfig.quality,
          fileSize: job.exportConfig.fileSize,
          outputUrl: outputPath
        }
      });
    } catch (error) {
      console.error('Error sending completion notification:', error);
    }
  }

  // Send failure notification
  private async sendFailureNotification(job: ExportJob, errorMessage: string): Promise<void> {
    try {
      const project = job.project;
      
      await storage.createNotification({
        userId: project.userId!,
        projectId: project.id,
        type: "export_failed",
        title: "Export Failed",
        message: `Export of "${project.name}" failed: ${errorMessage}`,
        data: {
          exportId: job.id,
          format: job.exportConfig.format,
          quality: job.exportConfig.quality,
          errorMessage
        }
      });
    } catch (error) {
      console.error('Error sending failure notification:', error);
    }
  }

  // Helper function for delays
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Clean up old export files
  async cleanupOldExports(maxAgeHours: number = 24): Promise<void> {
    try {
      const files = fs.readdirSync(this.exportDirectory);
      const now = Date.now();
      const maxAge = maxAgeHours * 60 * 60 * 1000;

      for (const file of files) {
        const filePath = path.join(this.exportDirectory, file);
        const stats = fs.statSync(filePath);
        
        if (now - stats.mtime.getTime() > maxAge) {
          fs.unlinkSync(filePath);
          console.log(`Cleaned up old export file: ${file}`);
        }
      }
    } catch (error) {
      console.error('Error cleaning up old exports:', error);
    }
  }

  // Get export statistics
  getStats(): { 
    queueLength: number, 
    isProcessing: boolean, 
    currentJob: string | null,
    totalProcessed: number 
  } {
    return {
      queueLength: this.queue.length,
      isProcessing: this.isProcessing,
      currentJob: this.currentJob?.id || null,
      totalProcessed: 0 // Could be tracked with persistent storage
    };
  }
}

// Create singleton instance
export const exportService = new ExportService();

// Clean up old exports every hour
setInterval(() => {
  exportService.cleanupOldExports();
}, 60 * 60 * 1000);

export default exportService;