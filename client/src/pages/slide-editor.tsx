import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Play, 
  Pause, 
  Save, 
  Plus, 
  Trash2, 
  Copy, 
  Undo, 
  Redo, 
  ZoomIn, 
  ZoomOut,
  Users,
  Type,
  Square,
  Circle,
  Image,
  Sparkles,
  ArrowLeft,
  Settings
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import SlideCanvas, { type FabricObjectWithId } from "@/components/slide-canvas";
import type { Project, Slide, SlideElement } from "@/lib/types";

export default function SlideEditor() {
  const [match, params] = useRoute<{ projectId: string }>("/projects/:projectId/editor");
  const [selectedSlide, setSelectedSlide] = useState<string | null>(null);
  const [selectedElement, setSelectedElement] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoom, setZoom] = useState(100);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  if (!match || !params?.projectId) {
    return <div>Project not found</div>;
  }

  // Fetch project data
  const { data: project, isLoading: projectLoading } = useQuery<Project>({
    queryKey: ["/api/projects", params.projectId],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${params.projectId}`);
      if (!response.ok) throw new Error("Failed to fetch project");
      return response.json();
    },
  });

  // Fetch slides for the project
  const { data: slides, isLoading: slidesLoading } = useQuery<Slide[]>({
    queryKey: ["/api/projects", params.projectId, "slides"],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${params.projectId}/slides`);
      if (!response.ok) throw new Error("Failed to fetch slides");
      return response.json();
    },
  });

  // Fetch elements for selected slide
  const { data: elements } = useQuery<SlideElement[]>({
    queryKey: ["/api/slides", selectedSlide, "elements"],
    queryFn: async () => {
      if (!selectedSlide) return [];
      const response = await fetch(`/api/slides/${selectedSlide}/elements`);
      if (!response.ok) throw new Error("Failed to fetch slide elements");
      return response.json();
    },
    enabled: !!selectedSlide,
  });

  // Select first slide by default
  useEffect(() => {
    if (slides && slides.length > 0 && !selectedSlide) {
      setSelectedSlide(slides[0].id);
    }
  }, [slides, selectedSlide]);

  // Create new slide mutation
  const createSlideMutation = useMutation({
    mutationFn: async (slideData: any) => {
      return apiRequest("POST", `/api/projects/${params.projectId}/slides`, slideData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", params.projectId, "slides"] });
      toast({ title: "Success", description: "New slide created" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create slide", variant: "destructive" });
    },
  });

  // Delete slide mutation
  const deleteSlideMutation = useMutation({
    mutationFn: async (slideId: string) => {
      return apiRequest("DELETE", `/api/slides/${slideId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", params.projectId, "slides"] });
      setSelectedSlide(null);
      toast({ title: "Success", description: "Slide deleted" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete slide", variant: "destructive" });
    },
  });

  const handleCreateSlide = () => {
    const slideCount = slides?.length || 0;
    createSlideMutation.mutate({
      slideNumber: slideCount + 1,
      title: `Slide ${slideCount + 1}`,
      duration: 5,
      transition: "fade",
      background: { type: "color", value: "#ffffff" },
      content: {}
    });
  };

  const handleDeleteSlide = (slideId: string) => {
    if (slides && slides.length <= 1) {
      toast({ title: "Warning", description: "Cannot delete the last slide", variant: "destructive" });
      return;
    }
    deleteSlideMutation.mutate(slideId);
  };

  if (projectLoading || slidesLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-pulse">Loading editor...</div>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">Project not found</h2>
          <Link href="/projects">
            <Button>Back to Projects</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b bg-card">
        <div className="flex items-center gap-4">
          <Link href="/projects">
            <Button variant="ghost" size="sm" data-testid="button-back-to-projects">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-semibold" data-testid="text-project-name">{project.name}</h1>
            <p className="text-sm text-muted-foreground">
              {slides?.length || 0} slides • Editing Mode
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => setIsPlaying(!isPlaying)}
            data-testid="button-play-preview"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? "Pause" : "Preview"}
          </Button>
          <Button variant="outline" size="sm" data-testid="button-save-project">
            <Save className="h-4 w-4 mr-2" />
            Save
          </Button>
        </div>
      </div>

      {/* Main Editor */}
      <div className="flex-1 flex">
        {/* Left Panel - Slides Timeline */}
        <div className="w-64 border-r bg-card">
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Slides</h3>
              <Button 
                size="sm" 
                onClick={handleCreateSlide}
                data-testid="button-add-slide"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            
            <ScrollArea className="h-[calc(100vh-200px)]">
              <div className="space-y-2">
                {slides?.map((slide, index) => (
                  <Card 
                    key={slide.id}
                    className={`cursor-pointer transition-colors ${
                      selectedSlide === slide.id 
                        ? "ring-2 ring-primary bg-primary/5" 
                        : "hover:bg-muted/50"
                    }`}
                    onClick={() => setSelectedSlide(slide.id)}
                    data-testid={`slide-thumbnail-${slide.id}`}
                  >
                    <CardContent className="p-3">
                      <div className="aspect-video bg-muted rounded mb-2 flex items-center justify-center">
                        <span className="text-sm text-muted-foreground">
                          {index + 1}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">
                            {slide.title || `Slide ${index + 1}`}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {slide.duration}s
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSlide(slide.id);
                          }}
                          data-testid={`button-delete-slide-${slide.id}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>

        {/* Center Panel - Canvas */}
        <div className="flex-1 flex flex-col">
          {/* Toolbar */}
          <div className="flex items-center gap-2 p-4 border-b bg-card">
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" data-testid="button-undo">
                <Undo className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-redo">
                <Redo className="h-4 w-4" />
              </Button>
            </div>
            
            <Separator orientation="vertical" className="h-6" />
            
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" data-testid="button-add-text">
                <Type className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-add-shape">
                <Square className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-add-character">
                <Users className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-add-image">
                <Image className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-add-effect">
                <Sparkles className="h-4 w-4" />
              </Button>
            </div>
            
            <Separator orientation="vertical" className="h-6" />
            
            <div className="flex items-center gap-1">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setZoom(Math.max(25, zoom - 25))}
                data-testid="button-zoom-out"
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <span className="text-sm px-2">{zoom}%</span>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setZoom(Math.min(200, zoom + 25))}
                data-testid="button-zoom-in"
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Canvas Area */}
          <div className="flex-1 p-4">
            <SlideCanvas
              slideId={selectedSlide}
              elements={elements || []}
              zoom={zoom}
              onElementSelect={(element) => {
                setSelectedElement((element as FabricObjectWithId)?.id || null);
              }}
              onElementUpdate={(elementId, updates) => {
                // TODO: Implement element update API call
                console.log('Update element:', elementId, updates);
              }}
              onElementDelete={(elementId) => {
                // TODO: Implement element delete API call
                console.log('Delete element:', elementId);
              }}
              onElementAdd={(elementData) => {
                // TODO: Implement element add API call
                console.log('Add element:', elementData);
              }}
            />
          </div>
        </div>

        {/* Right Panel - Properties & Library */}
        <div className="w-80 border-l bg-card">
          <Tabs defaultValue="elements" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="elements" data-testid="tab-elements">Elements</TabsTrigger>
              <TabsTrigger value="properties" data-testid="tab-properties">Properties</TabsTrigger>
            </TabsList>
            
            <TabsContent value="elements" className="p-4">
              <div className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Characters</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {["Business Person", "Student", "Presenter", "Teacher"].map((char) => (
                      <div
                        key={char}
                        className="p-3 border rounded-lg hover:bg-muted cursor-pointer text-center"
                        data-testid={`character-${char.toLowerCase().replace(" ", "-")}`}
                      >
                        <Users className="h-8 w-8 mx-auto mb-1" />
                        <span className="text-xs">{char}</span>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div>
                  <h4 className="font-semibold mb-2">Shapes</h4>
                  <div className="grid grid-cols-3 gap-2">
                    {["Rectangle", "Circle", "Arrow"].map((shape) => (
                      <div
                        key={shape}
                        className="p-2 border rounded-lg hover:bg-muted cursor-pointer text-center"
                        data-testid={`shape-${shape.toLowerCase()}`}
                      >
                        {shape === "Rectangle" && <Square className="h-6 w-6 mx-auto" />}
                        {shape === "Circle" && <Circle className="h-6 w-6 mx-auto" />}
                        {shape === "Arrow" && <div className="h-6 w-6 mx-auto">→</div>}
                        <span className="text-xs mt-1 block">{shape}</span>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div>
                  <h4 className="font-semibold mb-2">Effects</h4>
                  <div className="space-y-2">
                    {["Fade In", "Slide In", "Bounce", "Zoom"].map((effect) => (
                      <div
                        key={effect}
                        className="p-2 border rounded-lg hover:bg-muted cursor-pointer"
                        data-testid={`effect-${effect.toLowerCase().replace(" ", "-")}`}
                      >
                        <div className="flex items-center">
                          <Sparkles className="h-4 w-4 mr-2" />
                          <span className="text-sm">{effect}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="properties" className="p-4">
              <div className="space-y-4">
                {selectedElement ? (
                  <div>
                    <h4 className="font-semibold mb-2">Element Properties</h4>
                    <div className="space-y-2">
                      <div>
                        <label className="text-sm font-medium">Position</label>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-xs text-muted-foreground">X</label>
                            <input 
                              type="number" 
                              className="w-full px-2 py-1 border rounded text-sm"
                              data-testid="input-element-x"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground">Y</label>
                            <input 
                              type="number" 
                              className="w-full px-2 py-1 border rounded text-sm"
                              data-testid="input-element-y"
                            />
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="text-sm font-medium">Size</label>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-xs text-muted-foreground">Width</label>
                            <input 
                              type="number" 
                              className="w-full px-2 py-1 border rounded text-sm"
                              data-testid="input-element-width"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground">Height</label>
                            <input 
                              type="number" 
                              className="w-full px-2 py-1 border rounded text-sm"
                              data-testid="input-element-height"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : selectedSlide ? (
                  <div>
                    <h4 className="font-semibold mb-2">Slide Properties</h4>
                    <div className="space-y-2">
                      <div>
                        <label className="text-sm font-medium">Duration</label>
                        <input 
                          type="number" 
                          className="w-full px-2 py-1 border rounded text-sm mt-1"
                          defaultValue={slides?.find(s => s.id === selectedSlide)?.duration || 5}
                          data-testid="input-slide-duration"
                        />
                        <span className="text-xs text-muted-foreground">seconds</span>
                      </div>
                      <div>
                        <label className="text-sm font-medium">Transition</label>
                        <select 
                          className="w-full px-2 py-1 border rounded text-sm mt-1"
                          data-testid="select-slide-transition"
                        >
                          <option value="fade">Fade</option>
                          <option value="slide">Slide</option>
                          <option value="wipe">Wipe</option>
                          <option value="zoom">Zoom</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground">
                    <Settings className="h-12 w-12 mx-auto mb-2" />
                    <p>Select a slide or element to edit properties</p>
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}