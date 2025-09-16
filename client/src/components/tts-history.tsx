import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { 
  Play, 
  Pause, 
  Download, 
  Trash2, 
  Search, 
  Filter, 
  RefreshCw, 
  Clock, 
  User, 
  Volume2,
  MoreVertical,
  Copy
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistance } from 'date-fns';
import type { TtsJob, TtsVoice } from '@shared/schema';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface TTSHistoryProps {
  projectId?: string;
  sceneId?: string;
  onReuse?: (job: TtsJob) => void;
  onAddToTimeline?: (audioUrl: string, duration: number, title: string) => void;
  className?: string;
}

interface TTSJobItemProps {
  job: TtsJob;
  voice?: TtsVoice;
  onReuse?: (job: TtsJob) => void;
  onAddToTimeline?: (audioUrl: string, duration: number, title: string) => void;
  onDelete: (jobId: string) => void;
}

function TTSJobItem({ job, voice, onReuse, onAddToTimeline, onDelete }: TTSJobItemProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null);

  const handlePlay = () => {
    if (!job.outputUrl) return;

    if (currentAudio) {
      currentAudio.pause();
      setCurrentAudio(null);
      setIsPlaying(false);
      return;
    }

    const audio = new Audio(job.outputUrl);
    audio.onplay = () => setIsPlaying(true);
    audio.onpause = () => setIsPlaying(false);
    audio.onended = () => {
      setIsPlaying(false);
      setCurrentAudio(null);
    };
    audio.onerror = () => {
      setIsPlaying(false);
      setCurrentAudio(null);
    };

    setCurrentAudio(audio);
    audio.play().catch(() => {
      setIsPlaying(false);
      setCurrentAudio(null);
    });
  };

  const handleDownload = () => {
    if (!job.outputUrl) return;
    
    const link = document.createElement('a');
    link.href = job.outputUrl;
    link.download = `tts-${job.id}.mp3`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(job.text);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'processing': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
      case 'pending': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
      case 'failed': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      case 'cancelled': return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    }
  };

  return (
    <Card className="w-full">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            {/* Status and timestamp */}
            <div className="flex items-center gap-2 mb-2">
              <Badge 
                className={cn("text-xs", getStatusColor(job.status))}
                data-testid={`status-${job.id}`}
              >
                {job.status}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {formatDistance(new Date(job.createdAt), new Date(), { addSuffix: true })}
              </span>
              {job.duration && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {Math.round(job.duration)}s
                </span>
              )}
            </div>

            {/* Text content */}
            <p className="text-sm text-foreground mb-2 line-clamp-3" data-testid={`text-${job.id}`}>
              {job.text}
            </p>

            {/* Voice and configuration info */}
            <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
              {voice && (
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3" />
                  {voice.name}
                </span>
              )}
              {(job.speed || job.volume) && (
                <>
                  {job.speed && job.speed !== 1.0 && (
                    <span>{job.speed}x speed</span>
                  )}
                  {job.volume && job.volume !== 1.0 && (
                    <span className="flex items-center gap-1">
                      <Volume2 className="w-3 h-3" />
                      {Math.round(job.volume * 100)}%
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Progress bar for processing jobs */}
            {job.status === 'processing' && (
              <div className="mb-3">
                <Progress 
                  value={job.progress || 0} 
                  className="h-2"
                  data-testid={`progress-${job.id}`}
                />
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                  <span>Processing...</span>
                  <span>{job.progress || 0}%</span>
                </div>
              </div>
            )}

            {/* Error message for failed jobs */}
            {job.status === 'failed' && job.errorMessage && (
              <div className="text-xs text-red-600 dark:text-red-400 mb-2">
                Error: {job.errorMessage}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1">
            {/* Play/Pause button */}
            {job.outputUrl && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handlePlay}
                data-testid={`button-play-${job.id}`}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </Button>
            )}

            {/* More actions dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" data-testid={`button-more-${job.id}`}>
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {job.status === 'completed' && (
                  <>
                    <DropdownMenuItem onClick={() => onReuse?.(job)}>
                      <Copy className="w-4 h-4 mr-2" />
                      Reuse Settings
                    </DropdownMenuItem>
                    {job.outputUrl && (
                      <>
                        <DropdownMenuItem onClick={handleDownload}>
                          <Download className="w-4 h-4 mr-2" />
                          Download Audio
                        </DropdownMenuItem>
                        {onAddToTimeline && (
                          <DropdownMenuItem 
                            onClick={() => onAddToTimeline(
                              job.outputUrl!, 
                              job.duration || 0, 
                              `TTS: ${job.text.substring(0, 30)}...`
                            )}
                          >
                            <Volume2 className="w-4 h-4 mr-2" />
                            Add to Timeline
                          </DropdownMenuItem>
                        )}
                      </>
                    )}
                  </>
                )}
                <DropdownMenuItem onClick={handleCopyText}>
                  <Copy className="w-4 h-4 mr-2" />
                  Copy Text
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => onDelete(job.id)} 
                  className="text-destructive"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function TTSHistory({ 
  projectId, 
  sceneId, 
  onReuse, 
  onAddToTimeline, 
  className 
}: TTSHistoryProps) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch TTS jobs history
  const { data: jobs = [], isLoading, refetch } = useQuery<TtsJob[]>({
    queryKey: ['/api/tts/jobs', { projectId, sceneId }],
    refetchInterval: 5000, // Refresh every 5 seconds to update progress
  });

  // Fetch voices for job details
  const { data: voices = [] } = useQuery<TtsVoice[]>({
    queryKey: ['/api/tts/voices'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Delete job mutation
  const deleteJobMutation = useMutation<{ success: boolean }, Error, string>({
    mutationFn: async (jobId: string) => {
      const response = await apiRequest('DELETE', `/api/tts/jobs/${jobId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tts/jobs'] });
      toast({
        title: "Job Deleted",
        description: "TTS job has been deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete TTS job",
        variant: "destructive",
      });
    },
  });

  // Filter jobs based on status and search term
  const filteredJobs = jobs.filter((job: TtsJob) => {
    const matchesStatus = statusFilter === 'all' || job.status === statusFilter;
    const matchesSearch = !searchTerm || 
      job.text.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Get voice for job
  const getVoiceForJob = (job: TtsJob): TtsVoice | undefined => {
    return voices.find((voice: TtsVoice) => voice.voiceId === job.voiceId);
  };

  // Get status counts for filter badges
  const statusCounts = jobs.reduce((acc: Record<string, number>, job: TtsJob) => {
    acc[job.status] = (acc[job.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <Card className={cn("w-full", className)}>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">TTS History</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading}
            data-testid="button-refresh-history"
          >
            <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
          </Button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 pt-3">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search TTS history..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
              data-testid="input-search-history"
            />
          </div>

          {/* Status Filter */}
          <div className="min-w-[140px]">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger data-testid="select-status-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  All Jobs ({jobs.length})
                </SelectItem>
                <SelectItem value="completed">
                  Completed ({statusCounts.completed || 0})
                </SelectItem>
                <SelectItem value="processing">
                  Processing ({statusCounts.processing || 0})
                </SelectItem>
                <SelectItem value="pending">
                  Pending ({statusCounts.pending || 0})
                </SelectItem>
                <SelectItem value="failed">
                  Failed ({statusCounts.failed || 0})
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {jobs.length === 0 ? (
              <div>
                <Volume2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No TTS jobs found</p>
                <p className="text-sm">Generate your first text-to-speech audio</p>
              </div>
            ) : (
              <div>
                <Filter className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No jobs match your filters</p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredJobs.map((job: TtsJob) => (
              <TTSJobItem
                key={job.id}
                job={job}
                voice={getVoiceForJob(job)}
                onReuse={onReuse}
                onAddToTimeline={onAddToTimeline}
                onDelete={(jobId) => deleteJobMutation.mutate(jobId)}
              />
            ))}
          </div>
        )}

        {/* Summary */}
        {filteredJobs.length > 0 && (
          <div className="mt-6 pt-4 border-t text-center text-sm text-muted-foreground">
            Showing {filteredJobs.length} of {jobs.length} jobs
          </div>
        )}
      </CardContent>
    </Card>
  );
}