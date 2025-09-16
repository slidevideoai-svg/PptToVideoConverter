import Header from "@/components/header";
import Sidebar from "@/components/sidebar";
import UploadZone from "@/components/upload-zone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, CheckCircle, AlertCircle } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

export default function Upload() {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadHistory, setUploadHistory] = useState<Array<{
    name: string;
    size: number;
    status: 'success' | 'error';
    timestamp: Date;
    message?: string;
  }>>([]);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: async ({ file, name }: { file: File; name: string }) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', name);
      
      return apiRequest("POST", "/api/projects", formData);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setIsUploading(false);
      
      setUploadHistory(prev => [{
        name: variables.name,
        size: variables.file.size,
        status: 'success',
        timestamp: new Date(),
      }, ...prev]);
      
      toast({
        title: "Success",
        description: "File uploaded successfully. Processing started.",
      });
    },
    onError: (error: any, variables) => {
      setIsUploading(false);
      
      setUploadHistory(prev => [{
        name: variables.name,
        size: variables.file.size,
        status: 'error',
        timestamp: new Date(),
        message: error.message || "Upload failed",
      }, ...prev]);
      
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload file",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (file: File) => {
    setIsUploading(true);
    const name = file.name.replace(/\.[^/.]+$/, ""); // Remove file extension
    uploadMutation.mutate({ file, name });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <div className="flex">
        <Sidebar />
        
        <main className="flex-1 p-6">
          <div className="max-w-4xl mx-auto space-y-8">
            {/* Header */}
            <div>
              <h1 className="text-3xl font-heading font-bold text-foreground mb-2">
                Upload PowerPoint
              </h1>
              <p className="text-lg text-muted-foreground">
                Transform your presentations into engaging videos
              </p>
            </div>

            {/* Upload Zone */}
            <UploadZone 
              onFileSelect={handleFileSelect}
              isUploading={isUploading}
              className="max-w-2xl mx-auto"
            />

            {/* Upload Requirements */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <FileText className="mr-2 h-5 w-5 text-primary" />
                  File Requirements
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h4 className="font-semibold text-foreground">Supported Formats</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• PowerPoint (.ppt, .pptx)</li>
                      <li>• Maximum file size: 50MB</li>
                      <li>• Up to 100 slides per presentation</li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-semibold text-foreground">Best Practices</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Use high-quality images (300+ DPI)</li>
                      <li>• Keep animations simple</li>
                      <li>• Avoid complex transitions</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Upload History */}
            {uploadHistory.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Upload History</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {uploadHistory.map((upload, index) => (
                      <div 
                        key={index}
                        className="flex items-center justify-between p-3 border border-border rounded-lg"
                        data-testid={`upload-history-${index}`}
                      >
                        <div className="flex items-center space-x-3">
                          <div className={`p-2 rounded-lg ${
                            upload.status === 'success' ? 'bg-success/10' : 'bg-destructive/10'
                          }`}>
                            {upload.status === 'success' ? (
                              <CheckCircle className="h-5 w-5 text-success" />
                            ) : (
                              <AlertCircle className="h-5 w-5 text-destructive" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-foreground">{upload.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {formatFileSize(upload.size)} • {upload.timestamp.toLocaleString()}
                            </p>
                            {upload.message && (
                              <p className={`text-sm ${
                                upload.status === 'success' ? 'text-success' : 'text-destructive'
                              }`}>
                                {upload.message}
                              </p>
                            )}
                          </div>
                        </div>
                        <Badge variant={upload.status === 'success' ? 'default' : 'destructive'}>
                          {upload.status === 'success' ? 'Uploaded' : 'Failed'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
