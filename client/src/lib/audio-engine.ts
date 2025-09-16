/**
 * Audio Engine - Web Audio API integration for multi-track audio mixing
 */

export interface AudioTrackState {
  id: string;
  buffer: AudioBuffer | null;
  sourceNode: AudioBufferSourceNode | null;
  gainNode: GainNode | null;
  panNode: StereoPannerNode | null;
  analyserNode: AnalyserNode | null;
  isLoaded: boolean;
  isPlaying: boolean;
  startTime: number;
  offsetTime: number;
  volume: number; // 0-1
  pan: number; // -1 to 1
  isMuted: boolean;
  isSolo: boolean;
  // Timeline metadata
  startFrame?: number; // Frame when track starts in timeline
  endFrame?: number; // Frame when track ends in timeline
  duration?: number; // Duration in frames
}

export interface AudioEngineConfig {
  sampleRate?: number;
  bufferSize?: number;
  maxTracks?: number;
}

export interface TimeUpdateInfo {
  currentFrame: number;
  currentTime: number;
  isPlaying: boolean;
  levels: Record<string, AudioLevels>;
}

export interface AudioLevels {
  peak: number;
  rms: number;
  clipping: boolean;
}

export class AudioEngine {
  private context: AudioContext | null = null;
  private masterGainNode: GainNode | null = null;
  private masterAnalyserNode: AnalyserNode | null = null;
  private tracks: Map<string, AudioTrackState> = new Map();
  private isInitialized = false;
  private animationFrameId: number | null = null;
  
  // Audio analysis
  private analyserData: Uint8Array | null = null;
  private levelUpdateCallbacks: Set<(levels: Record<string, AudioLevels>) => void> = new Set();
  private timeUpdateCallbacks: Set<(info: TimeUpdateInfo) => void> = new Set();
  
  // Playback state
  private isPlaying = false;
  private startTime = 0;
  private pauseTime = 0;
  private currentTime = 0;
  private currentFrame = 0;
  private fps = 30;
  
  // Master controls
  private masterVolume = 1.0;
  private masterMuted = false;
  
  // Configuration
  private config: AudioEngineConfig;

  constructor(config: AudioEngineConfig = {}) {
    this.config = {
      sampleRate: 44100,
      bufferSize: 4096,
      maxTracks: 32,
      ...config
    };
  }

  /**
   * Initialize the audio engine
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) return true;

    try {
      // Create audio context
      this.context = new AudioContext({
        sampleRate: this.config.sampleRate,
      });

      // Resume context if suspended (required by browser autoplay policies)
      if (this.context.state === 'suspended') {
        await this.context.resume();
      }

      // Create master gain node
      this.masterGainNode = this.context.createGain();
      this.masterGainNode.gain.value = 1.0;

      // Create master analyser for master output levels
      this.masterAnalyserNode = this.context.createAnalyser();
      this.masterAnalyserNode.fftSize = 2048;
      this.masterAnalyserNode.smoothingTimeConstant = 0.8;

      // Connect master chain
      this.masterGainNode.connect(this.masterAnalyserNode);
      this.masterAnalyserNode.connect(this.context.destination);

      // Initialize analyser data array
      this.analyserData = new Uint8Array(this.masterAnalyserNode.frequencyBinCount);

      this.isInitialized = true;
      console.log('Audio Engine initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize Audio Engine:', error);
      return false;
    }
  }

  /**
   * Set timeline metadata for all tracks
   */
  setTimelineMetadata(tracksMetadata: Array<{
    id: string;
    startFrame: number;
    endFrame: number;
    duration: number;
  }>, fps: number = 30): void {
    this.fps = fps;
    
    tracksMetadata.forEach(metadata => {
      const track = this.tracks.get(metadata.id);
      if (track) {
        track.startFrame = metadata.startFrame;
        track.endFrame = metadata.endFrame;
        track.duration = metadata.duration;
      }
    });
  }

  /**
   * Convert frame to time in seconds
   */
  private frameToTime(frame: number): number {
    return frame / this.fps;
  }

  /**
   * Convert time to frame
   */
  private timeToFrame(time: number): number {
    return Math.round(time * this.fps);
  }

  /**
   * Load audio file and create track
   */
  async loadTrack(trackId: string, audioUrl: string, metadata?: {
    startFrame?: number;
    endFrame?: number;
    duration?: number;
  }): Promise<boolean> {
    if (!this.context || !this.isInitialized) {
      throw new Error('Audio Engine not initialized');
    }

    try {
      // Fetch audio file
      const response = await fetch(audioUrl);
      if (!response.ok) throw new Error(`Failed to fetch audio: ${response.statusText}`);
      
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await this.context.decodeAudioData(arrayBuffer);

      // Create track state
      const trackState: AudioTrackState = {
        id: trackId,
        buffer: audioBuffer,
        sourceNode: null,
        gainNode: null,
        panNode: null,
        analyserNode: null,
        isLoaded: true,
        isPlaying: false,
        startTime: 0,
        offsetTime: 0,
        volume: 1.0,
        pan: 0.0,
        isMuted: false,
        isSolo: false,
        startFrame: metadata?.startFrame || 0,
        endFrame: metadata?.endFrame || this.timeToFrame(audioBuffer.duration),
        duration: metadata?.duration || this.timeToFrame(audioBuffer.duration)
      };

      // Create audio nodes for this track
      this.createTrackNodes(trackState);
      
      this.tracks.set(trackId, trackState);
      console.log(`Track ${trackId} loaded successfully (${audioBuffer.duration.toFixed(2)}s)`);
      return true;
    } catch (error) {
      console.error(`Failed to load track ${trackId}:`, error);
      return false;
    }
  }

  /**
   * Create audio nodes for a track
   */
  private createTrackNodes(track: AudioTrackState): void {
    if (!this.context || !this.masterGainNode) return;

    // Create gain node for volume control
    track.gainNode = this.context.createGain();
    track.gainNode.gain.value = track.volume;

    // Create pan node for stereo positioning
    track.panNode = this.context.createStereoPanner();
    track.panNode.pan.value = track.pan;

    // Create analyser for this track's levels
    track.analyserNode = this.context.createAnalyser();
    track.analyserNode.fftSize = 2048;
    track.analyserNode.smoothingTimeConstant = 0.8;

    // Connect track audio chain: gain -> pan -> analyser -> master
    track.gainNode.connect(track.panNode);
    track.panNode.connect(track.analyserNode);
    track.analyserNode.connect(this.masterGainNode);
  }

  /**
   * Play a specific track at timeline frame position
   */
  async playTrackAtFrame(trackId: string, timelineFrame: number): Promise<boolean> {
    const track = this.tracks.get(trackId);
    if (!track || !track.buffer || !this.context) return false;

    // Check if track should be playing at this frame
    const startFrame = track.startFrame || 0;
    const endFrame = track.endFrame || this.timeToFrame(track.buffer.duration);
    
    if (timelineFrame < startFrame || timelineFrame >= endFrame) {
      // Track shouldn't be playing at this frame
      if (track.isPlaying) {
        this.stopTrack(trackId);
      }
      return true;
    }

    // Calculate offset within the track
    const trackOffsetFrame = timelineFrame - startFrame;
    const trackOffsetTime = this.frameToTime(trackOffsetFrame);
    
    // Don't restart if already playing at correct position
    if (track.isPlaying && Math.abs(track.offsetTime - trackOffsetTime) < 0.1) {
      return true;
    }

    return this.playTrack(trackId, trackOffsetTime);
  }

  /**
   * Play a specific track
   */
  async playTrack(trackId: string, startOffset: number = 0): Promise<boolean> {
    const track = this.tracks.get(trackId);
    if (!track || !track.buffer || !this.context) return false;

    try {
      // Stop existing source if playing
      if (track.sourceNode) {
        track.sourceNode.stop();
        track.sourceNode.disconnect();
      }

      // Create new source node
      track.sourceNode = this.context.createBufferSource();
      track.sourceNode.buffer = track.buffer;

      // Connect to track's audio chain
      if (track.gainNode) {
        track.sourceNode.connect(track.gainNode);
      }

      // Handle track end
      track.sourceNode.onended = () => {
        track.isPlaying = false;
        track.sourceNode = null;
      };

      // Start playback
      const when = this.context.currentTime;
      track.sourceNode.start(when, startOffset);
      track.startTime = when;
      track.offsetTime = startOffset;
      track.isPlaying = true;

      return true;
    } catch (error) {
      console.error(`Failed to play track ${trackId}:`, error);
      return false;
    }
  }

  /**
   * Stop a specific track
   */
  stopTrack(trackId: string): void {
    const track = this.tracks.get(trackId);
    if (!track || !track.sourceNode) return;

    try {
      track.sourceNode.stop();
      track.sourceNode.disconnect();
      track.sourceNode = null;
      track.isPlaying = false;
    } catch (error) {
      console.error(`Error stopping track ${trackId}:`, error);
    }
  }

  /**
   * Play all tracks at specific timeline frame
   */
  async playAllAtFrame(frame: number, fps: number = 30): Promise<void> {
    if (!this.context) return;

    this.fps = fps;
    this.currentFrame = frame;
    this.currentTime = this.frameToTime(frame);

    // Resume context if needed
    if (this.context.state === 'suspended') {
      await this.context.resume();
    }

    // Play all tracks that should be active at this frame
    const promises = Array.from(this.tracks.keys()).map(trackId => 
      this.playTrackAtFrame(trackId, frame)
    );

    await Promise.all(promises);
    this.isPlaying = true;
    this.startTime = this.context.currentTime;

    // Start level monitoring
    this.startLevelMonitoring();
  }

  /**
   * Play all tracks simultaneously (legacy method)
   */
  async playAll(startOffset: number = 0): Promise<void> {
    const frame = this.timeToFrame(startOffset);
    return this.playAllAtFrame(frame, this.fps);
  }

  /**
   * Stop all tracks
   */
  stopAll(): void {
    this.tracks.forEach((_, trackId) => {
      this.stopTrack(trackId);
    });

    this.isPlaying = false;
    this.stopLevelMonitoring();
  }

  /**
   * Pause all tracks
   */
  pauseAll(): void {
    if (!this.context || !this.isPlaying) return;

    this.pauseTime = this.context.currentTime;
    this.currentTime += this.pauseTime - this.startTime;
    this.currentFrame = this.timeToFrame(this.currentTime);
    this.stopAll();
  }

  /**
   * Resume all tracks
   */
  async resumeAll(): Promise<void> {
    if (!this.context) return;

    await this.playAllAtFrame(this.currentFrame, this.fps);
  }

  /**
   * Set track volume (0-1)
   */
  setTrackVolume(trackId: string, volume: number): void {
    const track = this.tracks.get(trackId);
    if (!track || !track.gainNode) return;

    const clampedVolume = Math.max(0, Math.min(1, volume));
    track.volume = clampedVolume;
    
    // Apply mute and solo logic
    const effectiveVolume = this.calculateEffectiveVolume(track);
    track.gainNode.gain.value = effectiveVolume;
  }

  /**
   * Set track pan (-1 to 1)
   */
  setTrackPan(trackId: string, pan: number): void {
    const track = this.tracks.get(trackId);
    if (!track || !track.panNode) return;

    const clampedPan = Math.max(-1, Math.min(1, pan));
    track.pan = clampedPan;
    track.panNode.pan.value = clampedPan;
  }

  /**
   * Set track mute state
   */
  setTrackMute(trackId: string, isMuted: boolean): void {
    const track = this.tracks.get(trackId);
    if (!track) return;

    track.isMuted = isMuted;
    this.updateTrackVolume(track);
  }

  /**
   * Set track solo state
   */
  setTrackSolo(trackId: string, isSolo: boolean): void {
    const track = this.tracks.get(trackId);
    if (!track) return;

    track.isSolo = isSolo;
    
    // Update all tracks when solo state changes
    this.tracks.forEach(t => this.updateTrackVolume(t));
  }

  /**
   * Set master volume (0-1)
   */
  setMasterVolume(volume: number): void {
    if (!this.masterGainNode) return;

    this.masterVolume = Math.max(0, Math.min(1, volume));
    const effectiveVolume = this.masterMuted ? 0 : this.masterVolume;
    this.masterGainNode.gain.value = effectiveVolume;
  }

  /**
   * Set master mute state
   */
  setMasterMute(isMuted: boolean): void {
    if (!this.masterGainNode) return;

    this.masterMuted = isMuted;
    const effectiveVolume = this.masterMuted ? 0 : this.masterVolume;
    this.masterGainNode.gain.value = effectiveVolume;
  }

  /**
   * Get master volume
   */
  getMasterVolume(): number {
    return this.masterVolume;
  }

  /**
   * Get master mute state
   */
  getMasterMute(): boolean {
    return this.masterMuted;
  }

  /**
   * Get current playback time in seconds
   */
  getCurrentTime(): number {
    if (!this.context || !this.isPlaying) return this.currentTime;
    
    return this.currentTime + (this.context.currentTime - this.startTime);
  }

  /**
   * Get current playback frame
   */
  getCurrentFrame(): number {
    if (!this.context || !this.isPlaying) return this.currentFrame;
    
    const currentTime = this.getCurrentTime();
    return this.timeToFrame(currentTime);
  }

  /**
   * Seek to specific timeline frame
   */
  async seekToFrame(frame: number, fps: number = 30): Promise<void> {
    const wasPlaying = this.isPlaying;
    
    if (wasPlaying) {
      this.stopAll();
    }

    this.fps = fps;
    this.currentFrame = Math.max(0, frame);
    this.currentTime = this.frameToTime(this.currentFrame);

    if (wasPlaying) {
      await this.playAllAtFrame(this.currentFrame, this.fps);
    }
  }

  /**
   * Seek to specific time (legacy method)
   */
  async seekTo(time: number): Promise<void> {
    const frame = this.timeToFrame(time);
    return this.seekToFrame(frame, this.fps);
  }

  /**
   * Start monitoring audio levels and time updates
   */
  private startLevelMonitoring(): void {
    if (this.animationFrameId !== null) return;

    const updateLevels = () => {
      const levels: Record<string, AudioLevels> = {};

      // Analyze each track
      this.tracks.forEach((track, trackId) => {
        if (track.analyserNode && track.isPlaying) {
          const dataArray = new Uint8Array(track.analyserNode.frequencyBinCount);
          track.analyserNode.getByteFrequencyData(dataArray);
          
          levels[trackId] = this.calculateAudioLevels(dataArray);
        } else {
          levels[trackId] = { peak: 0, rms: 0, clipping: false };
        }
      });

      // Add master levels
      if (this.masterAnalyserNode && this.analyserData) {
        this.masterAnalyserNode.getByteFrequencyData(this.analyserData);
        levels['master'] = this.calculateAudioLevels(this.analyserData);
      }

      // Update current frame if playing
      if (this.isPlaying) {
        this.currentFrame = this.getCurrentFrame();
        this.currentTime = this.getCurrentTime();
      }

      // Notify level callbacks
      this.levelUpdateCallbacks.forEach(callback => callback(levels));
      
      // Notify time update callbacks with comprehensive info
      const timeInfo: TimeUpdateInfo = {
        currentFrame: this.currentFrame,
        currentTime: this.currentTime,
        isPlaying: this.isPlaying,
        levels
      };
      this.timeUpdateCallbacks.forEach(callback => callback(timeInfo));
      
      this.animationFrameId = requestAnimationFrame(updateLevels);
    };

    this.animationFrameId = requestAnimationFrame(updateLevels);
  }

  /**
   * Stop monitoring audio levels
   */
  private stopLevelMonitoring(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * Calculate audio levels from frequency data
   */
  private calculateAudioLevels(dataArray: Uint8Array): AudioLevels {
    let sum = 0;
    let peak = 0;
    
    for (let i = 0; i < dataArray.length; i++) {
      const value = dataArray[i] / 255; // Normalize to 0-1
      sum += value * value;
      peak = Math.max(peak, value);
    }
    
    const rms = Math.sqrt(sum / dataArray.length);
    const clipping = peak >= 0.99;
    
    return { peak, rms, clipping };
  }

  /**
   * Calculate effective volume considering mute and solo states
   */
  private calculateEffectiveVolume(track: AudioTrackState): number {
    if (track.isMuted) return 0;
    
    // Check if any track is in solo mode
    const hasSoloTracks = Array.from(this.tracks.values()).some(t => t.isSolo);
    
    if (hasSoloTracks && !track.isSolo) {
      return 0; // Mute non-solo tracks when solo is active
    }
    
    return track.volume;
  }

  /**
   * Update track volume with current settings
   */
  private updateTrackVolume(track: AudioTrackState): void {
    if (!track.gainNode) return;
    
    const effectiveVolume = this.calculateEffectiveVolume(track);
    track.gainNode.gain.value = effectiveVolume;
  }

  /**
   * Remove a track
   */
  removeTrack(trackId: string): void {
    const track = this.tracks.get(trackId);
    if (!track) return;

    // Stop and disconnect track
    if (track.sourceNode) {
      track.sourceNode.stop();
      track.sourceNode.disconnect();
    }

    if (track.gainNode) track.gainNode.disconnect();
    if (track.panNode) track.panNode.disconnect();
    if (track.analyserNode) track.analyserNode.disconnect();

    this.tracks.delete(trackId);
  }

  /**
   * Add level update callback
   */
  onLevelUpdate(callback: (levels: Record<string, AudioLevels>) => void): () => void {
    this.levelUpdateCallbacks.add(callback);
    
    // Return unsubscribe function
    return () => {
      this.levelUpdateCallbacks.delete(callback);
    };
  }

  /**
   * Add time update callback (includes levels, frame, time, playing state)
   */
  onTimeUpdate(callback: (info: TimeUpdateInfo) => void): () => void {
    this.timeUpdateCallbacks.add(callback);
    
    // Return unsubscribe function
    return () => {
      this.timeUpdateCallbacks.delete(callback);
    };
  }

  /**
   * Get track information
   */
  getTrackInfo(trackId: string): AudioTrackState | null {
    return this.tracks.get(trackId) || null;
  }

  /**
   * Get all track IDs
   */
  getTrackIds(): string[] {
    return Array.from(this.tracks.keys());
  }

  /**
   * Check if engine is playing
   */
  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Dispose of the audio engine
   */
  dispose(): void {
    this.stopAll();
    this.stopLevelMonitoring();
    
    this.tracks.forEach((_, trackId) => {
      this.removeTrack(trackId);
    });

    if (this.context) {
      this.context.close();
      this.context = null;
    }

    this.levelUpdateCallbacks.clear();
    this.timeUpdateCallbacks.clear();
    this.isInitialized = false;
  }
}

// Singleton instance
let audioEngineInstance: AudioEngine | null = null;

/**
 * Get the global audio engine instance
 */
export function getAudioEngine(): AudioEngine {
  if (!audioEngineInstance) {
    audioEngineInstance = new AudioEngine();
  }
  return audioEngineInstance;
}

/**
 * Initialize the global audio engine
 */
export async function initializeAudioEngine(): Promise<boolean> {
  const engine = getAudioEngine();
  return await engine.initialize();
}