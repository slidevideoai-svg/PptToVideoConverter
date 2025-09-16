import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { Play, Square, Settings, History, Upload, Volume2, Clock, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { TtsJob, TtsVoice, TtsConfig } from '@shared/schema';

interface TTSPanelProps {
  projectId?: string;
  sceneId?: string;
  onAudioGenerated?: (audioUrl: string, duration: number) => void;
  reuseJobSettings?: TtsJob | null;
  onReuseComplete?: () => void;
  className?: string;
}

interface VoicePreviewProps {
  voice: TtsVoice;
  isSelected: boolean;
  onSelect: (voiceId: string) => void;
}

function VoicePreview({ voice, isSelected, onSelect }: VoicePreviewProps) {
  const [isPlaying, setIsPlaying] = useState(false);

  const handlePreview = () => {
    if (!voice.previewUrl) return;
    
    setIsPlaying(true);
    const audio = new Audio(`/api/tts/voices/${voice.voiceId}/preview`);
    audio.onended = () => setIsPlaying(false);
    audio.onerror = () => setIsPlaying(false);
    audio.play().catch(() => setIsPlaying(false));
  };

  return (
    <div
      className={cn(
        "p-3 border rounded-lg cursor-pointer transition-all hover:shadow-md",
        isSelected && "border-primary bg-primary/5"
      )}
      onClick={() => onSelect(voice.voiceId)}
      data-testid={`voice-option-${voice.voiceId}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">{voice.name}</span>
            {voice.isPremium && <Badge variant="secondary" className="text-xs">Premium</Badge>}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {voice.gender} • {voice.age} • {voice.language}
            {voice.accent && ` (${voice.accent})`}
          </div>
          {voice.description && (
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
              {voice.description}
            </p>
          )}
        </div>
        {voice.previewUrl && (
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handlePreview();
            }}
            disabled={isPlaying}
            data-testid={`button-preview-${voice.voiceId}`}
          >
            {isPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          </Button>
        )}
      </div>
    </div>
  );
}

export function TTSPanel({ projectId, sceneId, onAudioGenerated, reuseJobSettings, onReuseComplete, className }: TTSPanelProps) {
  const [text, setText] = useState('');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('');
  const [speed, setSpeed] = useState([1.0]);
  const [pitch, setPitch] = useState([0]);
  const [volume, setVolume] = useState([1.0]);
  const [emotionalTone, setEmotionalTone] = useState('neutral');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [activeJobs, setActiveJobs] = useState<TtsJob[]>([]);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch available voices
  const { data: voices = [], isLoading: voicesLoading } = useQuery<TtsVoice[]>({
    queryKey: ['/api/tts/voices'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch TTS configuration
  const { data: config } = useQuery<TtsConfig>({
    queryKey: ['/api/tts/config', { projectId }],
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  // Check TTS service status
  const { data: ttsStatus } = useQuery<{
    isConfigured: boolean;
    message: string;
    features: {
      voiceGeneration: boolean;
      voiceSync: boolean;
      voicePreview: boolean;
    };
  }>({
    queryKey: ['/api/tts/status'],
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false,
  });

  // Fetch active jobs
  const { data: jobs = [] } = useQuery<TtsJob[]>({
    queryKey: ['/api/tts/jobs', { status: 'processing' }],
    refetchInterval: 2000, // Poll every 2 seconds
  });

  useEffect(() => {
    setActiveJobs(jobs.filter((job: TtsJob) => 
      job.status === 'processing' || job.status === 'pending'
    ));
  }, [jobs]);

  // Load saved configuration
  useEffect(() => {
    if (config) {
      setSelectedVoiceId(config.defaultVoiceId || '');
      setSpeed([config.defaultSpeed || 1.0]);
      setPitch([config.defaultPitch || 0]);
      setVolume([config.defaultVolume || 1.0]);
      setEmotionalTone('neutral'); // emotionalTone not in schema, using default
    }
  }, [config]);

  // Auto-select first voice if none selected
  useEffect(() => {
    if (voices.length > 0 && !selectedVoiceId) {
      const defaultVoice = voices.find((v: TtsVoice) => !v.isPremium) || voices[0];
      setSelectedVoiceId(defaultVoice.voiceId);
    }
  }, [voices, selectedVoiceId]);

  // Handle reuse job settings
  useEffect(() => {
    if (reuseJobSettings) {
      setText(reuseJobSettings.text);
      setSelectedVoiceId(reuseJobSettings.voiceId || '');
      setSpeed([reuseJobSettings.speed || 1.0]);
      setPitch([reuseJobSettings.pitch || 0]);
      setVolume([reuseJobSettings.volume || 1.0]);
      
      toast({
        title: "Settings Applied",
        description: `Loaded settings from previous TTS job: "${reuseJobSettings.text.substring(0, 30)}..."`,
      });
      
      // Notify parent that reuse is complete
      onReuseComplete?.();
    }
  }, [reuseJobSettings, onReuseComplete, toast]);

  // Save configuration
  const saveConfigMutation = useMutation<TtsConfig, Error, any>({
    mutationFn: async (configData: any) => {
      const response = await apiRequest('POST', '/api/tts/config', {
        ...configData,
        projectId,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tts/config'] });
    },
  });

  // Generate TTS
  const generateTTSMutation = useMutation<TtsJob, Error, any>({
    mutationFn: async (jobData: any) => {
      const response = await apiRequest('POST', '/api/tts/jobs', jobData);
      return response.json();
    },
    onSuccess: (job: TtsJob) => {
      toast({
        title: "TTS Generation Started",
        description: `Generating audio for "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}"`,
      });
      
      // Add to active jobs for monitoring
      setActiveJobs(prev => [...prev, job]);
      
      // Clear text input
      setText('');
      
      // Refresh jobs list
      queryClient.invalidateQueries({ queryKey: ['/api/tts/jobs'] });
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to start TTS generation",
        variant: "destructive",
      });
    },
  });

  // Sync voices from API
  const syncVoicesMutation = useMutation<{ success: boolean }, Error, void>({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/tts/voices/sync');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tts/voices'] });
      toast({
        title: "Voices Updated",
        description: "Voice library synchronized with ElevenLabs",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync voices",
        variant: "destructive",
      });
    },
  });

  const handleGenerate = () => {
    if (!text.trim()) {
      toast({
        title: "Text Required",
        description: "Please enter text to generate speech",
        variant: "destructive",
      });
      return;
    }

    if (!selectedVoiceId) {
      toast({
        title: "Voice Required",
        description: "Please select a voice for generation",
        variant: "destructive",
      });
      return;
    }

    // Save current settings
    saveConfigMutation.mutate({
      defaultVoiceId: selectedVoiceId,
      speed: speed[0],
      pitch: pitch[0],
      volume: volume[0],
      emotionalTone,
      outputFormat: 'mp3',
      sampleRate: 44100,
      bitrate: 128,
    });

    // Start generation
    generateTTSMutation.mutate({
      text: text.trim(),
      voiceId: selectedVoiceId,
      projectId,
      sceneId,
      config: {
        speed: speed[0],
        pitch: pitch[0],
        volume: volume[0],
        emotionalTone,
        outputFormat: 'mp3',
        sampleRate: 44100,
        bitrate: 128,
      },
    });
  };

  const selectedVoice = voices.find((v: TtsVoice) => v.voiceId === selectedVoiceId);

  return (
    <Card className={cn("w-full", className)}>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">Text-to-Speech Generator</CardTitle>
            <CardDescription>
              Generate natural-sounding narration using AI voices
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => syncVoicesMutation.mutate()}
              disabled={syncVoicesMutation.isPending || (ttsStatus && !ttsStatus.isConfigured)}
              data-testid="button-sync-voices"
            >
              <Upload className="w-4 h-4 mr-1" />
              Sync Voices
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAdvanced(!showAdvanced)}
              data-testid="button-toggle-advanced"
            >
              <Settings className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* API Configuration Alert */}
        {ttsStatus && !ttsStatus.isConfigured && (
          <Alert className="border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-950">
            <AlertTriangle className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            <AlertDescription className="text-orange-800 dark:text-orange-200">
              <div className="flex flex-col gap-1">
                <span className="font-medium">ElevenLabs API Key Not Configured</span>
                <span className="text-sm">TTS generation is disabled. Configure your API key to enable voice generation and sync features.</span>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {/* Text Input */}
        <div className="space-y-2">
          <Label htmlFor="tts-text">Text to Generate</Label>
          <Textarea
            id="tts-text"
            placeholder="Enter the text you want to convert to speech..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="min-h-[100px] resize-none"
            maxLength={5000}
            data-testid="input-tts-text"
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{text.length}/5000 characters</span>
            <span>~{Math.ceil(text.split(' ').length / 2.5)} seconds estimated</span>
          </div>
        </div>

        {/* Voice Selection */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Voice Selection</Label>
            {selectedVoice && (
              <Badge variant="outline" className="text-xs">
                {selectedVoice.category}
              </Badge>
            )}
          </div>
          
          {voicesLoading ? (
            <div className="grid grid-cols-1 gap-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto">
              {voices.map((voice: TtsVoice) => (
                <VoicePreview
                  key={voice.id}
                  voice={voice}
                  isSelected={voice.voiceId === selectedVoiceId}
                  onSelect={setSelectedVoiceId}
                />
              ))}
            </div>
          )}
        </div>

        {/* Advanced Configuration */}
        {showAdvanced && (
          <div className="space-y-4 p-4 border rounded-lg bg-muted/20">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Speed Control */}
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Speed: {speed[0].toFixed(1)}x
                </Label>
                <Slider
                  value={speed}
                  onValueChange={setSpeed}
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  className="w-full"
                  data-testid="slider-speed"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>0.5x</span>
                  <span>2.0x</span>
                </div>
              </div>

              {/* Volume Control */}
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Volume2 className="w-3 h-3" />
                  Volume: {Math.round(volume[0] * 100)}%
                </Label>
                <Slider
                  value={volume}
                  onValueChange={setVolume}
                  min={0.1}
                  max={1.0}
                  step={0.1}
                  className="w-full"
                  data-testid="slider-volume"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>10%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Emotional Tone */}
              <div className="space-y-2">
                <Label>Emotional Tone</Label>
                <Select value={emotionalTone} onValueChange={setEmotionalTone}>
                  <SelectTrigger data-testid="select-emotional-tone">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="neutral">Neutral</SelectItem>
                    <SelectItem value="happy">Happy</SelectItem>
                    <SelectItem value="sad">Sad</SelectItem>
                    <SelectItem value="excited">Excited</SelectItem>
                    <SelectItem value="calm">Calm</SelectItem>
                    <SelectItem value="professional">Professional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        )}

        {/* Active Jobs Progress */}
        {activeJobs.length > 0 && (
          <div className="space-y-2">
            <Label>Generation Progress</Label>
            {activeJobs.map((job: TtsJob) => (
              <div key={job.id} className="p-3 border rounded-lg bg-muted/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">
                    {job.text.substring(0, 40)}...
                  </span>
                  <Badge 
                    variant={job.status === 'processing' ? 'default' : 'secondary'}
                    data-testid={`status-${job.id}`}
                  >
                    {job.status}
                  </Badge>
                </div>
                <Progress 
                  value={job.progress || 0} 
                  className="h-2"
                  data-testid={`progress-${job.id}`}
                />
              </div>
            ))}
          </div>
        )}

        {/* Generate Button */}
        <div className="flex items-center gap-3">
          <Button
            onClick={handleGenerate}
            disabled={
              !text.trim() || 
              !selectedVoiceId || 
              generateTTSMutation.isPending ||
              (ttsStatus && !ttsStatus.isConfigured)
            }
            className="flex-1"
            data-testid="button-generate-tts"
          >
            {generateTTSMutation.isPending ? (
              "Generating..."
            ) : ttsStatus && !ttsStatus.isConfigured ? (
              "API Key Required"
            ) : (
              "Generate Speech"
            )}
          </Button>
          
          <Button
            variant="outline"
            onClick={() => {
              // TODO: Open TTS history panel
            }}
            data-testid="button-tts-history"
          >
            <History className="w-4 h-4" />
          </Button>
        </div>

        {/* Character estimate and cost info */}
        <div className="text-xs text-muted-foreground text-center">
          {text && (
            <div className="flex items-center justify-center gap-4">
              <span>Estimated duration: ~{Math.ceil(text.split(' ').length / 2.5)}s</span>
              <span>•</span>
              <span>Characters: {text.length}</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}