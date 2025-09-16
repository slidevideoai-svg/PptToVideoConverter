import { gsap } from 'gsap';

export interface AnimationPreset {
  id: string;
  name: string;
  category: 'entrance' | 'exit' | 'emphasis' | 'motion';
  description: string;
  icon: string;
  defaultDuration: number;
  defaultDelay: number;
  defaultEasing: string;
  supportsDirection?: boolean;
  directions?: ('left' | 'right' | 'top' | 'bottom' | 'center')[];
  isTextSpecific?: boolean;
  previewConfig: {
    fromVars: Record<string, any>;
    toVars: Record<string, any>;
    timeline?: (element: Element, config: AnimationConfig) => gsap.core.Timeline;
  };
}

export interface AnimationConfig {
  duration: number;
  delay: number;
  easing: string;
  direction?: string;
  repeat?: number;
  yoyo?: boolean;
  stagger?: number;
  customProps?: Record<string, any>;
}

export interface AppliedAnimation {
  presetId: string;
  config: AnimationConfig;
  elementId: string;
  startFrame: number;
  endFrame: number;
}

// GSAP Easing Options
export const EASING_OPTIONS = [
  { value: 'none', label: 'Linear', gsap: 'none' },
  { value: 'power1.in', label: 'Ease In', gsap: 'power1.in' },
  { value: 'power1.out', label: 'Ease Out', gsap: 'power1.out' },
  { value: 'power1.inOut', label: 'Ease In Out', gsap: 'power1.inOut' },
  { value: 'power2.in', label: 'Strong In', gsap: 'power2.in' },
  { value: 'power2.out', label: 'Strong Out', gsap: 'power2.out' },
  { value: 'power2.inOut', label: 'Strong In Out', gsap: 'power2.inOut' },
  { value: 'back.in', label: 'Back In', gsap: 'back.in' },
  { value: 'back.out', label: 'Back Out', gsap: 'back.out' },
  { value: 'back.inOut', label: 'Back In Out', gsap: 'back.inOut' },
  { value: 'bounce.in', label: 'Bounce In', gsap: 'bounce.in' },
  { value: 'bounce.out', label: 'Bounce Out', gsap: 'bounce.out' },
  { value: 'bounce.inOut', label: 'Bounce In Out', gsap: 'bounce.inOut' },
  { value: 'elastic.in', label: 'Elastic In', gsap: 'elastic.in' },
  { value: 'elastic.out', label: 'Elastic Out', gsap: 'elastic.out' },
  { value: 'elastic.inOut', label: 'Elastic In Out', gsap: 'elastic.inOut' },
];

// Comprehensive Animation Presets Library
export const ANIMATION_PRESETS: AnimationPreset[] = [
  // ===== ENTRANCE ANIMATIONS =====
  {
    id: 'fade-in',
    name: 'Fade In',
    category: 'entrance',
    description: 'Gradually appears from transparent to opaque',
    icon: '🌅',
    defaultDuration: 1.0,
    defaultDelay: 0,
    defaultEasing: 'power1.out',
    isTextSpecific: false,
    previewConfig: {
      fromVars: { opacity: 0 },
      toVars: { opacity: 1 }
    }
  },
  {
    id: 'slide-in-left',
    name: 'Slide In Left',
    category: 'entrance',
    description: 'Slides in from the left side',
    icon: '⬅️',
    defaultDuration: 0.8,
    defaultDelay: 0,
    defaultEasing: 'power2.out',
    supportsDirection: true,
    directions: ['left', 'right', 'top', 'bottom'],
    previewConfig: {
      fromVars: { x: -100, opacity: 0 },
      toVars: { x: 0, opacity: 1 }
    }
  },
  {
    id: 'slide-in-right',
    name: 'Slide In Right',
    category: 'entrance',
    description: 'Slides in from the right side',
    icon: '➡️',
    defaultDuration: 0.8,
    defaultDelay: 0,
    defaultEasing: 'power2.out',
    supportsDirection: true,
    directions: ['left', 'right', 'top', 'bottom'],
    previewConfig: {
      fromVars: { x: 100, opacity: 0 },
      toVars: { x: 0, opacity: 1 }
    }
  },
  {
    id: 'slide-in-top',
    name: 'Slide In Top',
    category: 'entrance',
    description: 'Slides in from the top',
    icon: '⬆️',
    defaultDuration: 0.8,
    defaultDelay: 0,
    defaultEasing: 'power2.out',
    supportsDirection: true,
    directions: ['left', 'right', 'top', 'bottom'],
    previewConfig: {
      fromVars: { y: -100, opacity: 0 },
      toVars: { y: 0, opacity: 1 }
    }
  },
  {
    id: 'slide-in-bottom',
    name: 'Slide In Bottom',
    category: 'entrance',
    description: 'Slides in from the bottom',
    icon: '⬇️',
    defaultDuration: 0.8,
    defaultDelay: 0,
    defaultEasing: 'power2.out',
    supportsDirection: true,
    directions: ['left', 'right', 'top', 'bottom'],
    previewConfig: {
      fromVars: { y: 100, opacity: 0 },
      toVars: { y: 0, opacity: 1 }
    }
  },
  {
    id: 'scale-in',
    name: 'Scale In',
    category: 'entrance',
    description: 'Scales up from zero to full size',
    icon: '🔍',
    defaultDuration: 0.6,
    defaultDelay: 0,
    defaultEasing: 'back.out',
    previewConfig: {
      fromVars: { scale: 0, opacity: 0 },
      toVars: { scale: 1, opacity: 1 }
    }
  },
  {
    id: 'bounce-in',
    name: 'Bounce In',
    category: 'entrance',
    description: 'Bounces in with elastic effect',
    icon: '⚾',
    defaultDuration: 1.2,
    defaultDelay: 0,
    defaultEasing: 'bounce.out',
    previewConfig: {
      fromVars: { scale: 0, opacity: 0 },
      toVars: { scale: 1, opacity: 1 }
    }
  },
  {
    id: 'rotation-in',
    name: 'Rotation In',
    category: 'entrance',
    description: 'Rotates while fading in',
    icon: '🌀',
    defaultDuration: 1.0,
    defaultDelay: 0,
    defaultEasing: 'power2.out',
    previewConfig: {
      fromVars: { rotation: -180, scale: 0.5, opacity: 0 },
      toVars: { rotation: 0, scale: 1, opacity: 1 }
    }
  },
  {
    id: 'typewriter',
    name: 'Typewriter',
    category: 'entrance',
    description: 'Types text character by character',
    icon: '⌨️',
    defaultDuration: 2.0,
    defaultDelay: 0,
    defaultEasing: 'none',
    isTextSpecific: true,
    previewConfig: {
      fromVars: {},
      toVars: {},
      timeline: (element: Element, config: AnimationConfig) => {
        const tl = gsap.timeline();
        const textElement = element as HTMLElement;
        const originalText = textElement.textContent || '';
        
        // Clear text initially
        textElement.textContent = '';
        textElement.style.opacity = '1';
        
        // Add cursor effect
        const cursor = document.createElement('span');
        cursor.textContent = '|';
        cursor.style.animation = 'blink 1s infinite';
        textElement.appendChild(cursor);
        
        // Type each character
        for (let i = 0; i < originalText.length; i++) {
          tl.call(() => {
            textElement.textContent = originalText.substring(0, i + 1);
            textElement.appendChild(cursor);
          }, [], i * (config.duration / originalText.length));
        }
        
        // Remove cursor at the end
        tl.call(() => {
          cursor.remove();
        }, [], config.duration);
        
        return tl;
      }
    }
  },
  {
    id: 'text-reveal-wipe',
    name: 'Text Reveal Wipe',
    category: 'entrance',
    description: 'Reveals text with a wiping motion',
    icon: '🎭',
    defaultDuration: 1.2,
    defaultDelay: 0,
    defaultEasing: 'power2.inOut',
    isTextSpecific: true,
    previewConfig: {
      fromVars: { clipPath: 'inset(0 100% 0 0)' },
      toVars: { clipPath: 'inset(0 0% 0 0)' }
    }
  },

  // ===== EXIT ANIMATIONS =====
  {
    id: 'fade-out',
    name: 'Fade Out',
    category: 'exit',
    description: 'Gradually disappears from opaque to transparent',
    icon: '🌇',
    defaultDuration: 1.0,
    defaultDelay: 0,
    defaultEasing: 'power1.in',
    previewConfig: {
      fromVars: { opacity: 1 },
      toVars: { opacity: 0 }
    }
  },
  {
    id: 'slide-out-left',
    name: 'Slide Out Left',
    category: 'exit',
    description: 'Slides out to the left side',
    icon: '⬅️',
    defaultDuration: 0.8,
    defaultDelay: 0,
    defaultEasing: 'power2.in',
    supportsDirection: true,
    directions: ['left', 'right', 'top', 'bottom'],
    previewConfig: {
      fromVars: { x: 0, opacity: 1 },
      toVars: { x: -100, opacity: 0 }
    }
  },
  {
    id: 'slide-out-right',
    name: 'Slide Out Right',
    category: 'exit',
    description: 'Slides out to the right side',
    icon: '➡️',
    defaultDuration: 0.8,
    defaultDelay: 0,
    defaultEasing: 'power2.in',
    supportsDirection: true,
    directions: ['left', 'right', 'top', 'bottom'],
    previewConfig: {
      fromVars: { x: 0, opacity: 1 },
      toVars: { x: 100, opacity: 0 }
    }
  },
  {
    id: 'scale-out',
    name: 'Scale Out',
    category: 'exit',
    description: 'Scales down to zero',
    icon: '🔍',
    defaultDuration: 0.6,
    defaultDelay: 0,
    defaultEasing: 'back.in',
    previewConfig: {
      fromVars: { scale: 1, opacity: 1 },
      toVars: { scale: 0, opacity: 0 }
    }
  },

  // ===== EMPHASIS ANIMATIONS =====
  {
    id: 'pulse',
    name: 'Pulse',
    category: 'emphasis',
    description: 'Pulses to draw attention',
    icon: '💓',
    defaultDuration: 0.6,
    defaultDelay: 0,
    defaultEasing: 'power2.inOut',
    previewConfig: {
      fromVars: { scale: 1 },
      toVars: { scale: 1.1, yoyo: true, repeat: 1 }
    }
  },
  {
    id: 'shake',
    name: 'Shake',
    category: 'emphasis',
    description: 'Shakes horizontally for emphasis',
    icon: '📳',
    defaultDuration: 0.8,
    defaultDelay: 0,
    defaultEasing: 'power2.inOut',
    previewConfig: {
      fromVars: { x: 0 },
      toVars: { x: '+=10', yoyo: true, repeat: 3 }
    }
  },
  {
    id: 'glow',
    name: 'Glow',
    category: 'emphasis',
    description: 'Adds a glowing effect',
    icon: '✨',
    defaultDuration: 1.0,
    defaultDelay: 0,
    defaultEasing: 'power2.inOut',
    previewConfig: {
      fromVars: { filter: 'drop-shadow(0 0 0px rgba(255,255,255,0))' },
      toVars: { filter: 'drop-shadow(0 0 10px rgba(255,255,255,0.8))', yoyo: true, repeat: 1 }
    }
  },

  // ===== MOTION ANIMATIONS =====
  {
    id: 'float',
    name: 'Float',
    category: 'motion',
    description: 'Gentle floating motion',
    icon: '🎈',
    defaultDuration: 2.0,
    defaultDelay: 0,
    defaultEasing: 'power1.inOut',
    previewConfig: {
      fromVars: { y: 0 },
      toVars: { y: -10, yoyo: true, repeat: -1 }
    }
  },
  {
    id: 'rotate-continuous',
    name: 'Rotate Continuous',
    category: 'motion',
    description: 'Continuous rotation',
    icon: '🌪️',
    defaultDuration: 3.0,
    defaultDelay: 0,
    defaultEasing: 'none',
    previewConfig: {
      fromVars: { rotation: 0 },
      toVars: { rotation: 360, repeat: -1 }
    }
  },
  {
    id: 'swing',
    name: 'Swing',
    category: 'motion',
    description: 'Pendulum-like swinging motion',
    icon: '🎢',
    defaultDuration: 1.5,
    defaultDelay: 0,
    defaultEasing: 'power2.inOut',
    previewConfig: {
      fromVars: { rotation: 0, transformOrigin: 'top center' },
      toVars: { rotation: 15, yoyo: true, repeat: -1 }
    }
  }
];

// Animation utility functions
export class TextAnimationEngine {
  private static activeAnimations = new Map<string, gsap.core.Timeline>();
  private static performanceMode = false;
  private static maxConcurrentAnimations = 5;

  static getPresetById(id: string): AnimationPreset | undefined {
    return ANIMATION_PRESETS.find(preset => preset.id === id);
  }

  static getPresetsByCategory(category: string): AnimationPreset[] {
    return ANIMATION_PRESETS.filter(preset => preset.category === category);
  }

  static createAnimation(
    element: Element,
    presetId: string,
    config: AnimationConfig
  ): gsap.core.Timeline {
    const preset = this.getPresetById(presetId);
    if (!preset) {
      throw new Error(`Animation preset with id "${presetId}" not found`);
    }

    const timeline = gsap.timeline({
      delay: config.delay,
      repeat: config.repeat || 0,
      yoyo: config.yoyo || false,
    });

    // Handle custom timeline animations (like typewriter)
    if (preset.previewConfig.timeline) {
      const customTimeline = preset.previewConfig.timeline(element, config);
      timeline.add(customTimeline);
      return timeline;
    }

    // Handle direction-based animations
    let fromVars = { ...preset.previewConfig.fromVars };
    let toVars = { ...preset.previewConfig.toVars };

    if (preset.supportsDirection && config.direction) {
      const directionVars = this.getDirectionVars(config.direction);
      fromVars = { ...fromVars, ...directionVars.from };
      toVars = { ...toVars, ...directionVars.to };
    }

    // Apply animation
    gsap.set(element, fromVars);
    timeline.to(element, {
      duration: config.duration,
      ease: config.easing,
      ...toVars,
      ...config.customProps
    });

    return timeline;
  }

  static previewAnimation(
    element: Element,
    presetId: string,
    config: AnimationConfig
  ): gsap.core.Timeline {
    // Stop any existing animation for this element
    const elementId = (element as any).id || element.getAttribute('data-element-id');
    if (elementId) {
      this.stopAnimation(elementId);
    }

    // Performance check: limit concurrent animations
    if (this.activeAnimations.size >= this.maxConcurrentAnimations) {
      const oldestAnimation = this.activeAnimations.entries().next().value;
      if (oldestAnimation) {
        this.stopAnimation(oldestAnimation[0]);
      }
    }

    const timeline = this.createAnimation(element, presetId, config);
    
    // Apply performance optimizations
    if (this.performanceMode) {
      timeline.timeScale(1.5); // Speed up for performance
    }
    
    if (elementId) {
      this.activeAnimations.set(elementId, timeline);
    }

    return timeline;
  }

  static setPerformanceMode(enabled: boolean): void {
    this.performanceMode = enabled;
  }

  static setMaxConcurrentAnimations(max: number): void {
    this.maxConcurrentAnimations = Math.max(1, max);
  }

  static getActiveAnimationCount(): number {
    return this.activeAnimations.size;
  }

  static stopAnimation(elementId: string): void {
    const animation = this.activeAnimations.get(elementId);
    if (animation) {
      animation.kill();
      this.activeAnimations.delete(elementId);
    }
  }

  static stopAllAnimations(): void {
    this.activeAnimations.forEach(animation => animation.kill());
    this.activeAnimations.clear();
  }

  private static getDirectionVars(direction: string) {
    const distance = 100;
    switch (direction) {
      case 'left':
        return { from: { x: -distance }, to: { x: 0 } };
      case 'right':
        return { from: { x: distance }, to: { x: 0 } };
      case 'top':
        return { from: { y: -distance }, to: { y: 0 } };
      case 'bottom':
        return { from: { y: distance }, to: { y: 0 } };
      default:
        return { from: {}, to: {} };
    }
  }

  static convertConfigToKeyframes(
    elementId: string,
    presetId: string,
    config: AnimationConfig,
    startFrame: number,
    fps: number = 30
  ): Array<{
    frame: number;
    property: string;
    value: any;
    easing: string;
  }> {
    const preset = this.getPresetById(presetId);
    if (!preset) return [];

    const keyframes: Array<{
      frame: number;
      property: string;
      value: any;
      easing: string;
    }> = [];

    const durationInFrames = Math.round(config.duration * fps);
    const endFrame = startFrame + durationInFrames;

    // Convert GSAP animation to keyframes
    let fromVars = { ...preset.previewConfig.fromVars };
    let toVars = { ...preset.previewConfig.toVars };

    if (preset.supportsDirection && config.direction) {
      const directionVars = this.getDirectionVars(config.direction);
      fromVars = { ...fromVars, ...directionVars.from };
      toVars = { ...toVars, ...directionVars.to };
    }

    // Create start keyframes
    Object.entries(fromVars).forEach(([property, value]) => {
      keyframes.push({
        frame: startFrame,
        property,
        value,
        easing: config.easing
      });
    });

    // Create end keyframes
    Object.entries(toVars).forEach(([property, value]) => {
      keyframes.push({
        frame: endFrame,
        property,
        value,
        easing: config.easing
      });
    });

    return keyframes;
  }
}

// CSS for blink animation (to be added to global CSS)
export const ANIMATION_CSS = `
@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}
`;