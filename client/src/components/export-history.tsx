import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import ExportProgress from "./export-progress";
import { 
  Download, 
  Trash2, 
  RefreshCw,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  FileVideo,
  Calendar,
  HardDrive,
  MoreHorizontal,
  Eye,
  Copy
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ExportConfig {
  id: string;
  projectId: string;
  format: string;
  quality: string;
  frameRate: number;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  outputUrl?: string;
  fileSize?: number;
  createdAt: string;
  updatedAt: string;
  projectName?: string;
}

interface ExportHistoryProps {
  projectId?: string; // If provided, show only exports for this project
  userId?: string;    // If provided, show exports for specific user
  showProjectNames?: boolean;
  compact?: boolean;
  maxItems?: number;
}

export default function ExportHistory({ 
  projectId, 
  userId,
  showProjectNames = true, 
  compact = false,
  maxItems 
}: ExportHistoryProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [formatFilter, setFormatFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("date_desc");
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Determine API endpoint based on props
  const getApiEndpoint = () => {
    if (projectId) {
      return `/api/projects/${projectId}/exports`;
    } else if (userId) {
      return `/api/exports/my`;
    } else {
      return `/api/exports/my`; // Default to current user's exports
    }
  };

  // Fetch exports
  const { data: exports = [], isLoading, error } = useQuery<ExportConfig[]>({
    queryKey: [getApiEndpoint(), { projectId, userId }],
    refetchInterval: (data) => {
      // Poll if there are active exports
      return Array.isArray(data) && data.some(exp => ['pending', 'processing'].includes(exp.status)) ? 5000 : false;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (exportId: string) => {
      return apiRequest("DELETE", `/api/exports/${exportId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [getApiEndpoint()] });
      toast({
        title: "Export Deleted",
        description: "The export has been deleted successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete export",
        variant: "destructive",
      });
    },
  });

  // Filter and sort exports
  const filteredExports = exports
    .filter(exp => {
      // Search filter
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        const matchesProject = exp.projectName?.toLowerCase().includes(searchLower);
        const matchesFormat = exp.format.toLowerCase().includes(searchLower);
        const matchesQuality = exp.quality.toLowerCase().includes(searchLower);
        if (!matchesProject && !matchesFormat && !matchesQuality) return false;
      }
      
      // Status filter
      if (statusFilter !== "all" && exp.status !== statusFilter) return false;
      
      // Format filter
      if (formatFilter !== "all" && exp.format !== formatFilter) return false;
      
      return true;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "date_desc":
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case "date_asc":
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case "project_name":
          return (a.projectName || '').localeCompare(b.projectName || '');
        case "status":
          return a.status.localeCompare(b.status);
        case "format":
          return a.format.localeCompare(b.format);
        case "file_size":
          return (b.fileSize || 0) - (a.fileSize || 0);
        default:
          return 0;
      }
    })
    .slice(0, maxItems);

  const handleDownload = (exportConfig: ExportConfig) => {
    if (exportConfig.outputUrl) {
      window.open(`/api/exports/${exportConfig.id}/download`, '_blank');
    }
  };

  const handleDelete = (exportId: string) => {
    if (window.confirm('Are you sure you want to delete this export? This action cannot be undone.')) {
      deleteMutation.mutate(exportId);
    }
  };

  const handleRetry = (exportConfig: ExportConfig) => {
    // Navigate to export modal or trigger re-export
    toast({
      title: "Re-export",
      description: "Re-export functionality will be implemented with the export modal integration.",
    });
  };

  const formatFileSize = (bytes: number) => {
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'failed': return <XCircle className="w-4 h-4 text-red-600" />;
      case 'cancelled': return <XCircle className="w-4 h-4 text-gray-600" />;
      case 'processing': return <Clock className="w-4 h-4 text-blue-600 animate-pulse" />;
      case 'pending': return <Clock className="w-4 h-4 text-yellow-600" />;
      default: return <AlertCircle className="w-4 h-4 text-gray-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'failed': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'cancelled': return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
      case 'processing': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'pending': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  // Get unique formats for filter
  const availableFormats = [...new Set(exports.map(exp => exp.format))];

  // Show active exports with progress
  const activeExports = filteredExports.filter(exp => ['pending', 'processing'].includes(exp.status));
  const completedExports = filteredExports.filter(exp => !['pending', 'processing'].includes(exp.status));

  if (compact && exports.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground" data-testid="export-history-empty">
        <FileVideo className="w-12 h-12 mx-auto mb-3 text-muted-foreground/50" />
        <p>No exports yet</p>
        <p className="text-sm">Export your first video to see it here</p>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="space-y-3" data-testid="export-history-compact">
        {/* Active Exports */}
        {activeExports.map((exportConfig) => (
          <ExportProgress
            key={exportConfig.id}
            exportId={exportConfig.id}
            projectName={showProjectNames ? exportConfig.projectName : undefined}
            compact={true}
            onRetry={() => handleRetry(exportConfig)}
          />
        ))}
        
        {/* Recent Completed Exports */}
        {completedExports.slice(0, 3).map((exportConfig) => (
          <div
            key={exportConfig.id}
            className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50"
            data-testid={`export-item-${exportConfig.id}`}
          >
            <div className="flex items-center space-x-3">
              {getStatusIcon(exportConfig.status)}
              <div>
                <p className="text-sm font-medium">
                  {showProjectNames && exportConfig.projectName ? exportConfig.projectName : `Export ${exportConfig.id.slice(0, 8)}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {exportConfig.format.toUpperCase()} • {exportConfig.quality} • 
                  {formatDistanceToNow(new Date(exportConfig.createdAt), { addSuffix: true })}
                </p>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              {exportConfig.status === 'completed' && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDownload(exportConfig)}
                  data-testid={`button-download-${exportConfig.id}`}
                >
                  <Download className="w-3 h-3" />
                </Button>
              )}
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="ghost" data-testid={`button-menu-${exportConfig.id}`}>
                    <MoreHorizontal className="w-3 h-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {exportConfig.status === 'completed' && (
                    <DropdownMenuItem onClick={() => handleDownload(exportConfig)}>
                      <Download className="w-4 h-4 mr-2" />
                      Download
                    </DropdownMenuItem>
                  )}
                  {(exportConfig.status === 'failed' || exportConfig.status === 'cancelled') && (
                    <DropdownMenuItem onClick={() => handleRetry(exportConfig)}>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Retry
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    onClick={() => handleDelete(exportConfig.id)}
                    className="text-red-600"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        ))}
        
        {completedExports.length > 3 && (
          <Button variant="outline" size="sm" className="w-full">
            View All ({exports.length})
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card className="w-full" data-testid="export-history-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Export History</CardTitle>
            <CardDescription>
              Manage and download your exported videos
            </CardDescription>
          </div>
          
          <Badge variant="secondary">
            {exports.length} total
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Filters and Search */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search exports..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
                data-testid="input-search"
              />
            </div>
          </div>
          
          <div className="flex gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-32" data-testid="select-status-filter">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={formatFilter} onValueChange={setFormatFilter}>
              <SelectTrigger className="w-32" data-testid="select-format-filter">
                <SelectValue placeholder="Format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Formats</SelectItem>
                {availableFormats.map(format => (
                  <SelectItem key={format} value={format}>
                    {format.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-32" data-testid="select-sort">
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date_desc">Newest First</SelectItem>
                <SelectItem value="date_asc">Oldest First</SelectItem>
                <SelectItem value="project_name">Project Name</SelectItem>
                <SelectItem value="status">Status</SelectItem>
                <SelectItem value="format">Format</SelectItem>
                <SelectItem value="file_size">File Size</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        
        {/* Active Exports Section */}
        {activeExports.length > 0 && (
          <>
            <div className="space-y-3">
              <h3 className="text-lg font-semibold flex items-center space-x-2">
                <Clock className="w-5 h-5 text-blue-600" />
                <span>Active Exports</span>
                <Badge variant="secondary">{activeExports.length}</Badge>
              </h3>
              
              {activeExports.map((exportConfig) => (
                <ExportProgress
                  key={exportConfig.id}
                  exportId={exportConfig.id}
                  projectName={showProjectNames ? exportConfig.projectName : undefined}
                  onRetry={() => handleRetry(exportConfig)}
                />
              ))}
            </div>
            
            <Separator />
          </>
        )}
        
        {/* Export History Table */}
        {filteredExports.length > 0 ? (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  {showProjectNames && <TableHead>Project</TableHead>}
                  <TableHead>Format & Quality</TableHead>
                  <TableHead>File Size</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {completedExports.map((exportConfig) => (
                  <TableRow key={exportConfig.id} data-testid={`export-row-${exportConfig.id}`}>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(exportConfig.status)}
                        <Badge className={getStatusColor(exportConfig.status)}>
                          {exportConfig.status}
                        </Badge>
                      </div>
                    </TableCell>
                    
                    {showProjectNames && (
                      <TableCell>
                        <div>
                          <p className="font-medium">{exportConfig.projectName || 'Unknown Project'}</p>
                          <p className="text-xs text-muted-foreground">
                            ID: {exportConfig.projectId.slice(0, 8)}
                          </p>
                        </div>
                      </TableCell>
                    )}
                    
                    <TableCell>
                      <div>
                        <p className="font-medium">
                          {exportConfig.format.toUpperCase()} • {exportConfig.quality}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {exportConfig.frameRate} fps
                        </p>
                      </div>
                    </TableCell>
                    
                    <TableCell>
                      {exportConfig.fileSize ? (
                        <div className="flex items-center space-x-1">
                          <HardDrive className="w-3 h-3 text-muted-foreground" />
                          <span>{formatFileSize(exportConfig.fileSize)}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    
                    <TableCell>
                      <div>
                        <p className="text-sm">
                          {format(new Date(exportConfig.createdAt), 'MMM dd, yyyy')}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(exportConfig.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                    </TableCell>
                    
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end space-x-1">
                        {exportConfig.status === 'completed' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDownload(exportConfig)}
                            data-testid={`button-download-table-${exportConfig.id}`}
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                        )}
                        
                        {(exportConfig.status === 'failed' || exportConfig.status === 'cancelled') && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleRetry(exportConfig)}
                            data-testid={`button-retry-table-${exportConfig.id}`}
                          >
                            <RefreshCw className="w-4 h-4" />
                          </Button>
                        )}
                        
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(exportConfig.id)}
                          disabled={deleteMutation.isPending}
                          data-testid={`button-delete-table-${exportConfig.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <FileVideo className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
            <h3 className="text-lg font-semibold mb-2">No exports found</h3>
            <p>
              {exports.length === 0 
                ? "No exports have been created yet" 
                : "No exports match your current filters"
              }
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}