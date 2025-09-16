import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Play, Pause, RotateCcw, Settings } from "lucide-react";
import { 
  ANIMATION_PRESETS, 
  EASING_OPTIONS,
  TextAnimationEngine,
  type AnimationPreset,
  type AnimationConfig 
} from "@/lib/animation-presets";

interface TextAnimationPickerProps {
  selectedElementId?: string;
  onAnimationSelect?: (presetId: string, config: AnimationConfig) => void;
  onAnimationPreview?: (presetId: string, config: AnimationConfig) => void;
  onAnimationStop?: () => void;
  defaultConfig?: Partial<AnimationConfig>;
  className?: string;
}

export default function TextAnimationPicker({
  selectedElementId,
  onAnimationSelect,
  onAnimationPreview,
  onAnimationStop,
  defaultConfig = {},
  className = ""
}: TextAnimationPickerProps) {
  const [selectedPreset, setSelectedPreset] = useState<AnimationPreset | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('entrance');
  const [isPlaying, setIsPlaying] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
  
  const previewRef = useRef<HTMLDivElement>(null);
  const currentAnimationRef = useRef<gsap.core.Timeline | null>(null);

  // Animation configuration state
  const [animationConfig, setAnimationConfig] = useState<AnimationConfig>({
    duration: 1.0,
    delay: 0,
    easing: 'power1.out',
    direction: undefined,
    repeat: 0,
    yoyo: false,
    stagger: 0,
    customProps: {},
    ...defaultConfig
  });

  // Filter presets by category and search term
  const filteredPresets = ANIMATION_PRESETS.filter(preset => {
    const matchesCategory = preset.category === activeCategory;
    const matchesSearch = searchTerm === "" || 
      preset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      preset.description.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Categories for tabs
  const categories = [
    { id: 'entrance', label: 'Entrance', icon: '🌅' },
    { id: 'exit', label: 'Exit', icon: '🌇' },
    { id: 'emphasis', label: 'Emphasis', icon: '💫' },
    { id: 'motion', label: 'Motion', icon: '🎬' }
  ];

  // Update animation config when preset changes
  useEffect(() => {
    if (selectedPreset) {
      setAnimationConfig(prev => ({
        ...prev,
        duration: selectedPreset.defaultDuration,
        delay: selectedPreset.defaultDelay,
        easing: selectedPreset.defaultEasing,
        direction: selectedPreset.directions?.[0]
      }));
    }
  }, [selectedPreset]);

  // Preview animation
  const handlePreview = () => {
    if (!selectedPreset || !previewRef.current) return;

    // Stop current animation
    if (currentAnimationRef.current) {
      currentAnimationRef.current.kill();
    }

    setIsPlaying(true);

    try {
      const previewElement = previewRef.current.querySelector('.preview-text');
      if (!previewElement) {
        console.error('Preview element not found');
        setIsPlaying(false);
        return;
      }
      
      const timeline = TextAnimationEngine.previewAnimation(
        previewElement as Element,
        selectedPreset.id,
        animationConfig
      );

      currentAnimationRef.current = timeline;

      // Stop playing indicator when animation completes
      timeline.call(() => {
        setIsPlaying(false);
      }, [], timeline.duration());

      // Callback for external preview
      onAnimationPreview?.(selectedPreset.id, animationConfig);
    } catch (error) {
      console.error('Animation preview error:', error);
      setIsPlaying(false);
    }
  };

  // Stop animation
  const handleStop = () => {
    if (currentAnimationRef.current) {
      currentAnimationRef.current.kill();
      currentAnimationRef.current = null;
    }
    setIsPlaying(false);
    onAnimationStop?.();
  };

  // Reset preview element
  const resetPreview = () => {
    const previewElement = previewRef.current?.querySelector('.preview-text') as HTMLElement;
    if (previewElement) {
      // Reset all possible animated properties
      previewElement.style.cssText = `
        opacity: 1;
        transform: translate(0px, 0px) scale(1) rotate(0deg);
        filter: none;
        clip-path: none;
      `;
      previewElement.textContent = 'Sample Text';
    }
  };

  // Apply animation
  const handleApply = () => {
    if (!selectedPreset) return;
    onAnimationSelect?.(selectedPreset.id, animationConfig);
  };

  // Update configuration
  const updateConfig = (updates: Partial<AnimationConfig>) => {
    setAnimationConfig(prev => ({ ...prev, ...updates }));
  };

  return (
    <Card className={`w-full max-w-2xl ${className}`}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Text Animation Picker</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
            data-testid="button-toggle-advanced"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Search */}
        <div>
          <Input
            placeholder="Search animations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            data-testid="input-animation-search"
          />
        </div>

        {/* Category Tabs */}
        <Tabs value={activeCategory} onValueChange={setActiveCategory}>
          <TabsList className="grid w-full grid-cols-4">
            {categories.map(category => (
              <TabsTrigger 
                key={category.id} 
                value={category.id}
                data-testid={`tab-${category.id}`}
              >
                <span className="mr-1">{category.icon}</span>
                {category.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {categories.map(category => (
            <TabsContent key={category.id} value={category.id} className="space-y-4">
              {/* Animation Grid */}
              <ScrollArea className="h-48 w-full border rounded-md p-2">
                <div className="grid grid-cols-2 gap-2">
                  {filteredPresets.map(preset => (
                    <Button
                      key={preset.id}
                      variant={selectedPreset?.id === preset.id ? "default" : "outline"}
                      className="h-auto p-3 flex flex-col items-start space-y-1"
                      onClick={() => {
                        setSelectedPreset(preset);
                        resetPreview();
                      }}
                      data-testid={`button-preset-${preset.id}`}
                    >
                      <div className="flex items-center space-x-2">
                        <span className="text-lg">{preset.icon}</span>
                        <span className="font-medium text-sm">{preset.name}</span>
                      </div>
                      <p className="text-xs text-muted-foreground text-left">
                        {preset.description}
                      </p>
                      {preset.isTextSpecific && (
                        <Badge variant="secondary" className="text-xs">Text Only</Badge>
                      )}
                    </Button>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>
          ))}
        </Tabs>

        {/* Preview Section */}
        {selectedPreset && (
          <>
            <Separator />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Preview</Label>
                <div className="flex space-x-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={isPlaying ? handleStop : handlePreview}
                    disabled={!selectedPreset}
                    data-testid="button-preview-animation"
                  >
                    {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={resetPreview}
                    data-testid="button-reset-preview"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </Button>
                </div>
              </div>
              
              <div
                ref={previewRef}
                className="border rounded-lg p-8 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center min-h-[120px]"
                data-testid="preview-container"
              >
                <div 
                  id="animation-preview-text"
                  className="preview-text text-2xl font-semibold text-slate-800 dark:text-slate-200"
                  data-element-id="preview-element"
                  style={{ 
                    opacity: 1,
                    transform: 'translate(0px, 0px) scale(1) rotate(0deg)',
                    filter: 'none',
                    clipPath: 'none'
                  }}
                >
                  Sample Text
                </div>
              </div>
            </div>

            {/* Basic Settings */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm">Duration</Label>
                <div className="flex space-x-2">
                  <Slider
                    value={[animationConfig.duration]}
                    onValueChange={([value]) => updateConfig({ duration: value })}
                    min={0.1}
                    max={5.0}
                    step={0.1}
                    className="flex-1"
                    data-testid="slider-duration"
                  />
                  <span className="text-sm w-12 text-right">
                    {animationConfig.duration.toFixed(1)}s
                  </span>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label className="text-sm">Delay</Label>
                <div className="flex space-x-2">
                  <Slider
                    value={[animationConfig.delay]}
                    onValueChange={([value]) => updateConfig({ delay: value })}
                    min={0}
                    max={2.0}
                    step={0.1}
                    className="flex-1"
                    data-testid="slider-delay"
                  />
                  <span className="text-sm w-12 text-right">
                    {animationConfig.delay.toFixed(1)}s
                  </span>
                </div>
              </div>
            </div>

            {/* Direction (if supported) */}
            {selectedPreset.supportsDirection && selectedPreset.directions && (
              <div className="space-y-2">
                <Label className="text-sm">Direction</Label>
                <Select
                  value={animationConfig.direction || selectedPreset.directions[0]}
                  onValueChange={(value) => updateConfig({ direction: value })}
                >
                  <SelectTrigger data-testid="select-direction">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedPreset.directions.map(direction => (
                      <SelectItem key={direction} value={direction}>
                        {direction.charAt(0).toUpperCase() + direction.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Advanced Settings */}
            {showAdvancedSettings && (
              <>
                <Separator />
                <div className="space-y-4">
                  <Label className="text-sm font-medium">Advanced Settings</Label>
                  
                  <div className="space-y-2">
                    <Label className="text-sm">Easing</Label>
                    <Select
                      value={animationConfig.easing}
                      onValueChange={(value) => updateConfig({ easing: value })}
                    >
                      <SelectTrigger data-testid="select-easing">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {EASING_OPTIONS.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm">Repeat</Label>
                      <Input
                        type="number"
                        value={animationConfig.repeat || 0}
                        onChange={(e) => updateConfig({ repeat: parseInt(e.target.value) || 0 })}
                        min={0}
                        max={10}
                        data-testid="input-repeat"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label className="text-sm">Stagger</Label>
                      <Input
                        type="number"
                        value={animationConfig.stagger || 0}
                        onChange={(e) => updateConfig({ stagger: parseFloat(e.target.value) || 0 })}
                        min={0}
                        max={1}
                        step={0.1}
                        data-testid="input-stagger"
                      />
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={animationConfig.yoyo || false}
                      onCheckedChange={(checked) => updateConfig({ yoyo: checked })}
                      data-testid="switch-yoyo"
                    />
                    <Label className="text-sm">Yoyo (reverse direction on repeat)</Label>
                  </div>
                </div>
              </>
            )}

            {/* Apply Button */}
            <Button
              onClick={handleApply}
              className="w-full"
              disabled={!selectedPreset}
              data-testid="button-apply-animation"
            >
              Apply Animation
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}