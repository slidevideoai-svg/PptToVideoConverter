import { useEffect, useRef, useState } from "react";
import { Canvas, IText, Rect, Circle, Image, Group, FabricObject } from "fabric";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Trash2, 
  Copy, 
  ArrowUp, 
  ArrowDown, 
  Lock, 
  Unlock,
  Eye,
  EyeOff
} from "lucide-react";

interface SlideCanvasProps {
  slideId: string | null;
  elements: any[];
  zoom: number;
  onElementSelect: (element: FabricObject | null) => void;
  onElementUpdate: (elementId: string, updates: any) => void;
  onElementDelete: (elementId: string) => void;
  onElementAdd: (elementData: any) => void;
}

interface FabricObjectWithId extends FabricObject {
  id?: string;
  elementType?: string;
}

export default function SlideCanvas({
  slideId,
  elements,
  zoom,
  onElementSelect,
  onElementUpdate,
  onElementDelete,
  onElementAdd
}: SlideCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fabricCanvasRef = useRef<Canvas | null>(null);
  const [selectedObject, setSelectedObject] = useState<FabricObjectWithId | null>(null);
  const [canvasHistory, setCanvasHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Initialize Fabric.js canvas
  useEffect(() => {
    if (!canvasRef.current || !slideId) return;

    const canvas = new Canvas(canvasRef.current, {
      width: 720,
      height: 405,
      backgroundColor: '#ffffff',
      selection: true,
      preserveObjectStacking: true,
    });

    fabricCanvasRef.current = canvas;

    // Handle object selection
    canvas.on('selection:created', (e) => {
      const activeObject = e.selected?.[0] as FabricObjectWithId;
      if (activeObject) {
        setSelectedObject(activeObject);
        onElementSelect(activeObject);
      }
    });

    canvas.on('selection:updated', (e) => {
      const activeObject = e.selected?.[0] as FabricObjectWithId;
      if (activeObject) {
        setSelectedObject(activeObject);
        onElementSelect(activeObject);
      }
    });

    canvas.on('selection:cleared', () => {
      setSelectedObject(null);
      onElementSelect(null);
    });

    // Handle object modifications
    canvas.on('object:modified', (e) => {
      const obj = e.target as FabricObjectWithId;
      if (obj?.id) {
        const updates = {
          position: {
            x: obj.left || 0,
            y: obj.top || 0,
            width: obj.width || 0,
            height: obj.height || 0,
          }
        };
        onElementUpdate(obj.id, updates);
        saveCanvasState();
      }
    });

    // Save initial canvas state
    saveCanvasState();

    return () => {
      canvas.dispose();
    };
  }, [slideId]);

  // Update canvas zoom
  useEffect(() => {
    if (fabricCanvasRef.current) {
      const zoomLevel = zoom / 100;
      fabricCanvasRef.current.setZoom(zoomLevel);
      fabricCanvasRef.current.renderAll();
    }
  }, [zoom]);

  // Load elements into canvas
  useEffect(() => {
    if (!fabricCanvasRef.current || !elements) return;

    const canvas = fabricCanvasRef.current;
    canvas.clear();

    elements.forEach((element) => {
      addElementToCanvas(element);
    });

    canvas.renderAll();
  }, [elements, slideId]);

  const saveCanvasState = () => {
    if (!fabricCanvasRef.current) return;
    
    const state = JSON.stringify(fabricCanvasRef.current.toJSON());
    const newHistory = canvasHistory.slice(0, historyIndex + 1);
    newHistory.push(state);
    setCanvasHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const undo = () => {
    if (historyIndex > 0 && fabricCanvasRef.current) {
      const prevIndex = historyIndex - 1;
      const state = canvasHistory[prevIndex];
      fabricCanvasRef.current.loadFromJSON(state, () => {
        fabricCanvasRef.current?.renderAll();
      });
      setHistoryIndex(prevIndex);
    }
  };

  const redo = () => {
    if (historyIndex < canvasHistory.length - 1 && fabricCanvasRef.current) {
      const nextIndex = historyIndex + 1;
      const state = canvasHistory[nextIndex];
      fabricCanvasRef.current.loadFromJSON(state, () => {
        fabricCanvasRef.current?.renderAll();
      });
      setHistoryIndex(nextIndex);
    }
  };

  const addElementToCanvas = (elementData: any) => {
    if (!fabricCanvasRef.current) return;

    const canvas = fabricCanvasRef.current;
    const position = elementData.position || { x: 100, y: 100, width: 100, height: 100 };

    let fabricObject: FabricObjectWithId | undefined;

    switch (elementData.type) {
      case 'text':
        fabricObject = new IText(elementData.content?.text || 'Sample Text', {
          left: position.x,
          top: position.y,
          fontSize: elementData.content?.fontSize || 16,
          fontFamily: elementData.content?.fontFamily || 'Arial',
          fill: elementData.content?.color || '#000000',
        }) as FabricObjectWithId;
        break;

      case 'rectangle':
        fabricObject = new Rect({
          left: position.x,
          top: position.y,
          width: position.width,
          height: position.height,
          fill: elementData.content?.fill || '#3b82f6',
          stroke: elementData.content?.stroke || '#1e40af',
          strokeWidth: 2,
        }) as FabricObjectWithId;
        break;

      case 'circle':
        fabricObject = new Circle({
          left: position.x,
          top: position.y,
          radius: Math.min(position.width, position.height) / 2,
          fill: elementData.content?.fill || '#10b981',
          stroke: elementData.content?.stroke || '#059669',
          strokeWidth: 2,
        }) as FabricObjectWithId;
        break;

      case 'image':
        if (elementData.content?.src) {
          Image.fromURL(elementData.content.src).then((img) => {
            img.set({
              left: position.x,
              top: position.y,
              scaleX: position.width / (img.width || 1),
              scaleY: position.height / (img.height || 1),
            });
            (img as FabricObjectWithId).id = elementData.id;
            (img as FabricObjectWithId).elementType = elementData.type;
            canvas.add(img);
            canvas.renderAll();
          });
          return;
        }
        break;

      case 'character':
        // For now, create a placeholder character as a group of shapes
        const head = new Circle({
          radius: 15,
          fill: '#fbbf24',
          originX: 'center',
          originY: 'center',
        });
        
        const body = new Rect({
          width: 20,
          height: 40,
          fill: '#3b82f6',
          originX: 'center',
          originY: 'top',
          top: 15,
        });

        fabricObject = new Group([head, body], {
          left: position.x,
          top: position.y,
        }) as FabricObjectWithId;
        break;

      default:
        // Default to rectangle
        fabricObject = new Rect({
          left: position.x,
          top: position.y,
          width: position.width,
          height: position.height,
          fill: '#e5e7eb',
          stroke: '#6b7280',
          strokeWidth: 1,
        }) as FabricObjectWithId;
    }

    if (fabricObject) {
      fabricObject.id = elementData.id;
      fabricObject.elementType = elementData.type;
      
      canvas.add(fabricObject);
      canvas.renderAll();
    }
  };

  // Public methods for adding different types of elements
  const addText = () => {
    const textElement = {
      type: 'text',
      content: { text: 'Click to edit', fontSize: 18, color: '#000000' },
      position: { x: 100, y: 100, width: 150, height: 30 },
    };
    onElementAdd(textElement);
  };

  const addRectangle = () => {
    const rectElement = {
      type: 'rectangle',
      content: { fill: '#3b82f6', stroke: '#1e40af' },
      position: { x: 150, y: 150, width: 100, height: 60 },
    };
    onElementAdd(rectElement);
  };

  const addCircle = () => {
    const circleElement = {
      type: 'circle',
      content: { fill: '#10b981', stroke: '#059669' },
      position: { x: 200, y: 100, width: 80, height: 80 },
    };
    onElementAdd(circleElement);
  };

  const addCharacter = (characterType: string = 'business') => {
    const characterElement = {
      type: 'character',
      content: { characterType, pose: 'default' },
      position: { x: 250, y: 200, width: 60, height: 120 },
    };
    onElementAdd(characterElement);
  };

  const deleteSelectedElement = () => {
    if (selectedObject && selectedObject.id && fabricCanvasRef.current) {
      fabricCanvasRef.current.remove(selectedObject);
      onElementDelete(selectedObject.id);
      setSelectedObject(null);
      saveCanvasState();
    }
  };

  const copySelectedElement = () => {
    if (selectedObject && fabricCanvasRef.current) {
      selectedObject.clone().then((cloned: FabricObjectWithId) => {
        cloned.set({
          left: (cloned.left || 0) + 20,
          top: (cloned.top || 0) + 20,
        });
        
        // Generate new ID for the cloned element
        const newElementData = {
          type: cloned.elementType || 'rectangle',
          content: (selectedObject as any).toObject(),
          position: {
            x: cloned.left || 0,
            y: cloned.top || 0,
            width: cloned.width || 100,
            height: cloned.height || 100,
          }
        };
        
        onElementAdd(newElementData);
      });
    }
  };

  const moveElementLayer = (direction: 'up' | 'down') => {
    if (selectedObject && fabricCanvasRef.current) {
      if (direction === 'up') {
        fabricCanvasRef.current.bringObjectForward(selectedObject);
      } else {
        fabricCanvasRef.current.sendObjectBackwards(selectedObject);
      }
      fabricCanvasRef.current.renderAll();
      saveCanvasState();
    }
  };

  const toggleElementLock = () => {
    if (selectedObject) {
      const isLocked = selectedObject.lockMovementX || false;
      selectedObject.set({
        lockMovementX: !isLocked,
        lockMovementY: !isLocked,
        lockScalingX: !isLocked,
        lockScalingY: !isLocked,
        lockRotation: !isLocked,
        selectable: isLocked, // If it was locked, make it selectable again
      });
      fabricCanvasRef.current?.renderAll();
    }
  };

  if (!slideId) {
    return (
      <div 
        className="w-full h-full flex items-center justify-center bg-muted/30 rounded-lg"
        data-testid="slide-canvas-empty"
      >
        <div className="text-center text-muted-foreground">
          <h3 className="text-lg mb-2">No slide selected</h3>
          <p className="text-sm">Select a slide from the timeline to start editing</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col" data-testid="slide-canvas">
      {/* Canvas Controls */}
      {selectedObject && (
        <Card className="mb-4 p-3">
          <div className="flex items-center gap-2">
            <Badge variant="outline">
              {selectedObject.elementType || 'Object'} Selected
            </Badge>
            
            <div className="flex items-center gap-1 ml-4">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={copySelectedElement}
                data-testid="button-copy-element"
              >
                <Copy className="h-4 w-4" />
              </Button>
              
              <Button 
                variant="ghost" 
                size="sm"
                onClick={deleteSelectedElement}
                data-testid="button-delete-element"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => moveElementLayer('up')}
                data-testid="button-move-layer-up"
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => moveElementLayer('down')}
                data-testid="button-move-layer-down"
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
              
              <Button 
                variant="ghost" 
                size="sm"
                onClick={toggleElementLock}
                data-testid="button-toggle-lock"
              >
                {selectedObject.lockMovementX ? 
                  <Unlock className="h-4 w-4" /> : 
                  <Lock className="h-4 w-4" />
                }
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Canvas Container */}
      <div className="flex-1 flex items-center justify-center bg-muted/30 rounded-lg p-4">
        <div 
          className="relative shadow-lg rounded-lg overflow-hidden"
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'center center',
          }}
        >
          <canvas
            ref={canvasRef}
            width={720}
            height={405}
            className="border border-gray-300 bg-white"
            data-testid="fabric-canvas"
          />
        </div>
      </div>

      {/* Quick Add Buttons */}
      <div className="mt-4 flex items-center gap-2">
        <Button 
          variant="outline" 
          size="sm"
          onClick={addText}
          data-testid="button-add-text-quick"
        >
          Add Text
        </Button>
        <Button 
          variant="outline" 
          size="sm"
          onClick={addRectangle}
          data-testid="button-add-rectangle-quick"
        >
          Add Shape
        </Button>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => addCharacter()}
          data-testid="button-add-character-quick"
        >
          Add Character
        </Button>
      </div>
    </div>
  );
}

// Export additional utility functions
export type { FabricObjectWithId };