export const applyLayerEffects = (layer: any): string => {
  const filters: string[] = [];
  
  if (layer.blur) {
    filters.push(`blur(${layer.blur}px)`);
  }
  
  if (layer.brightness !== undefined && layer.brightness !== 1) {
    filters.push(`brightness(${layer.brightness})`);
  }
  
  if (layer.contrast !== undefined && layer.contrast !== 1) {
    filters.push(`contrast(${layer.contrast})`);
  }
  
  if (layer.grayscale) {
    filters.push(`grayscale(${layer.grayscale})`);
  }
  
  if (layer.hueRotate) {
    filters.push(`hue-rotate(${layer.hueRotate}deg)`);
  }
  
  if (layer.invert) {
    filters.push(`invert(${layer.invert})`);
  }
  
  if (layer.saturate !== undefined && layer.saturate !== 1) {
    filters.push(`saturate(${layer.saturate})`);
  }
  
  if (layer.sepia) {
    filters.push(`sepia(${layer.sepia})`);
  }
  
  if (layer.dropShadow) {
    const shadow = layer.dropShadow;
    filters.push(
      `drop-shadow(${shadow.x || 0}px ${shadow.y || 0}px ${shadow.blur || 0}px ${shadow.color || "rgba(0,0,0,0.5)"})`
    );
  }
  
  return filters.join(" ");
};

export const applyElementEffects = (element: any, frame: number): string => {
  const filters: string[] = [];
  const effects = element.effects || {};
  
  // Glow effect
  if (effects.glow) {
    filters.push(`drop-shadow(0 0 ${effects.glow.intensity || 10}px ${effects.glow.color || "#fff"})`);
  }
  
  // Motion blur (simulated)
  if (effects.motionBlur && element.velocity) {
    const blurAmount = Math.abs(element.velocity.x) + Math.abs(element.velocity.y);
    if (blurAmount > 0) {
      filters.push(`blur(${Math.min(blurAmount / 10, 5)}px)`);
    }
  }
  
  // Pulse effect
  if (effects.pulse) {
    const pulsePhase = (frame * effects.pulse.speed || 1) % 100;
    const pulseScale = 1 + Math.sin((pulsePhase / 100) * Math.PI * 2) * (effects.pulse.intensity || 0.1);
    return `${filters.join(" ")} scale(${pulseScale})`;
  }
  
  return filters.join(" ");
};