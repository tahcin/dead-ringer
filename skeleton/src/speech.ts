import type { CaptionEvent, CaptionListener, SpeakOptions } from "./types.ts";

/**
 * Speech synthesis adapter.
 * Gracefully handles missing browser APIs.
 */
export interface Speaker {
  /** Speak text with optional options. Always emits caption events. */
  speak(text: string, options?: SpeakOptions): void;
  
  /** Cancel any ongoing speech. */
  cancel(): void;
  
  /** List available voices (empty array if speechSynthesis is unavailable). */
  listVoices(): SpeechSynthesisVoice[];
  
  /** Add a listener for caption events (start/end). */
  onCaption(listener: CaptionListener): () => void;
}

/**
 * Create a speaker instance.
 */
export function createSpeaker(): Speaker {
  // Check for speech synthesis support
  const hasSpeech = typeof window !== "undefined" && 
                    window.speechSynthesis !== undefined;
  
  const captionListeners = new Set<CaptionListener>();
  
  // Current utterance, if any
  let currentUtterance: SpeechSynthesisUtterance | null = null;
  
  function emitCaption(event: CaptionEvent): void {
    for (const listener of captionListeners) {
      try {
        listener(event);
      } catch {
        // Ignore listener errors
      }
    }
  }
  
  function selectVoice(
    voices: SpeechSynthesisVoice[],
    options?: SpeakOptions
  ): SpeechSynthesisVoice | null {
    if (!voices.length) return null;
    
    // If explicit voice name is provided, use it
    if (options?.voiceName) {
      const voice = voices.find(v => v.name === options.voiceName);
      if (voice) return voice;
    }
    
    // Filter by voice hint if provided
    let candidates = voices;
    if (options?.voiceHint) {
      const hint = options.voiceHint.toLowerCase();
      candidates = voices.filter(v => {
        const name = v.name.toLowerCase();
        const lang = v.lang.toLowerCase();
        
        // Prefer English voices
        if (!lang.startsWith("en")) return false;
        
        // Look for gender hints in voice name
        if (hint === "female") {
          return name.includes("female") || name.includes("woman") || 
                 name.includes("samantha") || name.includes("karen");
        }
        if (hint === "male") {
          return name.includes("male") || name.includes("man") || 
                 name.includes("alex") || name.includes("daniel");
        }
        return true;
      });
      
      // If no candidates match the hint, fall back to all voices
      if (candidates.length === 0) {
        candidates = voices.filter(v => v.lang.toLowerCase().startsWith("en"));
      }
    } else {
      // Default: prefer English voices
      candidates = voices.filter(v => v.lang.toLowerCase().startsWith("en"));
    }
    
    // Return first available candidate
    return candidates[0] || voices[0] || null;
  }
  
  function applyMoodAdjustments(
    utterance: SpeechSynthesisUtterance,
    mood?: SpeakOptions["mood"]
  ): void {
    if (!mood) return;
    
    // Base adjustments
    switch (mood) {
      case "calm":
        utterance.rate = (utterance.rate || 1.0) * 0.9;
        utterance.pitch = (utterance.pitch || 1.0) * 0.95;
        break;
      case "warm":
        utterance.rate = (utterance.rate || 1.0) * 1.0;
        utterance.pitch = (utterance.pitch || 1.0) * 1.05;
        break;
      case "urgent":
        utterance.rate = (utterance.rate || 1.0) * 1.2;
        utterance.pitch = (utterance.pitch || 1.0) * 1.1;
        break;
      case "stern":
        utterance.rate = (utterance.rate || 1.0) * 0.85;
        utterance.pitch = (utterance.pitch || 1.0) * 0.9;
        break;
      case "crying":
        utterance.rate = (utterance.rate || 1.0) * 0.8;
        utterance.pitch = (utterance.pitch || 1.0) * 1.15;
        break;
    }
  }
  
  return {
    speak(text: string, options?: SpeakOptions): void {
      // Always emit caption start event
      emitCaption({ type: "start", text });
      
      if (!hasSpeech) {
        // No speech API available; just emit end event after a microtask
        queueMicrotask(() => {
          emitCaption({ type: "end", text });
        });
        return;
      }
      
      // Cancel any ongoing speech
      if (currentUtterance) {
        window.speechSynthesis.cancel();
        currentUtterance = null;
      }
      
      const utterance = new SpeechSynthesisUtterance(text);
      currentUtterance = utterance;
      
      // Set rate
      if (options?.rate !== undefined) {
        utterance.rate = options.rate;
      }
      
      // Select voice
      const voices = window.speechSynthesis.getVoices();
      const voice = selectVoice(voices, options);
      if (voice) {
        utterance.voice = voice;
      }
      
      // Apply mood adjustments
      applyMoodAdjustments(utterance, options?.mood);
      
      // Set up event handlers
      utterance.onend = () => {
        emitCaption({ type: "end", text });
        currentUtterance = null;
      };
      
      utterance.onerror = () => {
        emitCaption({ type: "end", text });
        currentUtterance = null;
      };
      
      // Start speaking
      window.speechSynthesis.speak(utterance);
    },
    
    cancel(): void {
      if (!hasSpeech) return;
      
      if (currentUtterance) {
        window.speechSynthesis.cancel();
        // Note: onend won't fire for cancelled speech, so we emit end manually
        emitCaption({ type: "end", text: "" });
        currentUtterance = null;
      }
    },
    
    listVoices(): SpeechSynthesisVoice[] {
      if (!hasSpeech) return [];
      return window.speechSynthesis.getVoices();
    },
    
    onCaption(listener: CaptionListener): () => void {
      captionListeners.add(listener);
      return () => {
        captionListeners.delete(listener);
      };
    },
  };
}