import { Plus, Check, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import Header from "@/components/header";
import Sidebar from "@/components/sidebar";
import UploadZone from "@/components/upload-zone";
import ProjectCard from "@/components/project-card";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Project } from "@/lib/types";

export default function Dashboard() {
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    refetchInterval: (data) => {
      return Array.isArray(data) && data.some(p => ['pending', 'processing'].includes(p.status)) ? 2000 : false;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ file, name }: { file: File; name: string }) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', name);
      
      return apiRequest("POST", "/api/projects", formData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setIsUploading(false);
      toast({
        title: "Success",
        description: "File uploaded successfully. Processing started.",
      });
    },
    onError: (error: any) => {
      setIsUploading(false);
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload file",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/projects/${id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Success",
        description: "Project deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete project",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (file: File) => {
    setIsUploading(true);
    const name = file.name.replace(/\.[^/.]+$/, ""); // Remove file extension
    uploadMutation.mutate({ file, name });
  };

  const handleRetry = (id: string) => {
    // TODO: Implement retry logic
    toast({
      title: "Info",
      description: "Retry functionality will be implemented soon",
    });
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id);
  };

  const recentProjects = projects?.slice(0, 6) || [];
  const processingProject = projects?.find(p => p.status === 'processing');
  const recentActivity = projects?.slice(0, 3) || [];

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <div className="flex">
        <Sidebar />
        
        <main className="flex-1 p-6">
          {/* Upload Section */}
          <section className="mb-8">
            <UploadZone 
              onFileSelect={handleFileSelect}
              isUploading={isUploading}
              data-testid="main-upload-zone"
            />
          </section>

          {/* Projects Section */}
          <section>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-heading font-bold text-foreground">Recent Projects</h2>
                <p className="text-muted-foreground">Manage your PPT to video conversions</p>
              </div>
              <Button className="btn-primary text-primary-foreground" data-testid="button-new-project">
                <Plus className="mr-2 h-4 w-4" />
                New Project
              </Button>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="bg-card border border-border rounded-xl p-6 animate-pulse">
                    <div className="h-16 bg-muted rounded mb-4"></div>
                    <div className="h-4 bg-muted rounded mb-2"></div>
                    <div className="h-4 bg-muted rounded w-3/4"></div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recentProjects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    onRetry={handleRetry}
                    onDelete={handleDelete}
                  />
                ))}
                
                {/* New Project Card */}
                <div className="project-card bg-card border-2 border-dashed border-muted rounded-xl p-6 hover:border-primary transition-colors">
                  <div className="text-center">
                    <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <Plus className="text-muted-foreground text-2xl" size={32} />
                    </div>
                    <h3 className="font-heading font-semibold text-foreground mb-2">Create New Project</h3>
                    <p className="text-sm text-muted-foreground mb-4">Upload a PowerPoint file to get started</p>
                    <Button 
                      className="btn-primary text-primary-foreground"
                      onClick={() => document.querySelector('[data-testid="main-upload-zone"]')?.scrollIntoView({ behavior: 'smooth' })}
                      data-testid="button-upload-ppt"
                    >
                      Upload PPT
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Recent Activity */}
          <section className="mt-12">
            <h2 className="text-xl font-heading font-bold text-foreground mb-4">Recent Activity</h2>
            <div className="bg-card border border-border rounded-xl p-6">
              {recentActivity.length > 0 ? (
                <div className="space-y-4">
                  {recentActivity.map((project) => (
                    <div key={project.id} className="flex items-center space-x-4" data-testid={`activity-${project.id}`}>
                      <div className={`w-2 h-2 rounded-full ${
                        project.status === 'completed' ? 'bg-success' :
                        project.status === 'processing' ? 'bg-primary' :
                        project.status === 'failed' ? 'bg-destructive' :
                        'bg-muted-foreground'
                      }`} />
                      <div className="flex-1">
                        <p className="text-sm text-foreground">
                          <span className="font-medium">{project.name}</span>{' '}
                          {project.status === 'completed' ? 'conversion completed successfully' :
                           project.status === 'processing' ? 'conversion started' :
                           project.status === 'failed' ? 'conversion failed' :
                           'was uploaded'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(project.updatedAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No recent activity</p>
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
