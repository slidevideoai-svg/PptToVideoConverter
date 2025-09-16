import { useCurrentFrame } from "@remotion/core";

interface ShapeElementProps {
  element: any;
  style: any;
  frame: number;
}

export const ShapeElement: React.FC<ShapeElementProps> = ({ element, style, frame }) => {
  const currentFrame = useCurrentFrame();
  
  const content = element.content || {};
  const shapeType = content.shapeType || "rectangle";
  
  // Combine styles
  const combinedStyle = {
    ...style,
    position: "absolute" as const,
    left: style.x || 0,
    top: style.y || 0,
    width: style.width || 100,
    height: style.height || 100,
    transform: `
      rotate(${style.rotation || 0}deg)
      scale(${style.scaleX || 1}, ${style.scaleY || 1})
    `,
    opacity: style.opacity || 1,
  };
  
  // Render different shapes
  const renderShape = () => {
    const fillColor = style.fill || "#000000";
    const strokeColor = style.stroke || "transparent";
    const strokeWidth = style.strokeWidth || 0;
    
    switch (shapeType) {
      case "circle":
        return (
          <svg
            width={combinedStyle.width}
            height={combinedStyle.height}
            style={{ position: "absolute" }}
          >
            <circle
              cx={combinedStyle.width / 2}
              cy={combinedStyle.height / 2}
              r={Math.min(combinedStyle.width, combinedStyle.height) / 2 - strokeWidth}
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
            />
          </svg>
        );
        
      case "polygon":
        const points = content.points || [];
        const pointsString = points
          .map((p: any) => `${p.x * combinedStyle.width},${p.y * combinedStyle.height}`)
          .join(" ");
        
        return (
          <svg
            width={combinedStyle.width}
            height={combinedStyle.height}
            style={{ position: "absolute" }}
          >
            <polygon
              points={pointsString}
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
            />
          </svg>
        );
        
      case "triangle":
        return (
          <svg
            width={combinedStyle.width}
            height={combinedStyle.height}
            style={{ position: "absolute" }}
          >
            <polygon
              points={`${combinedStyle.width / 2},${strokeWidth} ${combinedStyle.width - strokeWidth},${combinedStyle.height - strokeWidth} ${strokeWidth},${combinedStyle.height - strokeWidth}`}
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
            />
          </svg>
        );
        
      case "rectangle":
      default:
        return (
          <div
            style={{
              width: "100%",
              height: "100%",
              backgroundColor: fillColor,
              border: strokeWidth ? `${strokeWidth}px solid ${strokeColor}` : "none",
              borderRadius: content.cornerRadius || 0,
            }}
          />
        );
    }
  };
  
  return (
    <div style={combinedStyle}>
      {renderShape()}
    </div>
  );
};