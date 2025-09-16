import { useState } from "react";
import { Search, Grid, List, Plus, Eye, Edit2, Trash2, Filter, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Template } from "@/lib/types";
import Header from "@/components/header";
import Sidebar from "@/components/sidebar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

const categories = [
  { value: "all", label: "All Categories" },
  { value: "business", label: "Business" },
  { value: "education", label: "Education" },
  { value: "creative", label: "Creative" },
  { value: "marketing", label: "Marketing" },
  { value: "presentation", label: "Presentation" },
  { value: "medical", label: "Medical" },
  { value: "technology", label: "Technology" },
];

export default function Templates() {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Form state for creating/editing templates
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    category: "business",
    thumbnail: "",
    isPublic: true,
    config: {
      colors: {
        primary: "#3b82f6",
        secondary: "#64748b",
        accent: "#f59e0b"
      },
      typography: {
        headingFont: "Inter",
        bodyFont: "Inter",
        headingSize: "2rem",
        bodySize: "1rem"
      },
      layout: {
        transition: "fade",
        timing: 5,
        style: "modern"
      }
    }
  });

  const { data: templates, isLoading } = useQuery<Template[]>({
    queryKey: ["/api/templates", { category: selectedCategory, search }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedCategory !== "all") params.append("category", selectedCategory);
      if (search) params.append("search", search);
      
      const response = await fetch(`/api/templates?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to fetch templates");
      return response.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return apiRequest("POST", "/api/templates", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      setIsCreateOpen(false);
      resetForm();
      toast({
        title: "Success",
        description: "Template created successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create template",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      return apiRequest("PUT", `/api/templates/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      setEditingTemplate(null);
      resetForm();
      toast({
        title: "Success",
        description: "Template updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update template",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/templates/${id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      toast({
        title: "Success",
        description: "Template deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete template",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      category: "business",
      thumbnail: "",
      isPublic: true,
      config: {
        colors: {
          primary: "#3b82f6",
          secondary: "#64748b",
          accent: "#f59e0b"
        },
        typography: {
          headingFont: "Inter",
          bodyFont: "Inter",
          headingSize: "2rem",
          bodySize: "1rem"
        },
        layout: {
          transition: "fade",
          timing: 5,
          style: "modern"
        }
      }
    });
  };

  const handleEdit = (template: Template) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      description: template.description || "",
      category: template.category,
      thumbnail: template.thumbnail || "",
      isPublic: template.isPublic ?? true,
      config: template.config ? template.config as typeof formData.config : formData.config
    });
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Template name is required",
        variant: "destructive",
      });
      return;
    }

    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const filteredTemplates = templates || [];

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <div className="flex">
        <Sidebar />
        
        <main className="flex-1 p-6">
          {/* Header Section */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-heading font-bold text-foreground">Templates</h1>
              <p className="text-muted-foreground">Browse and manage pre-designed templates for your presentations</p>
            </div>
            
            <Dialog open={isCreateOpen || !!editingTemplate} onOpenChange={(open) => {
              if (!open) {
                setIsCreateOpen(false);
                setEditingTemplate(null);
                resetForm();
              }
            }}>
              <DialogTrigger asChild>
                <Button className="btn-primary text-primary-foreground" onClick={() => setIsCreateOpen(true)} data-testid="button-create-template">
                  <Plus className="mr-2 h-4 w-4" />
                  Create Template
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingTemplate ? "Edit Template" : "Create New Template"}</DialogTitle>
                  <DialogDescription>
                    {editingTemplate ? "Update your template details and configuration" : "Create a new template for presentations"}
                  </DialogDescription>
                </DialogHeader>
                
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="name">Template Name</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Enter template name"
                      data-testid="input-template-name"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Describe your template"
                      data-testid="input-template-description"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="category">Category</Label>
                    <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                      <SelectTrigger data-testid="select-template-category">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.slice(1).map((cat) => (
                          <SelectItem key={cat.value} value={cat.value}>
                            {cat.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label htmlFor="thumbnail">Thumbnail URL</Label>
                    <Input
                      id="thumbnail"
                      type="url"
                      value={formData.thumbnail}
                      onChange={(e) => setFormData({ ...formData, thumbnail: e.target.value })}
                      placeholder="https://example.com/thumbnail.jpg"
                      data-testid="input-template-thumbnail"
                    />
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Switch
                      id="public"
                      checked={formData.isPublic}
                      onCheckedChange={(checked) => setFormData({ ...formData, isPublic: checked })}
                      data-testid="switch-template-public"
                    />
                    <Label htmlFor="public">Make template public</Label>
                  </div>
                  
                  {/* Template Configuration */}
                  <div className="space-y-3">
                    <h4 className="font-semibold">Template Configuration</h4>
                    
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <Label htmlFor="primary-color">Primary Color</Label>
                        <Input
                          id="primary-color"
                          type="color"
                          value={formData.config.colors.primary}
                          onChange={(e) => setFormData({
                            ...formData,
                            config: {
                              ...formData.config,
                              colors: { ...formData.config.colors, primary: e.target.value }
                            }
                          })}
                          data-testid="input-primary-color"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="secondary-color">Secondary Color</Label>
                        <Input
                          id="secondary-color"
                          type="color"
                          value={formData.config.colors.secondary}
                          onChange={(e) => setFormData({
                            ...formData,
                            config: {
                              ...formData.config,
                              colors: { ...formData.config.colors, secondary: e.target.value }
                            }
                          })}
                          data-testid="input-secondary-color"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="accent-color">Accent Color</Label>
                        <Input
                          id="accent-color"
                          type="color"
                          value={formData.config.colors.accent}
                          onChange={(e) => setFormData({
                            ...formData,
                            config: {
                              ...formData.config,
                              colors: { ...formData.config.colors, accent: e.target.value }
                            }
                          })}
                          data-testid="input-accent-color"
                        />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="transition">Slide Transition</Label>
                        <Select 
                          value={formData.config.layout.transition} 
                          onValueChange={(value) => setFormData({
                            ...formData,
                            config: {
                              ...formData.config,
                              layout: { ...formData.config.layout, transition: value }
                            }
                          })}
                        >
                          <SelectTrigger data-testid="select-transition">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="fade">Fade</SelectItem>
                            <SelectItem value="slide">Slide</SelectItem>
                            <SelectItem value="zoom">Zoom</SelectItem>
                            <SelectItem value="flip">Flip</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div>
                        <Label htmlFor="timing">Slide Timing (seconds)</Label>
                        <Input
                          id="timing"
                          type="number"
                          min="1"
                          max="30"
                          value={formData.config.layout.timing}
                          onChange={(e) => setFormData({
                            ...formData,
                            config: {
                              ...formData.config,
                              layout: { ...formData.config.layout, timing: parseInt(e.target.value) }
                            }
                          })}
                          data-testid="input-timing"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                
                <DialogFooter>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setIsCreateOpen(false);
                      setEditingTemplate(null);
                      resetForm();
                    }}
                    data-testid="button-cancel"
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleSubmit}
                    disabled={createMutation.isPending || updateMutation.isPending}
                    data-testid="button-save-template"
                  >
                    {createMutation.isPending || updateMutation.isPending ? "Saving..." : (editingTemplate ? "Update" : "Create")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {/* Filters and Search */}
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search templates..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
                data-testid="input-search-templates"
              />
            </div>
            
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-48" data-testid="select-category-filter">
                <Filter className="mr-2 h-4 w-4" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.value} value={category.value}>
                    {category.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <div className="flex border rounded-lg">
              <Button
                variant={view === "grid" ? "default" : "ghost"}
                size="sm"
                onClick={() => setView("grid")}
                data-testid="button-grid-view"
              >
                <Grid className="h-4 w-4" />
              </Button>
              <Button
                variant={view === "list" ? "default" : "ghost"}
                size="sm"
                onClick={() => setView("list")}
                data-testid="button-list-view"
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Templates Grid/List */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <Card key={i} className="animate-pulse">
                  <CardHeader>
                    <div className="h-32 bg-muted rounded"></div>
                  </CardHeader>
                  <CardContent>
                    <div className="h-4 bg-muted rounded mb-2"></div>
                    <div className="h-3 bg-muted rounded w-3/4"></div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div className="text-center py-12">
              <Palette className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">No templates found</h3>
              <p className="text-muted-foreground mb-4">
                {search || selectedCategory !== "all" 
                  ? "Try adjusting your search or filters" 
                  : "Create your first template to get started"}
              </p>
              <Button onClick={() => setIsCreateOpen(true)} data-testid="button-create-first-template">
                <Plus className="mr-2 h-4 w-4" />
                Create Template
              </Button>
            </div>
          ) : (
            <div className={view === "grid" 
              ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" 
              : "space-y-4"
            }>
              {filteredTemplates.map((template) => (
                <Card key={template.id} className="group hover:shadow-lg transition-shadow">
                  <CardHeader className="pb-3">
                    {template.thumbnail ? (
                      <div 
                        className="h-32 bg-cover bg-center rounded-lg"
                        style={{ backgroundImage: `url(${template.thumbnail})` }}
                      />
                    ) : (
                      <div className="h-32 bg-gradient-to-br from-primary/20 to-accent/20 rounded-lg flex items-center justify-center">
                        <Palette className="h-8 w-8 text-muted-foreground" />
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="pb-3">
                    <div className="flex items-start justify-between mb-2">
                      <CardTitle className="text-sm font-semibold line-clamp-1" data-testid={`text-template-name-${template.id}`}>
                        {template.name}
                      </CardTitle>
                      <Badge variant="secondary" className="text-xs">
                        {template.category}
                      </Badge>
                    </div>
                    {template.description && (
                      <CardDescription className="text-xs line-clamp-2" data-testid={`text-template-description-${template.id}`}>
                        {template.description}
                      </CardDescription>
                    )}
                  </CardContent>
                  <CardFooter className="pt-0 flex gap-2">
                    <Button size="sm" className="flex-1" data-testid={`button-use-template-${template.id}`}>
                      <Eye className="mr-1 h-3 w-3" />
                      Use Template
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => handleEdit(template)}
                      data-testid={`button-edit-template-${template.id}`}
                    >
                      <Edit2 className="h-3 w-3" />
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => deleteMutation.mutate(template.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-template-${template.id}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}