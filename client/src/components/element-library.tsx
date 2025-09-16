import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { 
  Users, 
  Type, 
  Square, 
  Circle, 
  Triangle, 
  Star, 
  Heart,
  Image as ImageIcon, 
  Sparkles,
  Palette,
  Search,
  ArrowRight,
  Zap,
  RotateCw,
  MoveUp,
  MoveDown,
  Eye,
  Play
} from "lucide-react";

interface ElementLibraryProps {
  onElementDragStart?: (elementType: string, elementData: any) => void;
  onElementSelect?: (elementType: string, elementData: any) => void;
}

interface ElementItem {
  id: string;
  name: string;
  type: string;
  category: string;
  icon: React.ReactNode;
  preview?: string;
  data: any;
}

const characters: ElementItem[] = [
  {
    id: "char-business-male",
    name: "Business Man",
    type: "character",
    category: "business",
    icon: <Users className="h-6 w-6" />,
    data: {
      characterType: "business-male",
      pose: "standing",
      style: "professional",
      color: "#3b82f6"
    }
  },
  {
    id: "char-business-female",
    name: "Business Woman",
    type: "character",
    category: "business",
    icon: <Users className="h-6 w-6" />,
    data: {
      characterType: "business-female",
      pose: "standing",
      style: "professional",
      color: "#ec4899"
    }
  },
  {
    id: "char-teacher",
    name: "Teacher",
    type: "character",
    category: "education",
    icon: <Users className="h-6 w-6" />,
    data: {
      characterType: "teacher",
      pose: "presenting",
      style: "academic",
      color: "#10b981"
    }
  },
  {
    id: "char-student",
    name: "Student",
    type: "character",
    category: "education",
    icon: <Users className="h-6 w-6" />,
    data: {
      characterType: "student",
      pose: "sitting",
      style: "casual",
      color: "#f59e0b"
    }
  },
  {
    id: "char-presenter",
    name: "Presenter",
    type: "character",
    category: "business",
    icon: <Users className="h-6 w-6" />,
    data: {
      characterType: "presenter",
      pose: "pointing",
      style: "professional",
      color: "#8b5cf6"
    }
  },
  {
    id: "char-customer",
    name: "Customer",
    type: "character",
    category: "business",
    icon: <Users className="h-6 w-6" />,
    data: {
      characterType: "customer",
      pose: "thinking",
      style: "casual",
      color: "#ef4444"
    }
  }
];

const shapes: ElementItem[] = [
  {
    id: "shape-rectangle",
    name: "Rectangle",
    type: "shape",
    category: "basic",
    icon: <Square className="h-6 w-6" />,
    data: {
      shapeType: "rectangle",
      fill: "#3b82f6",
      stroke: "#1e40af",
      strokeWidth: 2
    }
  },
  {
    id: "shape-circle",
    name: "Circle",
    type: "shape",
    category: "basic",
    icon: <Circle className="h-6 w-6" />,
    data: {
      shapeType: "circle",
      fill: "#10b981",
      stroke: "#059669",
      strokeWidth: 2
    }
  },
  {
    id: "shape-triangle",
    name: "Triangle",
    type: "shape",
    category: "basic",
    icon: <Triangle className="h-6 w-6" />,
    data: {
      shapeType: "triangle",
      fill: "#f59e0b",
      stroke: "#d97706",
      strokeWidth: 2
    }
  },
  {
    id: "shape-star",
    name: "Star",
    type: "shape",
    category: "decorative",
    icon: <Star className="h-6 w-6" />,
    data: {
      shapeType: "star",
      fill: "#fbbf24",
      stroke: "#f59e0b",
      strokeWidth: 2
    }
  },
  {
    id: "shape-heart",
    name: "Heart",
    type: "shape",
    category: "decorative",
    icon: <Heart className="h-6 w-6" />,
    data: {
      shapeType: "heart",
      fill: "#ef4444",
      stroke: "#dc2626",
      strokeWidth: 2
    }
  },
  {
    id: "shape-arrow",
    name: "Arrow",
    type: "shape",
    category: "basic",
    icon: <ArrowRight className="h-6 w-6" />,
    data: {
      shapeType: "arrow",
      fill: "#6b7280",
      stroke: "#4b5563",
      strokeWidth: 2,
      direction: "right"
    }
  }
];

const effects: ElementItem[] = [
  {
    id: "effect-fade-in",
    name: "Fade In",
    type: "animation",
    category: "entrance",
    icon: <Eye className="h-6 w-6" />,
    data: {
      animationType: "fadeIn",
      duration: 1000,
      delay: 0,
      easing: "ease-in-out"
    }
  },
  {
    id: "effect-slide-in",
    name: "Slide In",
    type: "animation",
    category: "entrance",
    icon: <MoveUp className="h-6 w-6" />,
    data: {
      animationType: "slideIn",
      direction: "left",
      duration: 800,
      delay: 0,
      easing: "ease-out"
    }
  },
  {
    id: "effect-bounce",
    name: "Bounce",
    type: "animation",
    category: "emphasis",
    icon: <Play className="h-6 w-6" />,
    data: {
      animationType: "bounce",
      intensity: 0.3,
      duration: 600,
      delay: 0
    }
  },
  {
    id: "effect-rotate",
    name: "Rotate",
    type: "animation",
    category: "emphasis",
    icon: <RotateCw className="h-6 w-6" />,
    data: {
      animationType: "rotate",
      degrees: 360,
      duration: 1200,
      delay: 0
    }
  },
  {
    id: "effect-pulse",
    name: "Pulse",
    type: "animation",
    category: "emphasis",
    icon: <Zap className="h-6 w-6" />,
    data: {
      animationType: "pulse",
      scale: 1.1,
      duration: 800,
      delay: 0,
      repeat: true
    }
  },
  {
    id: "effect-fade-out",
    name: "Fade Out",
    type: "animation",
    category: "exit",
    icon: <MoveDown className="h-6 w-6" />,
    data: {
      animationType: "fadeOut",
      duration: 1000,
      delay: 2000,
      easing: "ease-in"
    }
  }
];

const textStyles: ElementItem[] = [
  {
    id: "text-heading",
    name: "Heading",
    type: "text",
    category: "typography",
    icon: <Type className="h-6 w-6" />,
    data: {
      textType: "heading",
      content: "Your Heading Here",
      fontSize: 32,
      fontWeight: "bold",
      color: "#1f2937",
      fontFamily: "Inter, sans-serif"
    }
  },
  {
    id: "text-subtitle",
    name: "Subtitle",
    type: "text",
    category: "typography",
    icon: <Type className="h-6 w-6" />,
    data: {
      textType: "subtitle",
      content: "Your subtitle text",
      fontSize: 24,
      fontWeight: "semibold",
      color: "#374151",
      fontFamily: "Inter, sans-serif"
    }
  },
  {
    id: "text-body",
    name: "Body Text",
    type: "text",
    category: "typography",
    icon: <Type className="h-6 w-6" />,
    data: {
      textType: "body",
      content: "Your body text goes here...",
      fontSize: 16,
      fontWeight: "normal",
      color: "#6b7280",
      fontFamily: "Inter, sans-serif"
    }
  },
  {
    id: "text-callout",
    name: "Callout",
    type: "text",
    category: "typography",
    icon: <Type className="h-6 w-6" />,
    data: {
      textType: "callout",
      content: "Important note!",
      fontSize: 18,
      fontWeight: "medium",
      color: "#dc2626",
      fontFamily: "Inter, sans-serif",
      backgroundColor: "#fee2e2",
      padding: 12,
      borderRadius: 8
    }
  }
];

export default function ElementLibrary({ onElementDragStart, onElementSelect }: ElementLibraryProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const handleElementClick = (element: ElementItem) => {
    if (onElementSelect) {
      onElementSelect(element.type, element.data);
    }
  };

  const handleElementDrag = (element: ElementItem, event: React.DragEvent) => {
    event.dataTransfer.setData("application/json", JSON.stringify({
      type: element.type,
      data: element.data
    }));
    
    if (onElementDragStart) {
      onElementDragStart(element.type, element.data);
    }
  };

  const filterElements = (elements: ElementItem[]) => {
    return elements.filter(element => {
      const matchesSearch = element.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          element.category.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === "all" || element.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  };

  const ElementGrid = ({ elements, title }: { elements: ElementItem[]; title: string }) => {
    const filteredElements = filterElements(elements);
    
    if (filteredElements.length === 0) return null;

    return (
      <div className="mb-6">
        <h4 className="font-semibold mb-3 text-sm text-muted-foreground uppercase tracking-wide">
          {title}
        </h4>
        <div className="grid grid-cols-2 gap-2">
          {filteredElements.map((element) => (
            <Card
              key={element.id}
              className="cursor-pointer hover:shadow-md transition-all duration-200 hover:scale-105 group"
              draggable
              onClick={() => handleElementClick(element)}
              onDragStart={(e) => handleElementDrag(element, e)}
              data-testid={`element-${element.id}`}
            >
              <CardContent className="p-3 text-center">
                <div className="w-12 h-12 mx-auto mb-2 flex items-center justify-center bg-muted/50 rounded-lg group-hover:bg-primary/10 transition-colors">
                  {element.icon}
                </div>
                <p className="text-xs font-medium truncate">{element.name}</p>
                <Badge variant="outline" className="mt-1 text-xs">
                  {element.category}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col" data-testid="element-library">
      {/* Search and Filters */}
      <div className="p-4 border-b">
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search elements..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
            data-testid="element-search"
          />
        </div>
        
        <div className="flex flex-wrap gap-2">
          {["all", "business", "education", "basic", "decorative", "typography"].map((category) => (
            <Button
              key={category}
              variant={selectedCategory === category ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(category)}
              className="text-xs"
              data-testid={`category-${category}`}
            >
              {category === "all" ? "All" : category.charAt(0).toUpperCase() + category.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {/* Element Categories */}
      <ScrollArea className="flex-1 p-4">
        <Tabs defaultValue="characters" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-4">
            <TabsTrigger value="characters" data-testid="tab-characters">
              <Users className="h-4 w-4 mr-1" />
              Characters
            </TabsTrigger>
            <TabsTrigger value="shapes" data-testid="tab-shapes">
              <Square className="h-4 w-4 mr-1" />
              Shapes
            </TabsTrigger>
            <TabsTrigger value="text" data-testid="tab-text">
              <Type className="h-4 w-4 mr-1" />
              Text
            </TabsTrigger>
            <TabsTrigger value="effects" data-testid="tab-effects">
              <Sparkles className="h-4 w-4 mr-1" />
              Effects
            </TabsTrigger>
          </TabsList>

          <TabsContent value="characters" className="space-y-4">
            <ElementGrid elements={characters} title="Characters" />
          </TabsContent>

          <TabsContent value="shapes" className="space-y-4">
            <ElementGrid elements={shapes} title="Shapes" />
          </TabsContent>

          <TabsContent value="text" className="space-y-4">
            <ElementGrid elements={textStyles} title="Text Styles" />
          </TabsContent>

          <TabsContent value="effects" className="space-y-4">
            <ElementGrid elements={effects} title="Animation Effects" />
            
            <div className="mt-6 p-3 bg-muted/50 rounded-lg">
              <h5 className="font-medium mb-2">Usage Tips</h5>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• Drag elements directly onto the canvas</li>
                <li>• Click to add at the center</li>
                <li>• Combine effects for complex animations</li>
                <li>• Use entrance effects for slide transitions</li>
              </ul>
            </div>
          </TabsContent>
        </Tabs>
      </ScrollArea>

      {/* Quick Actions */}
      <div className="p-4 border-t">
        <div className="space-y-2">
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => handleElementClick({
              id: 'quick-text',
              name: 'Text',
              type: 'text',
              category: 'quick',
              icon: <Type className="h-4 w-4" />,
              data: { textType: 'body', content: 'Click to edit', fontSize: 16 }
            })}
            data-testid="quick-add-text"
          >
            <Type className="h-4 w-4 mr-2" />
            Quick Add Text
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => handleElementClick({
              id: 'quick-shape',
              name: 'Shape',
              type: 'shape',
              category: 'quick',
              icon: <Square className="h-4 w-4" />,
              data: { shapeType: 'rectangle', fill: '#3b82f6' }
            })}
            data-testid="quick-add-shape"
          >
            <Square className="h-4 w-4 mr-2" />
            Quick Add Shape
          </Button>
        </div>
      </div>
    </div>
  );
}