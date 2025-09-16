import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { 
  Upload,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Download,
  Trash2,
  Plus,
  Music,
  Mic,
  Volume,
  Settings,
  Search,
  Filter,
  FileAudio,
  Clock,
  HardDrive,
  Eye,
  EyeOff
} from "lucide-react";
import { useDropzone } from "react-dropzone";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { getAudioEngine } from "@/lib/audio-engine";

interface AudioFile {
  id: string;
  name: string;
  url: string;
  size: number;
  duration?: number;
  format: string;
  uploadedAt: string;
}

interface AudioLibraryProps {
  projectId: string;
  sceneId?: string | null;
  onAddToTimeline?: (fileId: string, fileName: string, duration: number) => void;
  className?: string;
}

interface AudioPreviewState {
  fileId: string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
}

const AUDIO_TYPES = [
  { value: 'music', label: 'Music', icon: Music, color: 'bg-blue-500' },
  { value: 'narration', label: 'Narration', icon: Mic, color: 'bg-green-500' },
  { value: 'sfx', label: 'Sound Effects', icon: Volume, color: 'bg-orange-500' },
  { value: 'ambient', label: 'Ambient', icon: Settings, color: 'bg-purple-500' },
];

export default function AudioLibrary({ 
  projectId, 
  sceneId, 
  onAddToTimeline,
  className = "" 
}: AudioLibraryProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [sortBy, setSortBy] = useState("recent");
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [previewState, setPreviewState] = useState<AudioPreviewState>({
    fileId: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 0.7
  });
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const audioEngine = getAudioEngine();

  // Fetch audio library
  const { data: audioFiles, isLoading } = useQuery<AudioFile[]>({
    queryKey: ["/api/projects", projectId, "audio/library"],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${projectId}/audio/library`);
      if (!response.ok) throw new Error("Failed to fetch audio library");
      return response.json();
    },
  });

  // Upload audio mutation
  const uploadAudioMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('audio', file);
      
      // Create a custom request with progress tracking
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const progress = Math.round((event.loaded / event.total) * 100);
            setUploadProgress(prev => ({ ...prev, [file.name]: progress }));
          }
        });
        
        xhr.addEventListener('load', () => {
          setUploadProgress(prev => {
            const newProgress = { ...prev };
            delete newProgress[file.name];
            return newProgress;
          });
          
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(JSON.parse(xhr.responseText));
          } else {
            reject(new Error(`Upload failed: ${xhr.statusText}`));
          }
        });
        
        xhr.addEventListener('error', () => {
          setUploadProgress(prev => {
            const newProgress = { ...prev };
            delete newProgress[file.name];
            return newProgress;
          });
          reject(new Error('Upload failed'));
        });
        
        xhr.open('POST', `/api/projects/${projectId}/audio/upload`);
        xhr.send(formData);
      });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "audio/library"] });
      toast({ 
        title: "Success", 
        description: `Audio file "${data.name}" uploaded successfully` 
      });
    },
    onError: (error: any) => {
      toast({ 
        title: "Upload Error", 
        description: error.message || "Failed to upload audio file", 
        variant: "destructive" 
      });
    },
  });

  // Add to timeline mutation
  const addToTimelineMutation = useMutation({
    mutationFn: async ({ fileId, name, trackType, duration }: { 
      fileId: string; 
      name: string; 
      trackType: string;
      duration: number;
    }) => {
      if (!sceneId) throw new Error("No scene selected");
      
      return apiRequest("POST", `/api/scenes/${sceneId}/audio/from-file`, {
        fileId,
        name,
        trackType,
        duration
      });
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/scenes", sceneId, "audio"] });
      toast({ 
        title: "Success", 
        description: `"${variables.name}" added to timeline` 
      });
      if (onAddToTimeline) {
        onAddToTimeline(variables.fileId, variables.name, variables.duration);
      }
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to add audio to timeline", 
        variant: "destructive" 
      });
    },
  });

  // Setup dropzone for file uploads
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'audio/*': ['.mp3', '.wav', '.ogg', '.m4a', '.aac']
    },
    maxSize: 100 * 1024 * 1024, // 100MB
    onDrop: (acceptedFiles) => {
      acceptedFiles.forEach(file => {
        uploadAudioMutation.mutate(file);
      });
    },
    onDropRejected: (rejectedFiles) => {
      rejectedFiles.forEach(rejection => {
        const error = rejection.errors[0];
        toast({
          title: "Upload Error",
          description: `${rejection.file.name}: ${error.message}`,
          variant: "destructive"
        });
      });
    }
  });

  // Audio preview functions
  const playPreview = useCallback(async (file: AudioFile) => {
    try {
      if (previewState.fileId === file.id && previewState.isPlaying) {
        // Pause current preview
        if (audioRef.current) {
          audioRef.current.pause();
        }
        setPreviewState(prev => ({ ...prev, isPlaying: false }));
        return;
      }

      // Stop any current preview
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }

      // Create new audio element for preview
      const audio = new Audio(file.url);
      audio.volume = previewState.volume;
      
      audio.addEventListener('loadedmetadata', () => {
        setPreviewState(prev => ({
          ...prev,
          fileId: file.id,
          duration: audio.duration,
          currentTime: 0
        }));
      });

      audio.addEventListener('timeupdate', () => {
        setPreviewState(prev => ({
          ...prev,
          currentTime: audio.currentTime
        }));
      });

      audio.addEventListener('ended', () => {
        setPreviewState(prev => ({
          ...prev,
          isPlaying: false,
          currentTime: 0
        }));
      });

      audio.addEventListener('error', (e) => {
        toast({
          title: "Playback Error",
          description: "Failed to play audio file",
          variant: "destructive"
        });
        setPreviewState(prev => ({ ...prev, isPlaying: false }));
      });

      audioRef.current = audio;
      await audio.play();
      
      setPreviewState(prev => ({
        ...prev,
        fileId: file.id,
        isPlaying: true
      }));
    } catch (error) {
      console.error('Audio preview error:', error);
      toast({
        title: "Playback Error",
        description: "Failed to play audio file",
        variant: "destructive"
      });
    }
  }, [previewState, toast]);

  const stopPreview = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPreviewState(prev => ({
      ...prev,
      fileId: null,
      isPlaying: false,
      currentTime: 0,
      duration: 0
    }));
  }, []);

  // Filter and sort audio files
  const filteredFiles = audioFiles?.filter(file => {
    const matchesSearch = file.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'all' || file.format.toLowerCase() === filterType;
    return matchesSearch && matchesFilter;
  }).sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return a.name.localeCompare(b.name);
      case 'size':
        return b.size - a.size;
      case 'recent':
      default:
        return new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime();
    }
  }) || [];

  // Format file size
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Format duration
  const formatDuration = (seconds: number) => {
    if (!seconds) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  return (
    <Card className={`w-full h-full ${className}`} data-testid="audio-library">
      <CardHeader className="p-4 pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Audio Library</CardTitle>
          <Badge variant="outline" className="text-xs">
            {filteredFiles.length} files
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="p-4 pt-0 flex flex-col h-full">
        {/* Upload Area */}
        <div
          {...getRootProps()}
          className={`
            border-2 border-dashed rounded-lg p-6 mb-4 transition-colors cursor-pointer
            ${isDragActive 
              ? 'border-primary bg-primary/5' 
              : 'border-muted-foreground/25 hover:border-primary/50'
            }
          `}
        >
          <input {...getInputProps()} data-testid="audio-upload-input" />
          <div className="text-center space-y-2">
            <Upload className="h-8 w-8 text-muted-foreground mx-auto" />
            <div className="text-sm">
              <span className="font-medium">Click to upload</span> or drag and drop
            </div>
            <div className="text-xs text-muted-foreground">
              MP3, WAV, OGG, M4A, AAC (max 100MB)
            </div>
          </div>
        </div>

        {/* Upload Progress */}
        {Object.keys(uploadProgress).length > 0 && (
          <div className="space-y-2 mb-4">
            {Object.entries(uploadProgress).map(([fileName, progress]) => (
              <div key={fileName} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="truncate">{fileName}</span>
                  <span>{progress}%</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>
            ))}
          </div>
        )}

        {/* Search and Filters */}
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search audio files..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
              data-testid="search-audio-files"
            />
          </div>
          
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-32" data-testid="filter-audio-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="mp3">MP3</SelectItem>
              <SelectItem value="wav">WAV</SelectItem>
              <SelectItem value="ogg">OGG</SelectItem>
              <SelectItem value="m4a">M4A</SelectItem>
              <SelectItem value="aac">AAC</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-32" data-testid="sort-audio-files">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Recent</SelectItem>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="size">Size</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Audio Files Grid */}
        <ScrollArea className="flex-1">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="text-muted-foreground">Loading audio files...</div>
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-center space-y-2">
              <FileAudio className="h-8 w-8 text-muted-foreground" />
              <div className="text-sm text-muted-foreground">
                {searchTerm || filterType !== 'all' 
                  ? 'No files match your search criteria'
                  : 'No audio files uploaded yet'
                }
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredFiles.map((file) => (
                <Card 
                  key={file.id} 
                  className="hover:shadow-md transition-shadow cursor-pointer"
                  data-testid={`audio-file-${file.id}`}
                >
                  <CardContent className="p-3">
                    <div className="space-y-2">
                      {/* File Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm truncate" title={file.name}>
                            {file.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {file.format.toUpperCase()} • {formatFileSize(file.size)}
                          </div>
                        </div>
                        <Badge variant="secondary" className="text-xs ml-2">
                          {file.format}
                        </Badge>
                      </div>

                      {/* Waveform placeholder */}
                      <div className="h-8 bg-muted rounded flex items-center justify-center">
                        <div className="text-xs text-muted-foreground">
                          {formatDuration(file.duration || 0)}
                        </div>
                      </div>

                      {/* Preview Controls */}
                      {previewState.fileId === file.id && (
                        <div className="space-y-2">
                          <Progress 
                            value={previewState.duration ? (previewState.currentTime / previewState.duration) * 100 : 0} 
                            className="h-1"
                          />
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>{formatDuration(previewState.currentTime)}</span>
                            <span>{formatDuration(previewState.duration)}</span>
                          </div>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => playPreview(file)}
                          data-testid={`button-preview-${file.id}`}
                        >
                          {previewState.fileId === file.id && previewState.isPlaying ? (
                            <Pause className="h-3 w-3 mr-1" />
                          ) : (
                            <Play className="h-3 w-3 mr-1" />
                          )}
                          Preview
                        </Button>
                        
                        {sceneId && (
                          <Button
                            variant="default"
                            size="sm"
                            className="flex-1"
                            onClick={() => {
                              // Show track type selection dialog or use default
                              addToTimelineMutation.mutate({
                                fileId: file.id,
                                name: file.name,
                                trackType: 'music', // TODO: Add track type selection
                                duration: file.duration || 0
                              });
                            }}
                            disabled={addToTimelineMutation.isPending}
                            data-testid={`button-add-timeline-${file.id}`}
                          >
                            <Plus className="h-3 w-3 mr-1" />
                            Add
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </ScrollArea>

        {/* Preview Controls */}
        {previewState.fileId && (
          <div className="mt-4 p-3 bg-muted rounded-lg">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">Preview Controls</div>
              <Button
                variant="ghost"
                size="sm"
                onClick={stopPreview}
                data-testid="button-stop-preview"
              >
                Stop
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}