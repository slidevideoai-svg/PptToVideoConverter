import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { 
  Volume2, 
  VolumeX, 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward,
  Headphones,
  Music,
  Mic,
  Settings,
  Upload,
  Trash2,
  Edit3,
  Lock,
  Unlock
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { getAudioEngine, initializeAudioEngine, type AudioLevels } from "@/lib/audio-engine";
import type { AudioTrack } from "@/lib/types";

interface AudioMixerProps {
  projectId: string;
  sceneId: string | null;
  isPlaying?: boolean;
  currentFrame?: number;
  onPlayStateChange?: (isPlaying: boolean) => void;
}

interface TrackState {
  volume: number;
  isMuted: boolean;
  isSolo: boolean;
  isLocked: boolean;
  isPlaying: boolean;
  isLoaded: boolean;
  level: number; // Current audio level for VU meter
  peak: number; // Peak level for VU meter
  rms: number; // RMS level for VU meter
  clipping: boolean; // Clipping indicator
}

interface MasterState {
  volume: number;
  isMuted: boolean;
  soloActive: boolean; // If any track is in solo mode
  level: number;
  peak: number;
  rms: number;
  clipping: boolean;
}

const TRACK_COLORS = {
  music: "bg-blue-500",
  narration: "bg-green-500", 
  sfx: "bg-orange-500",
  ambient: "bg-purple-500"
};

export default function AudioMixer({ 
  projectId, 
  sceneId, 
  isPlaying = false, 
  currentFrame = 0,
  onPlayStateChange 
}: AudioMixerProps) {
  const [trackStates, setTrackStates] = useState<Record<string, TrackState>>({});
  const [masterState, setMasterState] = useState<MasterState>({
    volume: 100,
    isMuted: false,
    soloActive: false,
    level: 0,
    peak: 0,
    rms: 0,
    clipping: false
  });
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [trackNames, setTrackNames] = useState<Record<string, string>>({});
  const [isEngineInitialized, setIsEngineInitialized] = useState(false);
  
  const animationFrameRef = useRef<number | null>(null);
  const audioEngine = getAudioEngine();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch audio tracks for current scene
  const { data: audioTracks, isLoading } = useQuery<AudioTrack[]>({
    queryKey: ["/api/scenes", sceneId, "audio"],
    queryFn: async () => {
      if (!sceneId) return [];
      const response = await fetch(`/api/scenes/${sceneId}/audio`);
      if (!response.ok) throw new Error("Failed to fetch audio tracks");
      return response.json();
    },
    enabled: !!sceneId,
  });

  // Initialize audio engine
  useEffect(() => {
    const initEngine = async () => {
      try {
        const initialized = await initializeAudioEngine();
        setIsEngineInitialized(initialized);
        if (!initialized) {
          toast({
            title: "Audio Error",
            description: "Failed to initialize audio engine. Audio features may not work.",
            variant: "destructive"
          });
        }
      } catch (error) {
        console.error('Failed to initialize audio engine:', error);
        toast({
          title: "Audio Error", 
          description: "Audio engine initialization failed",
          variant: "destructive"
        });
      }
    };

    initEngine();

    // Cleanup on unmount
    return () => {
      audioEngine.dispose();
    };
  }, [audioEngine, toast]);

  // Initialize track states and load audio when tracks change
  useEffect(() => {
    if (audioTracks && isEngineInitialized) {
      const newTrackStates: Record<string, TrackState> = {};
      const newTrackNames: Record<string, string> = {};
      
      audioTracks.forEach(track => {
        newTrackStates[track.id] = {
          volume: Math.round((track.volume || 1.0) * 100),
          isMuted: track.isMuted || false,
          isSolo: false,
          isLocked: track.isLocked || false,
          isPlaying: false,
          isLoaded: false,
          level: 0,
          peak: 0,
          rms: 0,
          clipping: false
        };
        newTrackNames[track.id] = track.name;

        // Load audio into engine
        if (track.sourceUrl) {
          audioEngine.loadTrack(track.id, track.sourceUrl).then(success => {
            if (success) {
              setTrackStates(prev => ({
                ...prev,
                [track.id]: { ...prev[track.id], isLoaded: true }
              }));
              
              // Set initial engine state to match track data
              audioEngine.setTrackVolume(track.id, (track.volume || 1.0));
              audioEngine.setTrackPan(track.id, (track.pan || 0.0));
              audioEngine.setTrackMute(track.id, track.isMuted || false);
            } else {
              toast({
                title: "Audio Error",
                description: `Failed to load audio track: ${track.name}`,
                variant: "destructive"
              });
            }
          }).catch(error => {
            console.error(`Error loading track ${track.id}:`, error);
          });
        }
      });
      
      setTrackStates(newTrackStates);
      setTrackNames(newTrackNames);
      
      // Update solo active state
      const hasSolo = Object.values(newTrackStates).some(state => state.isSolo);
      setMasterState(prev => ({ ...prev, soloActive: hasSolo }));
    }
  }, [audioTracks, isEngineInitialized, audioEngine, toast]);

  // Set up real-time audio level monitoring
  useEffect(() => {
    if (!isEngineInitialized) return;

    const unsubscribe = audioEngine.onLevelUpdate((levels: Record<string, AudioLevels>) => {
      // Update track levels
      setTrackStates(prev => {
        const newStates = { ...prev };
        Object.keys(newStates).forEach(trackId => {
          if (levels[trackId]) {
            newStates[trackId] = {
              ...newStates[trackId],
              level: levels[trackId].peak * 100,
              peak: Math.max(newStates[trackId].peak, levels[trackId].peak * 100),
              rms: levels[trackId].rms * 100,
              clipping: levels[trackId].clipping
            };
          }
        });
        return newStates;
      });

      // Update master levels
      if (levels.master) {
        setMasterState(prev => ({
          ...prev,
          level: levels.master.peak * 100,
          peak: Math.max(prev.peak, levels.master.peak * 100),
          rms: levels.master.rms * 100,
          clipping: levels.master.clipping
        }));
      }
    });

    return unsubscribe;
  }, [isEngineInitialized, audioEngine]);

  // Handle playback state changes
  useEffect(() => {
    if (!isEngineInitialized) return;

    if (isPlaying && !audioEngine.getIsPlaying()) {
      // Start playback
      audioEngine.playAll(currentFrame / 30); // Convert frame to seconds (assuming 30fps)
    } else if (!isPlaying && audioEngine.getIsPlaying()) {
      // Pause playback
      audioEngine.pauseAll();
    }
  }, [isPlaying, currentFrame, audioEngine, isEngineInitialized]);

  // Update audio track mutation
  const updateTrackMutation = useMutation({
    mutationFn: async ({ trackId, updates }: { trackId: string; updates: any }) => {
      return apiRequest("PUT", `/api/audio/${trackId}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scenes", sceneId, "audio"] });
    },
    onError: () => {
      toast({ 
        title: "Error", 
        description: "Failed to update audio track", 
        variant: "destructive" 
      });
    },
  });

  // Handle volume change
  const handleVolumeChange = useCallback((trackId: string, volume: number) => {
    setTrackStates(prev => ({
      ...prev,
      [trackId]: { ...prev[trackId], volume }
    }));
    
    // Update audio engine immediately
    if (isEngineInitialized) {
      audioEngine.setTrackVolume(trackId, volume / 100);
    }
    
    // Update in database
    updateTrackMutation.mutate({
      trackId,
      updates: { volume: volume / 100 }
    });
  }, [updateTrackMutation, audioEngine, isEngineInitialized]);

  // Handle mute toggle
  const handleMuteToggle = useCallback((trackId: string) => {
    setTrackStates(prev => {
      const newState = {
        ...prev,
        [trackId]: { 
          ...prev[trackId], 
          isMuted: !prev[trackId].isMuted 
        }
      };
      
      // Update audio engine immediately
      if (isEngineInitialized) {
        audioEngine.setTrackMute(trackId, newState[trackId].isMuted);
      }
      
      // Update in database
      updateTrackMutation.mutate({
        trackId,
        updates: { isMuted: newState[trackId].isMuted }
      });
      
      return newState;
    });
  }, [updateTrackMutation, audioEngine, isEngineInitialized]);

  // Handle solo toggle (professional behavior: multiple tracks can be soloed)
  const handleSoloToggle = useCallback((trackId: string) => {
    setTrackStates(prev => {
      const newStates = { ...prev };
      
      // Toggle solo state for this track only
      newStates[trackId].isSolo = !newStates[trackId].isSolo;
      
      // Update audio engine for all tracks to apply solo/mute logic
      if (isEngineInitialized) {
        Object.keys(newStates).forEach(id => {
          audioEngine.setTrackSolo(id, newStates[id].isSolo);
        });
      }
      
      // Update master solo state
      const hasSolo = Object.values(newStates).some(state => state.isSolo);
      setMasterState(prev => ({ ...prev, soloActive: hasSolo }));
      
      return newStates;
    });
  }, [audioEngine, isEngineInitialized]);

  // Handle master volume change
  const handleMasterVolumeChange = useCallback((volume: number) => {
    setMasterState(prev => ({ ...prev, volume }));
    
    // Update audio engine immediately
    if (isEngineInitialized) {
      audioEngine.setMasterVolume(volume / 100);
    }
  }, [audioEngine, isEngineInitialized]);

  // Handle master mute toggle
  const handleMasterMuteToggle = useCallback(() => {
    setMasterState(prev => {
      const newState = { ...prev, isMuted: !prev.isMuted };
      
      // Update audio engine immediately using proper master mute method
      if (isEngineInitialized) {
        audioEngine.setMasterMute(newState.isMuted);
      }
      
      return newState;
    });
  }, [audioEngine, isEngineInitialized]);

  // Handle track name edit
  const handleTrackNameSave = useCallback((trackId: string, newName: string) => {
    setTrackNames(prev => ({ ...prev, [trackId]: newName }));
    setEditingTrackId(null);
    
    // Update in database
    updateTrackMutation.mutate({
      trackId,
      updates: { name: newName }
    });
  }, [updateTrackMutation]);

  // Real-time audio level monitoring from AudioEngine
  useEffect(() => {
    if (!isEngineInitialized) return;

    const unsubscribe = audioEngine.onLevelUpdate((levels: Record<string, AudioLevels>) => {
      // Update track levels
      setTrackStates(prev => {
        const newStates = { ...prev };
        Object.keys(newStates).forEach(trackId => {
          if (levels[trackId]) {
            newStates[trackId] = {
              ...newStates[trackId],
              level: levels[trackId].peak * 100,
              peak: Math.max(newStates[trackId].peak || 0, levels[trackId].peak * 100),
              rms: levels[trackId].rms * 100,
              clipping: levels[trackId].clipping
            };
          } else {
            newStates[trackId] = {
              ...newStates[trackId],
              level: 0,
              rms: 0,
              clipping: false
            };
          }
        });
        return newStates;
      });

      // Update master levels
      if (levels.master) {
        setMasterState(prev => ({
          ...prev,
          level: levels.master.peak * 100,
          peak: Math.max(prev.peak, levels.master.peak * 100),
          rms: levels.master.rms * 100,
          clipping: levels.master.clipping
        }));
      }
    });

    return unsubscribe;
  }, [isEngineInitialized, audioEngine]);

  // VU Meter Component
  const VUMeter = ({ level, peak, height = 120 }: { level: number; peak: number; height?: number }) => {
    const segments = 12;
    const segmentHeight = height / segments;
    
    return (
      <div className="flex flex-col-reverse gap-1" style={{ height }}>
        {Array.from({ length: segments }, (_, i) => {
          const segmentLevel = (i + 1) / segments * 100;
          const isActive = level >= segmentLevel;
          const isPeak = peak >= segmentLevel && peak < segmentLevel + (100 / segments);
          
          let bgColor = "bg-gray-300 dark:bg-gray-700";
          if (isActive || isPeak) {
            if (segmentLevel > 85) bgColor = "bg-red-500";
            else if (segmentLevel > 70) bgColor = "bg-yellow-500";
            else bgColor = "bg-green-500";
          }
          
          return (
            <div
              key={i}
              className={`w-full rounded-sm transition-colors ${bgColor}`}
              style={{ height: segmentHeight - 2 }}
            />
          );
        })}
      </div>
    );
  };

  // Track Fader Component
  const TrackFader = ({ track, trackState }: { track: AudioTrack; trackState: TrackState }) => {
    const trackColor = TRACK_COLORS[track.trackType as keyof typeof TRACK_COLORS] || "bg-gray-500";
    const isEditingName = editingTrackId === track.id;
    
    // Determine if track should be audible
    const isAudible = !trackState.isMuted && 
      (!masterState.soloActive || trackState.isSolo) && 
      !masterState.isMuted;

    return (
      <Card className="w-24 h-full">
        <CardHeader className="p-2 pb-1">
          <div className="space-y-1">
            {/* Track Type Badge */}
            <Badge 
              variant="secondary" 
              className={`text-xs ${trackColor} text-white border-none`}
            >
              {track.trackType}
            </Badge>
            
            {/* Track Name */}
            {isEditingName ? (
              <Input
                defaultValue={trackNames[track.id]}
                className="h-6 text-xs p-1"
                onBlur={(e) => handleTrackNameSave(track.id, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleTrackNameSave(track.id, e.currentTarget.value);
                  } else if (e.key === 'Escape') {
                    setEditingTrackId(null);
                  }
                }}
                autoFocus
                data-testid={`input-track-name-${track.id}`}
              />
            ) : (
              <div 
                className="text-xs font-medium truncate cursor-pointer hover:bg-muted rounded px-1"
                onClick={() => setEditingTrackId(track.id)}
                data-testid={`text-track-name-${track.id}`}
              >
                {trackNames[track.id]}
              </div>
            )}
          </div>
        </CardHeader>
        
        <CardContent className="p-2 pt-0 flex flex-col h-full">
          {/* VU Meter */}
          <div className="flex justify-center mb-2">
            <VUMeter level={trackState.level} peak={trackState.peak} height={100} />
          </div>
          
          {/* Volume Fader */}
          <div className="flex-1 flex flex-col items-center space-y-2">
            <div className="flex-1 flex items-center">
              <Slider
                value={[trackState.volume]}
                onValueChange={([value]) => handleVolumeChange(track.id, value)}
                max={100}
                min={0}
                step={1}
                orientation="vertical"
                className="h-full"
                data-testid={`slider-track-volume-${track.id}`}
              />
            </div>
            
            {/* Volume Display */}
            <div className="text-xs text-center font-mono w-full">
              {trackState.volume}%
            </div>
          </div>
          
          {/* Control Buttons */}
          <div className="space-y-1 mt-2">
            {/* Solo Button */}
            <Button
              variant={trackState.isSolo ? "default" : "outline"}
              size="sm"
              className="w-full h-6 text-xs"
              onClick={() => handleSoloToggle(track.id)}
              data-testid={`button-track-solo-${track.id}`}
            >
              S
            </Button>
            
            {/* Mute Button */}
            <Button
              variant={trackState.isMuted ? "destructive" : "outline"}
              size="sm"
              className="w-full h-6 text-xs"
              onClick={() => handleMuteToggle(track.id)}
              data-testid={`button-track-mute-${track.id}`}
            >
              M
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading audio mixer...</div>
      </div>
    );
  }

  if (!sceneId) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-2">
          <Music className="h-8 w-8 text-muted-foreground mx-auto" />
          <div className="text-muted-foreground">Select a scene to view audio mixer</div>
        </div>
      </div>
    );
  }

  return (
    <Card className="w-full h-full" data-testid="audio-mixer">
      <CardHeader className="p-4 pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Audio Mixer</CardTitle>
          <div className="flex items-center space-x-2">
            <Badge variant="outline" className="text-xs">
              {audioTracks?.length || 0} tracks
            </Badge>
            {masterState.soloActive && (
              <Badge variant="secondary" className="text-xs bg-yellow-500 text-white">
                SOLO
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="p-4 pt-0">
        <div className="flex space-x-2 h-80">
          {/* Audio Tracks */}
          <ScrollArea className="flex-1">
            <div className="flex space-x-2 p-1">
              {audioTracks?.map((track) => (
                <TrackFader
                  key={track.id}
                  track={track}
                  trackState={trackStates[track.id] || {
                    volume: 100,
                    isMuted: false,
                    isSolo: false,
                    isLocked: false,
                    isPlaying: false,
                    level: 0,
                    peak: 0
                  }}
                />
              ))}
              
              {audioTracks?.length === 0 && (
                <div className="flex-1 flex items-center justify-center text-center">
                  <div className="space-y-2">
                    <Volume2 className="h-8 w-8 text-muted-foreground mx-auto" />
                    <div className="text-sm text-muted-foreground">
                      No audio tracks in this scene
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Upload audio files to get started
                    </div>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
          
          {/* Master Section */}
          <Separator orientation="vertical" className="mx-2" />
          
          <Card className="w-28">
            <CardHeader className="p-2 pb-1">
              <CardTitle className="text-sm text-center">MASTER</CardTitle>
            </CardHeader>
            
            <CardContent className="p-2 pt-0 flex flex-col h-full">
              {/* Master VU Meter */}
              <div className="flex justify-center mb-2">
                <VUMeter 
                  level={masterState.isMuted ? 0 : (masterState.level || 0)} 
                  peak={masterState.isMuted ? 0 : (masterState.peak || 0)} 
                  height={100} 
                />
              </div>
              
              {/* Master Volume Fader */}
              <div className="flex-1 flex flex-col items-center space-y-2">
                <div className="flex-1 flex items-center">
                  <Slider
                    value={[masterState.volume]}
                    onValueChange={([value]) => handleMasterVolumeChange(value)}
                    max={100}
                    min={0}
                    step={1}
                    orientation="vertical"
                    className="h-full"
                    data-testid="slider-master-volume"
                  />
                </div>
                
                {/* Master Volume Display */}
                <div className="text-xs text-center font-mono w-full">
                  {masterState.volume}%
                </div>
              </div>
              
              {/* Master Controls */}
              <div className="mt-2">
                <Button
                  variant={masterState.isMuted ? "destructive" : "outline"}
                  size="sm"
                  className="w-full h-8 text-xs"
                  onClick={handleMasterMuteToggle}
                  data-testid="button-master-mute"
                >
                  {masterState.isMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </CardContent>
    </Card>
  );
}