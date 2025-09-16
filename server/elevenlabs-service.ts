import crypto from "crypto";
import fs from "fs";
import path from "path";
import fetch from "node-fetch";

export interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  preview_url?: string;
  category?: string;
  description?: string;
  labels?: {
    accent?: string;
    description?: string;
    age?: string;
    gender?: string;
    use_case?: string;
  };
  settings?: {
    stability?: number;
    similarity_boost?: number;
    style?: number;
    use_speaker_boost?: boolean;
  };
}

export interface TTSGenerationRequest {
  text: string;
  voice_id: string;
  model_id?: string;
  voice_settings?: {
    stability?: number;
    similarity_boost?: number;
    style?: number;
    use_speaker_boost?: boolean;
  };
  output_format?: 'mp3_22050_32' | 'mp3_44100_64' | 'mp3_44100_96' | 'mp3_44100_128' | 'mp3_44100_192';
}

export interface TTSGenerationResponse {
  audio_buffer: Buffer;
  audio_url?: string;
  duration?: number;
  size: number;
  cost_estimate?: number;
}

export interface TTSUsage {
  character_count: number;
  cost_estimate: number;
  monthly_usage?: number;
  remaining_characters?: number;
}

class ElevenLabsService {
  private apiKey: string | null = null;
  private baseUrl = 'https://api.elevenlabs.io/v1';
  private audioDirectory: string;
  private rateLimitDelay = 1000; // 1 second between requests
  private lastRequestTime = 0;

  constructor() {
    this.audioDirectory = path.join(process.cwd(), 'uploads', 'tts');
    this.ensureAudioDirectory();
    this.initializeApiKey();
  }

  private ensureAudioDirectory(): void {
    if (!fs.existsSync(this.audioDirectory)) {
      fs.mkdirSync(this.audioDirectory, { recursive: true });
    }
  }

  private initializeApiKey(): void {
    // Try to get API key from environment variables
    this.apiKey = process.env.ELEVENLABS_API_KEY || null;
    
    if (!this.apiKey) {
      console.warn('ElevenLabs API key not found. TTS functionality will be limited.');
    }
  }

  /**
   * Set API key (useful for user-provided keys)
   */
  setApiKey(apiKey: string): void {
    this.apiKey = apiKey;
  }

  /**
   * Check if API key is available
   */
  isConfigured(): boolean {
    return !!this.apiKey;
  }

  /**
   * Apply rate limiting to prevent API abuse
   */
  private async applyRateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimitDelay) {
      const delay = this.rateLimitDelay - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * Make authenticated request to ElevenLabs API
   */
  private async makeRequest(endpoint: string, options: any = {}): Promise<any> {
    if (!this.apiKey) {
      throw new Error('ElevenLabs API key not configured');
    }

    await this.applyRateLimit();

    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'xi-api-key': this.apiKey,
      'Content-Type': 'application/json',
      ...options.headers,
    };

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`ElevenLabs API Error: ${response.status} - ${errorText}`);
      
      if (response.status === 401) {
        throw new Error('Invalid ElevenLabs API key');
      } else if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please try again later.');
      } else if (response.status === 422) {
        throw new Error('Invalid request parameters');
      } else {
        throw new Error(`ElevenLabs API error: ${response.status} - ${errorText}`);
      }
    }

    return response;
  }

  /**
   * Get all available voices from ElevenLabs
   */
  async getVoices(): Promise<ElevenLabsVoice[]> {
    try {
      const response = await this.makeRequest('/voices');
      const data = await response.json();
      return data.voices || [];
    } catch (error) {
      console.error('Error fetching voices:', error);
      throw error;
    }
  }

  /**
   * Get specific voice details
   */
  async getVoice(voiceId: string): Promise<ElevenLabsVoice> {
    try {
      const response = await this.makeRequest(`/voices/${voiceId}`);
      return await response.json();
    } catch (error) {
      console.error(`Error fetching voice ${voiceId}:`, error);
      throw error;
    }
  }

  /**
   * Generate TTS audio from text
   */
  async generateTTS(request: TTSGenerationRequest): Promise<TTSGenerationResponse> {
    try {
      const {
        text,
        voice_id,
        model_id = 'eleven_monolingual_v1',
        voice_settings = {},
        output_format = 'mp3_44100_128'
      } = request;

      // Validate text length (ElevenLabs has character limits)
      if (text.length > 5000) {
        throw new Error('Text too long. Maximum 5000 characters per request.');
      }

      const requestBody = {
        text,
        model_id,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.0,
          use_speaker_boost: true,
          ...voice_settings,
        },
      };

      const response = await this.makeRequest(`/text-to-speech/${voice_id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'audio/mpeg',
        },
        body: JSON.stringify(requestBody),
      });

      const audioBuffer = Buffer.from(await response.arrayBuffer());
      
      // Generate unique filename
      const hash = crypto.createHash('md5')
        .update(`${text}_${voice_id}_${JSON.stringify(voice_settings)}`)
        .digest('hex');
      const filename = `tts_${hash}_${Date.now()}.mp3`;
      const audioPath = path.join(this.audioDirectory, filename);
      
      // Save audio file
      fs.writeFileSync(audioPath, audioBuffer);

      // Calculate estimated duration (rough estimate: ~150 chars per minute for average speech)
      const estimatedDuration = Math.ceil((text.length / 150) * 60); // in seconds
      
      return {
        audio_buffer: audioBuffer,
        audio_url: `/uploads/tts/${filename}`,
        duration: estimatedDuration,
        size: audioBuffer.length,
        cost_estimate: this.calculateCost(text.length),
      };
    } catch (error) {
      console.error('Error generating TTS:', error);
      throw error;
    }
  }

  /**
   * Generate TTS with streaming (for real-time feedback)
   */
  async generateTTSStream(request: TTSGenerationRequest): Promise<ReadableStream> {
    try {
      const {
        text,
        voice_id,
        model_id = 'eleven_monolingual_v1',
        voice_settings = {}
      } = request;

      const requestBody = {
        text,
        model_id,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.0,
          use_speaker_boost: true,
          ...voice_settings,
        },
        optimize_streaming_latency: 1, // Enable streaming optimization
      };

      const response = await this.makeRequest(`/text-to-speech/${voice_id}/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'audio/mpeg',
        },
        body: JSON.stringify(requestBody),
      });

      return response.body as ReadableStream;
    } catch (error) {
      console.error('Error generating TTS stream:', error);
      throw error;
    }
  }

  /**
   * Get current usage/subscription info
   */
  async getUsage(): Promise<TTSUsage> {
    try {
      const response = await this.makeRequest('/user/subscription');
      const data = await response.json();
      
      return {
        character_count: data.character_count || 0,
        cost_estimate: 0, // Will be calculated based on pricing
        monthly_usage: data.character_count || 0,
        remaining_characters: data.character_limit - (data.character_count || 0),
      };
    } catch (error) {
      console.error('Error fetching usage:', error);
      throw error;
    }
  }

  /**
   * Calculate estimated cost based on character count
   * Note: ElevenLabs pricing varies by subscription tier
   */
  private calculateCost(characterCount: number): number {
    // Basic pricing estimation (actual pricing depends on subscription)
    // Starter: $5/month for 30k chars (~$0.00017 per char)
    // Creator: $22/month for 100k chars (~$0.00022 per char)
    // Pro: $99/month for 500k chars (~$0.0002 per char)
    const costPerCharacter = 0.0002; // Rough estimate
    return characterCount * costPerCharacter;
  }

  /**
   * Validate voice settings
   */
  validateVoiceSettings(settings: any): boolean {
    const { stability, similarity_boost, style, use_speaker_boost } = settings;
    
    if (stability !== undefined && (stability < 0 || stability > 1)) {
      throw new Error('Stability must be between 0 and 1');
    }
    
    if (similarity_boost !== undefined && (similarity_boost < 0 || similarity_boost > 1)) {
      throw new Error('Similarity boost must be between 0 and 1');
    }
    
    if (style !== undefined && (style < 0 || style > 1)) {
      throw new Error('Style must be between 0 and 1');
    }
    
    if (use_speaker_boost !== undefined && typeof use_speaker_boost !== 'boolean') {
      throw new Error('Use speaker boost must be a boolean');
    }
    
    return true;
  }

  /**
   * Get voice preview URL for sampling
   */
  async getVoicePreview(voiceId: string): Promise<string | null> {
    try {
      const voice = await this.getVoice(voiceId);
      return voice.preview_url || null;
    } catch (error) {
      console.error(`Error getting voice preview for ${voiceId}:`, error);
      return null;
    }
  }

  /**
   * Clean up old TTS files
   */
  async cleanupOldFiles(maxAgeHours: number = 24): Promise<void> {
    try {
      const files = fs.readdirSync(this.audioDirectory);
      const now = Date.now();
      const maxAge = maxAgeHours * 60 * 60 * 1000;

      for (const file of files) {
        if (file.startsWith('tts_')) {
          const filePath = path.join(this.audioDirectory, file);
          const stats = fs.statSync(filePath);
          
          if (now - stats.mtime.getTime() > maxAge) {
            fs.unlinkSync(filePath);
            console.log(`Cleaned up old TTS file: ${file}`);
          }
        }
      }
    } catch (error) {
      console.error('Error cleaning up TTS files:', error);
    }
  }

  /**
   * Test API connection and key validity
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.getVoices();
      return true;
    } catch (error) {
      console.error('ElevenLabs connection test failed:', error);
      return false;
    }
  }
}

// Create singleton instance
export const elevenLabsService = new ElevenLabsService();

// Auto cleanup old files every hour
setInterval(() => {
  elevenLabsService.cleanupOldFiles();
}, 60 * 60 * 1000);

export default elevenLabsService;