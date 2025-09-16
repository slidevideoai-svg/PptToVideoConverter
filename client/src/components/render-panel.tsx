import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Video, 
  Download, 
  Play, 
  Pause, 
  Square, 
  Settings, 
  Clock, 
  HardDrive,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Loader2,
  Save,
  Trash2,
  Star
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { RenderJob, RenderPreset } from "@shared/schema";

interface RenderPanelProps {
  projectId: string;
  projectName?: string;
  onRenderComplete?: (job: RenderJob) => void;
}

interface RenderSettings {
  jobType: "full" | "preview" | "section";
  resolution: string;
  fps: number;
  format: string;
  codec: string;
  quality: string;
  compressionLevel: number;
  audioCodec: string;
  audioBitrate: number;
  audioSampleRate: number;
  startFrame?: number;
  endFrame?: number;
  maxRetries: number;
}

const DEFAULT_SETTINGS: RenderSettings = {
  jobType: "full",
  resolution: "1920x1080",
  fps: 30,
  format: "mp4",
  codec: "h264",
  quality: "high",
  compressionLevel: 23,
  audioCodec: "aac",
  audioBitrate: 192,
  audioSampleRate: 44100,
  maxRetries: 3,
};

const RESOLUTION_OPTIONS = [
  { value: "1280x720", label: "HD (720p)", aspectRatio: "16:9" },
  { value: "1920x1080", label: "Full HD (1080p)", aspectRatio: "16:9" },
  { value: "2560x1440", label: "2K (1440p)", aspectRatio: "16:9" },
  { value: "3840x2160", label: "4K (2160p)", aspectRatio: "16:9" },
  { value: "1080x1920", label: "Vertical (9:16)", aspectRatio: "9:16" },
  { value: "1080x1080", label: "Square (1:1)", aspectRatio: "1:1" },
];

const FPS_OPTIONS = [
  { value: 24, label: "24 fps (Cinematic)" },
  { value: 30, label: "30 fps (Standard)" },
  { value: 60, label: "60 fps (Smooth)" },
];

const FORMAT_OPTIONS = [
  { value: "mp4", label: "MP4", description: "Universal compatibility" },
  { value: "webm", label: "WebM", description: "Web optimized" },
  { value: "mov", label: "MOV", description: "ProRes compatible" },
];

const CODEC_OPTIONS = [
  { value: "h264", label: "H.264", description: "Best compatibility" },
  { value: "h265", label: "H.265/HEVC", description: "Better compression" },
  { value: "vp9", label: "VP9", description: "WebM codec" },
];

const QUALITY_OPTIONS = [
  { value: "low", label: "Low", description: "Smaller file size" },
  { value: "medium", label: "Medium", description: "Balanced quality" },
  { value: "high", label: "High", description: "Better quality" },
  { value: "ultra", label: "Ultra", description: "Best quality" },
];

export default function RenderPanel({ projectId, projectName, onRenderComplete }: RenderPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [settings, setSettings] = useState<RenderSettings>(DEFAULT_SETTINGS);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("quick");
  const [showSavePresetDialog, setShowSavePresetDialog] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch render jobs for this project
  const { data: renderJobs, refetch: refetchJobs } = useQuery<RenderJob[]>({
    queryKey: ["/api/projects", projectId, "render-jobs"],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${projectId}/render-jobs`);
      if (!response.ok) throw new Error("Failed to fetch render jobs");
      return response.json();
    },
  });

  // Fetch render presets
  const { data: presets } = useQuery<RenderPreset[]>({
    queryKey: ["/api/render-presets"],
  });

  // Current active job
  const activeJob = renderJobs?.find(job => 
    job.status === "pending" || job.status === "queued" || job.status === "rendering"
  );

  // Create render job mutation
  const createRenderJob = useMutation({
    mutationFn: async (renderSettings: RenderSettings) => {
      return apiRequest(`/api/projects/${projectId}/render`, {
        method: "POST",
        body: JSON.stringify(renderSettings),
      });
    },
    onSuccess: (job: RenderJob) => {
      setCurrentJobId(job.id);
      toast({
        title: "Render Started",
        description: "Your video is being rendered. This may take a few minutes.",
      });
      refetchJobs();
      startProgressPolling(job.id);
    },
    onError: (error: any) => {
      toast({
        title: "Render Failed",
        description: error.message || "Failed to start render job",
        variant: "destructive",
      });
    },
  });

  // Cancel render job mutation
  const cancelRenderJob = useMutation({
    mutationFn: async (jobId: string) => {
      return apiRequest(`/api/render-jobs/${jobId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      toast({
        title: "Render Cancelled",
        description: "The render job has been cancelled.",
      });
      refetchJobs();
      setCurrentJobId(null);
    },
  });

  // Save preset mutation
  const savePreset = useMutation({
    mutationFn: async (preset: Partial<RenderPreset>) => {
      return apiRequest("/api/render-presets", {
        method: "POST",
        body: JSON.stringify(preset),
      });
    },
    onSuccess: () => {
      toast({
        title: "Preset Saved",
        description: `Your render preset "${presetName}" has been saved.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/render-presets"] });
      setShowSavePresetDialog(false);
      setPresetName("");
    },
  });

  // Poll for render progress
  const startProgressPolling = (jobId: string) => {
    const eventSource = new EventSource(`/api/render-jobs/${jobId}/progress`);
    
    eventSource.onmessage = (event) => {
      const job = JSON.parse(event.data) as RenderJob;
      
      // Update job in cache
      queryClient.setQueryData<RenderJob[]>(
        ["/api/projects", projectId, "render-jobs"],
        (oldJobs) => {
          if (!oldJobs) return [job];
          return oldJobs.map(j => j.id === job.id ? job : j);
        }
      );
      
      // Check if complete
      if (job.status === "completed") {
        eventSource.close();
        setCurrentJobId(null);
        toast({
          title: "Render Complete",
          description: "Your video is ready for download.",
        });
        onRenderComplete?.(job);
      } else if (job.status === "failed") {
        eventSource.close();
        setCurrentJobId(null);
        toast({
          title: "Render Failed",
          description: job.errorMessage || "An error occurred during rendering.",
          variant: "destructive",
        });
      }
    };
    
    eventSource.onerror = () => {
      eventSource.close();
      refetchJobs();
    };
  };

  // Apply preset
  const applyPreset = (preset: RenderPreset) => {
    setSettings({
      ...settings,
      resolution: preset.resolution,
      fps: preset.fps,
      format: preset.format,
      codec: preset.codec,
      quality: preset.quality,
      compressionLevel: preset.compressionLevel || 23,
      audioCodec: preset.audioCodec || "aac",
      audioBitrate: preset.audioBitrate || 192,
      audioSampleRate: preset.audioSampleRate || 44100,
    });
    setSelectedPreset(preset.id);
  };

  // Calculate estimated file size
  const estimateFileSize = () => {
    const [width, height] = settings.resolution.split("x").map(Number);
    const pixels = width * height;
    const duration = 60; // Assume 60 seconds for estimation
    const bitrate = settings.quality === "low" ? 2000000 :
                   settings.quality === "medium" ? 5000000 :
                   settings.quality === "high" ? 10000000 : 20000000;
    const sizeBytes = (bitrate * duration) / 8;
    const sizeMB = sizeBytes / (1024 * 1024);
    return Math.round(sizeMB);
  };

  // Get status badge
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
      case "queued":
        return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" />Queued</Badge>;
      case "rendering":
        return <Badge variant="default"><Loader2 className="w-3 h-3 mr-1 animate-spin" />Rendering</Badge>;
      case "completed":
        return <Badge variant="success"><CheckCircle2 className="w-3 h-3 mr-1" />Complete</Badge>;
      case "failed":
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Failed</Badge>;
      case "cancelled":
        return <Badge variant="secondary"><Square className="w-3 h-3 mr-1" />Cancelled</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="default" size="sm">
          <Video className="w-4 h-4 mr-2" />
          Render Video
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle>Render Video</DialogTitle>
          <DialogDescription>
            Configure render settings and export your project as a video
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="quick">Quick Export</TabsTrigger>
            <TabsTrigger value="advanced">Advanced Settings</TabsTrigger>
            <TabsTrigger value="history">Render History</TabsTrigger>
          </TabsList>

          <TabsContent value="quick" className="space-y-4">
            {/* Presets */}
            {presets && presets.length > 0 && (
              <div className="space-y-2">
                <Label>Presets</Label>
                <div className="grid grid-cols-3 gap-2">
                  {presets.map((preset) => (
                    <Button
                      key={preset.id}
                      variant={selectedPreset === preset.id ? "default" : "outline"}
                      size="sm"
                      onClick={() => applyPreset(preset)}
                      className="justify-start"
                    >
                      {preset.isDefault && <Star className="w-3 h-3 mr-1" />}
                      {preset.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Settings */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Resolution</Label>
                <Select
                  value={settings.resolution}
                  onValueChange={(value) => setSettings({ ...settings, resolution: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RESOLUTION_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        <div className="flex items-center justify-between w-full">
                          <span>{option.label}</span>
                          <span className="text-xs text-muted-foreground ml-2">
                            {option.aspectRatio}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Frame Rate</Label>
                <Select
                  value={settings.fps.toString()}
                  onValueChange={(value) => setSettings({ ...settings, fps: Number(value) })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FPS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value.toString()}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Format</Label>
                <RadioGroup
                  value={settings.format}
                  onValueChange={(value) => setSettings({ ...settings, format: value })}
                >
                  {FORMAT_OPTIONS.map((option) => (
                    <div key={option.value} className="flex items-center space-x-2">
                      <RadioGroupItem value={option.value} id={`format-${option.value}`} />
                      <Label
                        htmlFor={`format-${option.value}`}
                        className="flex-1 cursor-pointer"
                      >
                        <div>
                          <div className="font-medium">{option.label}</div>
                          <div className="text-xs text-muted-foreground">{option.description}</div>
                        </div>
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label>Quality</Label>
                <RadioGroup
                  value={settings.quality}
                  onValueChange={(value) => setSettings({ ...settings, quality: value })}
                >
                  {QUALITY_OPTIONS.map((option) => (
                    <div key={option.value} className="flex items-center space-x-2">
                      <RadioGroupItem value={option.value} id={`quality-${option.value}`} />
                      <Label
                        htmlFor={`quality-${option.value}`}
                        className="flex-1 cursor-pointer"
                      >
                        <div>
                          <div className="font-medium">{option.label}</div>
                          <div className="text-xs text-muted-foreground">{option.description}</div>
                        </div>
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>
            </div>

            {/* Estimated Output */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Estimated Output</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">File Size:</span>
                  <span>~{estimateFileSize()} MB</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Resolution:</span>
                  <span>{settings.resolution}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Format:</span>
                  <span>{settings.format.toUpperCase()}</span>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="advanced" className="space-y-4">
            <ScrollArea className="h-[400px]">
              <div className="space-y-4 pr-4">
                {/* Video Settings */}
                <div className="space-y-4">
                  <h3 className="font-medium">Video Settings</h3>
                  
                  <div className="space-y-2">
                    <Label>Codec</Label>
                    <Select
                      value={settings.codec}
                      onValueChange={(value) => setSettings({ ...settings, codec: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CODEC_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            <div>
                              <div>{option.label}</div>
                              <div className="text-xs text-muted-foreground">
                                {option.description}
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>
                      Compression Level (CRF): {settings.compressionLevel}
                    </Label>
                    <Slider
                      value={[settings.compressionLevel]}
                      onValueChange={([value]) => 
                        setSettings({ ...settings, compressionLevel: value })
                      }
                      min={0}
                      max={51}
                      step={1}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Best Quality</span>
                      <span>Smaller File</span>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Audio Settings */}
                <div className="space-y-4">
                  <h3 className="font-medium">Audio Settings</h3>
                  
                  <div className="space-y-2">
                    <Label>Audio Codec</Label>
                    <Select
                      value={settings.audioCodec}
                      onValueChange={(value) => setSettings({ ...settings, audioCodec: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="aac">AAC</SelectItem>
                        <SelectItem value="mp3">MP3</SelectItem>
                        <SelectItem value="opus">Opus</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Audio Bitrate: {settings.audioBitrate} kbps</Label>
                    <Slider
                      value={[settings.audioBitrate]}
                      onValueChange={([value]) => 
                        setSettings({ ...settings, audioBitrate: value })
                      }
                      min={64}
                      max={320}
                      step={32}
                      className="w-full"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Sample Rate</Label>
                    <Select
                      value={settings.audioSampleRate.toString()}
                      onValueChange={(value) => 
                        setSettings({ ...settings, audioSampleRate: Number(value) })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="44100">44.1 kHz</SelectItem>
                        <SelectItem value="48000">48 kHz</SelectItem>
                        <SelectItem value="96000">96 kHz</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Separator />

                {/* Render Range */}
                <div className="space-y-4">
                  <h3 className="font-medium">Render Range</h3>
                  
                  <RadioGroup
                    value={settings.jobType}
                    onValueChange={(value: any) => setSettings({ ...settings, jobType: value })}
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="full" id="range-full" />
                      <Label htmlFor="range-full">Full Project</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="preview" id="range-preview" />
                      <Label htmlFor="range-preview">Preview (Lower Quality)</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="section" id="range-section" />
                      <Label htmlFor="range-section">Custom Range</Label>
                    </div>
                  </RadioGroup>

                  {settings.jobType === "section" && (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Start Frame</Label>
                        <input
                          type="number"
                          className="w-full px-3 py-2 border rounded-md"
                          value={settings.startFrame || 0}
                          onChange={(e) => 
                            setSettings({ ...settings, startFrame: Number(e.target.value) })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>End Frame</Label>
                        <input
                          type="number"
                          className="w-full px-3 py-2 border rounded-md"
                          value={settings.endFrame || 0}
                          onChange={(e) => 
                            setSettings({ ...settings, endFrame: Number(e.target.value) })
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Save Preset */}
                <div className="pt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowSavePresetDialog(true)}
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Save as Preset
                  </Button>
                </div>
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="history" className="space-y-4">
            <ScrollArea className="h-[400px]">
              {renderJobs && renderJobs.length > 0 ? (
                <div className="space-y-2">
                  {renderJobs.map((job) => (
                    <Card key={job.id}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              {getStatusBadge(job.status)}
                              <span className="text-sm font-medium">
                                {job.resolution} @ {job.fps}fps
                              </span>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {new Date(job.createdAt).toLocaleString()}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {job.status === "rendering" && job.progress !== undefined && (
                              <div className="flex items-center gap-2">
                                <Progress value={job.progress} className="w-24" />
                                <span className="text-xs">{job.progress}%</span>
                              </div>
                            )}
                            
                            {job.status === "completed" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  window.open(`/api/render-jobs/${job.id}/download`, "_blank");
                                }}
                              >
                                <Download className="w-4 h-4 mr-1" />
                                Download
                              </Button>
                            )}
                            
                            {(job.status === "pending" || job.status === "queued" || job.status === "rendering") && (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => cancelRenderJob.mutate(job.id)}
                              >
                                <Square className="w-4 h-4 mr-1" />
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>

                        {job.status === "failed" && job.errorMessage && (
                          <Alert className="mt-2">
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription>{job.errorMessage}</AlertDescription>
                          </Alert>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No render history yet
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <div className="flex justify-between mt-4">
          <div className="flex items-center gap-2">
            {activeJob && (
              <Badge variant="secondary">
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                Render in progress
              </Badge>
            )}
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createRenderJob.mutate(settings)}
              disabled={!!activeJob || createRenderJob.isPending}
            >
              {createRenderJob.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Start Render
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>

      {/* Save Preset Dialog */}
      <Dialog open={showSavePresetDialog} onOpenChange={setShowSavePresetDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Render Preset</DialogTitle>
            <DialogDescription>
              Save your current settings as a reusable preset
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Preset Name</Label>
              <input
                type="text"
                className="w-full px-3 py-2 border rounded-md"
                placeholder="e.g., YouTube 1080p"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowSavePresetDialog(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  savePreset.mutate({
                    name: presetName,
                    description: `${settings.resolution} @ ${settings.fps}fps`,
                    category: "custom",
                    resolution: settings.resolution,
                    fps: settings.fps,
                    format: settings.format,
                    codec: settings.codec,
                    quality: settings.quality,
                    compressionLevel: settings.compressionLevel,
                    audioCodec: settings.audioCodec,
                    audioBitrate: settings.audioBitrate,
                    audioSampleRate: settings.audioSampleRate,
                  });
                }}
                disabled={!presetName || savePreset.isPending}
              >
                {savePreset.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Preset
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}