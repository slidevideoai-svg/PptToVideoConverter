import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Settings, 
  Move, 
  Type, 
  Palette, 
  Layers, 
  Play, 
  Eye,
  EyeOff,
  Lock,
  Unlock,
  RotateCw,
  Copy,
  Trash2,
  Sparkles
} from "lucide-react";
import TextAnimationPicker from "@/components/text-animation-picker";
import { TextAnimationEngine, type AnimationConfig } from "@/lib/animation-presets";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useCollaboration } from "@/contexts/collaboration-context";

interface PropertyFieldProps {
  label: string;
  children: React.ReactNode;
  description?: string;
}

function PropertyField({ label, children, description }: PropertyFieldProps) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium">{label}</Label>
      {children}
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  label?: string;
}

function ColorPicker({ value, onChange, label }: ColorPickerProps) {
  return (
    <div className="flex items-center space-x-2">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-8 h-8 border border-border rounded cursor-pointer"
      />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="#000000"
        className="flex-1 text-xs font-mono"
      />
    </div>
  );
}

interface PropertiesPanelProps {
  selectedElement: any;
  selectedSlide: any;
  currentFrame?: number;
  projectFPS?: number;
  onElementUpdate: (updates: any) => void;
  onSlideUpdate: (updates: any) => void;
  onElementDelete: () => void;
  onElementDuplicate: () => void;
  onElementLock: (locked: boolean) => void;
  onElementVisibility: (visible: boolean) => void;
}

export default function PropertiesPanel({
  selectedElement,
  selectedSlide,
  currentFrame = 0,
  projectFPS = 30,
  onElementUpdate,
  onSlideUpdate,
  onElementDelete,
  onElementDuplicate,
  onElementLock,
  onElementVisibility
}: PropertiesPanelProps) {
  const [localElement, setLocalElement] = useState<any>(null);
  const [localSlide, setLocalSlide] = useState<any>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { sendElementUpdate } = useCollaboration();

  // Mutation for creating keyframes
  const createKeyframesMutation = useMutation({
    mutationFn: async (keyframes: any[]) => {
      const promises = keyframes.map(keyframe => 
        apiRequest("POST", `/api/keyframes`, keyframe)
      );
      return Promise.all(promises);
    },
    onSuccess: () => {
      // Invalidate relevant queries to match timeline editor cache patterns
      queryClient.invalidateQueries({ 
        queryKey: ["/api/keyframes"] 
      });
      // Also invalidate specific visual element keyframes if needed
      if (selectedElement?.id) {
        queryClient.invalidateQueries({ 
          queryKey: ["/api/visual-elements", selectedElement.id, "keyframes"] 
        });
      }
      toast({
        title: "Animation Applied",
        description: "Text animation has been successfully applied",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to apply animation",
        variant: "destructive"
      });
    }
  });

  useEffect(() => {
    if (selectedElement) {
      setLocalElement({
        id: selectedElement.id,
        type: selectedElement.elementType || 'text',
        position: {
          x: selectedElement.left || 0,
          y: selectedElement.top || 0,
          width: selectedElement.width || 100,
          height: selectedElement.height || 100,
          rotation: selectedElement.angle || 0
        },
        style: {
          fill: selectedElement.fill || '#3b82f6',
          stroke: selectedElement.stroke || '#1e40af',
          strokeWidth: selectedElement.strokeWidth || 0,
          opacity: selectedElement.opacity || 1
        },
        text: selectedElement.type === 'i-text' ? {
          content: selectedElement.text || '',
          fontSize: selectedElement.fontSize || 16,
          fontFamily: selectedElement.fontFamily || 'Arial',
          fontWeight: selectedElement.fontWeight || 'normal',
          fontStyle: selectedElement.fontStyle || 'normal',
          textAlign: selectedElement.textAlign || 'left',
          color: selectedElement.fill || '#000000'
        } : null,
        locked: selectedElement.lockMovementX || false,
        visible: selectedElement.visible !== false,
        zIndex: selectedElement.zIndex || 0
      });
    } else {
      setLocalElement(null);
    }
  }, [selectedElement]);

  useEffect(() => {
    setLocalSlide(selectedSlide);
  }, [selectedSlide]);

  const handleElementChange = (field: string, value: any) => {
    if (!localElement) return;

    const updatedElement = { ...localElement };
    const fieldPath = field.split('.');
    
    let current = updatedElement;
    for (let i = 0; i < fieldPath.length - 1; i++) {
      if (!current[fieldPath[i]]) current[fieldPath[i]] = {};
      current = current[fieldPath[i]];
    }
    current[fieldPath[fieldPath.length - 1]] = value;

    setLocalElement(updatedElement);
    onElementUpdate(updatedElement);
  };

  const handleSlideChange = (field: string, value: any) => {
    if (!localSlide) return;

    const updatedSlide = { ...localSlide, [field]: value };
    setLocalSlide(updatedSlide);
    onSlideUpdate(updatedSlide);
  };

  // Animation handlers
  const handleAnimationSelect = async (presetId: string, config: AnimationConfig) => {
    if (!selectedElement || !localElement) return;

    try {
      // Convert animation config to keyframes using actual timeline settings
      const keyframes = TextAnimationEngine.convertConfigToKeyframes(
        selectedElement.id,
        presetId,
        config,
        currentFrame, // Use current frame from props
        projectFPS // Use project FPS from props
      );

      // Format keyframes for the API (add visualElementId and other required fields)
      const formattedKeyframes = keyframes.map(kf => ({
        visualElementId: selectedElement.id,
        frame: kf.frame,
        property: kf.property,
        value: kf.value,
        easing: kf.easing
      }));
      
      // Create keyframes in the database
      await createKeyframesMutation.mutateAsync(formattedKeyframes);

      // Update element metadata to track animation
      const updatedElement = {
        ...localElement,
        animation: {
          presetId,
          config,
          keyframes: keyframes.length
        }
      };
      
      setLocalElement(updatedElement);
      onElementUpdate(updatedElement);

      // Send collaboration update
      sendElementUpdate(selectedElement.id, {
        type: 'animation_applied',
        presetId,
        config
      });

    } catch (error) {
      console.error('Failed to apply animation:', error);
    }
  };

  const handleAnimationPreview = (presetId: string, config: AnimationConfig) => {
    if (!selectedElement) return;
    
    // Find the actual DOM element for preview
    const canvasElement = document.querySelector(`[data-element-id="${selectedElement.id}"]`);
    if (canvasElement) {
      try {
        TextAnimationEngine.previewAnimation(canvasElement, presetId, config);
      } catch (error) {
        console.error('Animation preview error:', error);
      }
    }
  };

  const handleAnimationStop = () => {
    if (selectedElement) {
      TextAnimationEngine.stopAnimation(selectedElement.id);
    }
  };

  const renderElementProperties = () => {
    if (!localElement) {
      return (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <Settings className="h-12 w-12 text-muted-foreground mb-3" />
          <p className="text-muted-foreground">Select an element to edit its properties</p>
        </div>
      );
    }

    return (
      <Tabs defaultValue="general" className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-4">
          <TabsTrigger value="general" className="text-xs">General</TabsTrigger>
          <TabsTrigger value="style" className="text-xs">Style</TabsTrigger>
          <TabsTrigger value="animation" className="text-xs">
            <Sparkles className="h-3 w-3 mr-1" />
            Animation
          </TabsTrigger>
          <TabsTrigger value="advanced" className="text-xs">Advanced</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-4">
          {/* Element Info */}
          <div className="flex items-center justify-between">
            <div>
              <Badge variant="outline" className="mb-1">{localElement.type}</Badge>
              <p className="text-xs text-muted-foreground">Element ID: {localElement.id?.slice(-8)}</p>
            </div>
            <div className="flex items-center space-x-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onElementVisibility(!localElement.visible)}
                data-testid="button-toggle-visibility"
              >
                {localElement.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onElementLock(!localElement.locked)}
                data-testid="button-toggle-lock"
              >
                {localElement.locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <Separator />

          {/* Position & Size */}
          <PropertyField label="Position">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs text-muted-foreground">X</Label>
                <Input
                  type="number"
                  value={Math.round(localElement.position.x)}
                  onChange={(e) => handleElementChange('position.x', parseFloat(e.target.value) || 0)}
                  className="text-sm"
                  data-testid="input-position-x"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Y</Label>
                <Input
                  type="number"
                  value={Math.round(localElement.position.y)}
                  onChange={(e) => handleElementChange('position.y', parseFloat(e.target.value) || 0)}
                  className="text-sm"
                  data-testid="input-position-y"
                />
              </div>
            </div>
          </PropertyField>

          <PropertyField label="Size">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs text-muted-foreground">Width</Label>
                <Input
                  type="number"
                  value={Math.round(localElement.position.width)}
                  onChange={(e) => handleElementChange('position.width', parseFloat(e.target.value) || 0)}
                  className="text-sm"
                  data-testid="input-size-width"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Height</Label>
                <Input
                  type="number"
                  value={Math.round(localElement.position.height)}
                  onChange={(e) => handleElementChange('position.height', parseFloat(e.target.value) || 0)}
                  className="text-sm"
                  data-testid="input-size-height"
                />
              </div>
            </div>
          </PropertyField>

          <PropertyField label="Rotation">
            <div className="flex items-center space-x-2">
              <Slider
                value={[localElement.position.rotation]}
                onValueChange={([value]) => handleElementChange('position.rotation', value)}
                max={360}
                min={0}
                step={1}
                className="flex-1"
                data-testid="slider-rotation"
              />
              <Input
                type="number"
                value={Math.round(localElement.position.rotation)}
                onChange={(e) => handleElementChange('position.rotation', parseFloat(e.target.value) || 0)}
                className="w-16 text-xs"
              />
              <span className="text-xs text-muted-foreground">°</span>
            </div>
          </PropertyField>

          {/* Layer Order */}
          <PropertyField label="Layer Order">
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                data-testid="button-bring-forward"
              >
                <Layers className="h-4 w-4 mr-2" />
                Bring Forward
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                data-testid="button-send-backward"
              >
                <Layers className="h-4 w-4 mr-2" />
                Send Backward
              </Button>
            </div>
          </PropertyField>
        </TabsContent>

        <TabsContent value="style" className="space-y-4">
          {/* Text Properties */}
          {localElement.text && (
            <>
              <PropertyField label="Text Content">
                <Textarea
                  value={localElement.text.content}
                  onChange={(e) => handleElementChange('text.content', e.target.value)}
                  placeholder="Enter your text..."
                  rows={3}
                  data-testid="textarea-text-content"
                />
              </PropertyField>

              <PropertyField label="Font">
                <div className="space-y-2">
                  <Select
                    value={localElement.text.fontFamily}
                    onValueChange={(value) => handleElementChange('text.fontFamily', value)}
                  >
                    <SelectTrigger data-testid="select-font-family">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Arial">Arial</SelectItem>
                      <SelectItem value="Helvetica">Helvetica</SelectItem>
                      <SelectItem value="Times New Roman">Times New Roman</SelectItem>
                      <SelectItem value="Georgia">Georgia</SelectItem>
                      <SelectItem value="Verdana">Verdana</SelectItem>
                      <SelectItem value="Inter">Inter</SelectItem>
                    </SelectContent>
                  </Select>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">Size</Label>
                      <Input
                        type="number"
                        value={localElement.text.fontSize}
                        onChange={(e) => handleElementChange('text.fontSize', parseFloat(e.target.value) || 12)}
                        className="text-sm"
                        data-testid="input-font-size"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Weight</Label>
                      <Select
                        value={localElement.text.fontWeight}
                        onValueChange={(value) => handleElementChange('text.fontWeight', value)}
                      >
                        <SelectTrigger data-testid="select-font-weight">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="normal">Normal</SelectItem>
                          <SelectItem value="bold">Bold</SelectItem>
                          <SelectItem value="lighter">Light</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </PropertyField>

              <PropertyField label="Text Color">
                <ColorPicker
                  value={localElement.text.color}
                  onChange={(color) => handleElementChange('text.color', color)}
                />
              </PropertyField>

              <PropertyField label="Text Alignment">
                <Select
                  value={localElement.text.textAlign}
                  onValueChange={(value) => handleElementChange('text.textAlign', value)}
                >
                  <SelectTrigger data-testid="select-text-align">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="left">Left</SelectItem>
                    <SelectItem value="center">Center</SelectItem>
                    <SelectItem value="right">Right</SelectItem>
                    <SelectItem value="justify">Justify</SelectItem>
                  </SelectContent>
                </Select>
              </PropertyField>
            </>
          )}

          {/* Shape/Element Styling */}
          <PropertyField label="Fill Color">
            <ColorPicker
              value={localElement.style.fill}
              onChange={(color) => handleElementChange('style.fill', color)}
            />
          </PropertyField>

          <PropertyField label="Border">
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Label className="text-xs text-muted-foreground w-12">Color</Label>
                <ColorPicker
                  value={localElement.style.stroke}
                  onChange={(color) => handleElementChange('style.stroke', color)}
                />
              </div>
              <div className="flex items-center space-x-2">
                <Label className="text-xs text-muted-foreground w-12">Width</Label>
                <Slider
                  value={[localElement.style.strokeWidth]}
                  onValueChange={([value]) => handleElementChange('style.strokeWidth', value)}
                  max={10}
                  min={0}
                  step={1}
                  className="flex-1"
                />
                <span className="text-xs text-muted-foreground w-8">{localElement.style.strokeWidth}px</span>
              </div>
            </div>
          </PropertyField>

          <PropertyField label="Opacity">
            <div className="flex items-center space-x-2">
              <Slider
                value={[localElement.style.opacity * 100]}
                onValueChange={([value]) => handleElementChange('style.opacity', value / 100)}
                max={100}
                min={0}
                step={1}
                className="flex-1"
                data-testid="slider-opacity"
              />
              <span className="text-xs text-muted-foreground w-8">{Math.round(localElement.style.opacity * 100)}%</span>
            </div>
          </PropertyField>
        </TabsContent>

        <TabsContent value="animation" className="space-y-4">
          {/* Text Animation System */}
          {localElement.text ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Text Animations</Label>
                <Badge variant="secondary" className="text-xs">
                  Text Element
                </Badge>
              </div>
              
              <TextAnimationPicker
                selectedElementId={selectedElement?.id}
                onAnimationSelect={handleAnimationSelect}
                onAnimationPreview={handleAnimationPreview}
                onAnimationStop={handleAnimationStop}
                defaultConfig={localElement.animation?.config}
                className="border-0 shadow-none p-0"
              />
              
              {localElement.animation && (
                <div className="mt-4 p-3 bg-muted rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Current Animation</Label>
                      <p className="text-xs text-muted-foreground">
                        {localElement.animation.presetId} • {localElement.animation.keyframes} keyframes
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setLocalElement({ ...localElement, animation: null });
                        handleAnimationStop();
                      }}
                      data-testid="button-remove-animation"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-32 text-center space-y-2">
              <Type className="h-8 w-8 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Text Animations</p>
                <p className="text-xs text-muted-foreground">
                  Select a text element to apply animations
                </p>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="advanced" className="space-y-4">
          <PropertyField label="Element Actions">
            <div className="space-y-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={onElementDuplicate}
                data-testid="button-duplicate-element"
              >
                <Copy className="h-4 w-4 mr-2" />
                Duplicate Element
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start text-destructive hover:text-destructive"
                onClick={onElementDelete}
                data-testid="button-delete-element"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Element
              </Button>
            </div>
          </PropertyField>

          <PropertyField label="Custom CSS Classes" description="Add custom CSS classes for advanced styling">
            <Input
              placeholder="class-name another-class"
              className="text-sm font-mono"
              data-testid="input-css-classes"
            />
          </PropertyField>

          <PropertyField label="Element Data" description="Custom data attributes">
            <Textarea
              placeholder="key=value pairs, one per line"
              rows={3}
              className="text-sm font-mono"
              data-testid="textarea-element-data"
            />
          </PropertyField>
        </TabsContent>
      </Tabs>
    );
  };

  const renderSlideProperties = () => {
    if (!localSlide) return null;

    return (
      <div className="space-y-4">
        <PropertyField label="Slide Title">
          <Input
            value={localSlide.title || ''}
            onChange={(e) => handleSlideChange('title', e.target.value)}
            placeholder="Enter slide title..."
            data-testid="input-slide-title"
          />
        </PropertyField>

        <PropertyField label="Duration">
          <div className="flex items-center space-x-2">
            <Slider
              value={[localSlide.duration || 5]}
              onValueChange={([value]) => handleSlideChange('duration', value)}
              max={30}
              min={1}
              step={1}
              className="flex-1"
              data-testid="slider-slide-duration"
            />
            <span className="text-xs text-muted-foreground w-8">{localSlide.duration || 5}s</span>
          </div>
        </PropertyField>

        <PropertyField label="Transition">
          <Select
            value={localSlide.transition || 'fade'}
            onValueChange={(value) => handleSlideChange('transition', value)}
          >
            <SelectTrigger data-testid="select-slide-transition">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              <SelectItem value="fade">Fade</SelectItem>
              <SelectItem value="slide">Slide</SelectItem>
              <SelectItem value="wipe">Wipe</SelectItem>
              <SelectItem value="zoom">Zoom</SelectItem>
              <SelectItem value="flip">Flip</SelectItem>
            </SelectContent>
          </Select>
        </PropertyField>

        <PropertyField label="Background">
          <div className="space-y-2">
            <Select defaultValue="color">
              <SelectTrigger data-testid="select-background-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="color">Solid Color</SelectItem>
                <SelectItem value="gradient">Gradient</SelectItem>
                <SelectItem value="image">Image</SelectItem>
              </SelectContent>
            </Select>
            
            <ColorPicker
              value={localSlide.background?.value || '#ffffff'}
              onChange={(color) => handleSlideChange('background', { type: 'color', value: color })}
            />
          </div>
        </PropertyField>
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col" data-testid="properties-panel">
      <div className="p-4 border-b">
        <h3 className="font-semibold">Properties</h3>
        <p className="text-xs text-muted-foreground">Configure selected element or slide</p>
      </div>

      <ScrollArea className="flex-1 p-4">
        <Tabs defaultValue={selectedElement ? "element" : "slide"} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="element" data-testid="tab-element-properties">
              Element
            </TabsTrigger>
            <TabsTrigger value="slide" data-testid="tab-slide-properties">
              Slide
            </TabsTrigger>
          </TabsList>

          <TabsContent value="element" className="space-y-4 mt-4">
            {renderElementProperties()}
          </TabsContent>

          <TabsContent value="slide" className="space-y-4 mt-4">
            {renderSlideProperties()}
          </TabsContent>
        </Tabs>
      </ScrollArea>
    </div>
  );
}