import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createSpeaker } from "../src/speech.ts";
import type { CaptionEvent } from "../src/types.ts";

describe("speech.ts", () => {
  // Store original globals
  const originalSpeechSynthesis = global.window?.speechSynthesis;
  const originalSpeechSynthesisUtterance = global.SpeechSynthesisUtterance;
  
  beforeEach(() => {
    vi.resetAllMocks();
    
    // Clear any existing mocks
    if (global.window) {
      delete (global.window as any).speechSynthesis;
    }
    delete (global as any).SpeechSynthesisUtterance;
  });
  
  afterEach(() => {
    vi.restoreAllMocks();
    
    // Restore originals
    if (global.window && originalSpeechSynthesis) {
      (global.window as any).speechSynthesis = originalSpeechSynthesis;
    }
    if (originalSpeechSynthesisUtterance) {
      (global as any).SpeechSynthesisUtterance = originalSpeechSynthesisUtterance;
    }
  });
  
  it("has zero imports from engine, debrief, or validator (R-57)", () => {
    // Read the source file and check for imports
    const fs = require("fs");
    const path = require("path");
    const speechSource = fs.readFileSync(
      path.join(__dirname, "../src/speech.ts"),
      "utf-8"
    );
    
    expect(speechSource).not.toMatch(/from ["']\.\/engine["']/);
    expect(speechSource).not.toMatch(/from ["']\.\/debrief["']/);
    expect(speechSource).not.toMatch(/from ["']\.\/validator["']/);
  });
  
  describe("when speechSynthesis is available", () => {
    beforeEach(() => {
      // Create a minimal mock
      const mockVoices = [{ name: "Test Voice", lang: "en-US" }] as SpeechSynthesisVoice[];
      
      const mockSpeechSynthesis = {
        speak: vi.fn(),
        cancel: vi.fn(),
        getVoices: vi.fn(() => mockVoices),
        paused: false,
        pending: false,
        speaking: false,
        onvoiceschanged: null,
      };
      
      class MockSpeechSynthesisUtterance {
        text = "";
        voice: SpeechSynthesisVoice | null = null;
        rate = 1;
        pitch = 1;
        volume = 1;
        onend: (() => void) | null = null;
        onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;
        
        constructor(text: string) {
          this.text = text;
        }
      }
      
      if (!global.window) {
        (global as any).window = {};
      }
      (global.window as any).speechSynthesis = mockSpeechSynthesis;
      (global as any).SpeechSynthesisUtterance = MockSpeechSynthesisUtterance;
    });
    
    it("speak calls speechSynthesis.speak when available (R-52)", () => {
      const speaker = createSpeaker();
      speaker.speak("Hello world");
      
      const mockSynth = (global.window as any)?.speechSynthesis;
      expect(mockSynth?.speak).toHaveBeenCalledTimes(1);
      const utterance = mockSynth?.speak.mock.calls[0][0];
      expect(utterance?.text).toBe("Hello world");
    });
    
    it("listVoices returns available voices (R-55)", () => {
      const speaker = createSpeaker();
      const voices = speaker.listVoices();
      
      expect(voices).toHaveLength(1);
      expect(voices[0]?.name).toBe("Test Voice");
    });
    
    it("cancel calls speechSynthesis.cancel (R-56)", () => {
      const speaker = createSpeaker();
      
      // First speak to create a current utterance
      speaker.speak("Test");
      
      // Then cancel
      speaker.cancel();
      
      const mockSynth = (global.window as any)?.speechSynthesis;
      expect(mockSynth?.cancel).toHaveBeenCalledTimes(1);
    });
  });
  
  describe("when speechSynthesis is undefined", () => {
    beforeEach(() => {
      // Ensure speechSynthesis is undefined
      if (global.window) {
        delete (global.window as any).speechSynthesis;
      }
      delete (global as any).SpeechSynthesisUtterance;
    });
    
    it("speak emits caption events and does not throw (R-54)", async () => {
      const speaker = createSpeaker();
      const captions: CaptionEvent[] = [];
      speaker.onCaption((event) => captions.push(event));
      
      // Should not throw
      expect(() => speaker.speak("No speech")).not.toThrow();
      
      // Wait for microtask
      await new Promise((resolve) => setTimeout(resolve, 0));
      
      // Should have both events
      expect(captions).toHaveLength(2);
      expect(captions[0]).toEqual({ type: "start", text: "No speech" });
      expect(captions[1]).toEqual({ type: "end", text: "No speech" });
    });
    
    it("listVoices returns [] when speech is not available (R-55)", () => {
      const speaker = createSpeaker();
      expect(speaker.listVoices()).toEqual([]);
    });
    
    it("cancel does nothing and does not throw", () => {
      const speaker = createSpeaker();
      expect(() => speaker.cancel()).not.toThrow();
    });
  });
  
  describe("caption events", () => {
    beforeEach(() => {
      // Setup minimal speech synthesis
      const mockSpeechSynthesis = {
        speak: vi.fn(),
        cancel: vi.fn(),
        getVoices: vi.fn(() => []),
      };
      
      class MockSpeechSynthesisUtterance {
        text = "";
        onend: (() => void) | null = null;
        
        constructor(text: string) {
          this.text = text;
        }
      }
      
      if (!global.window) {
        (global as any).window = {};
      }
      (global.window as any).speechSynthesis = mockSpeechSynthesis;
      (global as any).SpeechSynthesisUtterance = MockSpeechSynthesisUtterance;
    });
    
    it("speak emits start and end caption events (R-53)", async () => {
      const speaker = createSpeaker();
      const captions: CaptionEvent[] = [];
      speaker.onCaption((event) => captions.push(event));
      
      // Mock the utterance's onend callback
      const mockSynth = (global.window as any).speechSynthesis;
      let onendCallback: (() => void) | null = null;
      
      mockSynth.speak.mockImplementation((utterance: any) => {
        onendCallback = utterance.onend;
      });
      
      speaker.speak("Test");
      
      // Should have start event
      expect(captions).toHaveLength(1);
      expect(captions[0]).toEqual({ type: "start", text: "Test" });
      
      // Trigger end callback
      (onendCallback as (() => void) | null)?.();
      
      // Should have end event
      expect(captions).toHaveLength(2);
      expect(captions[1]).toEqual({ type: "end", text: "Test" });
    });
  });
});