export type Motion =
  | "idle"
  | "wave"
  | "nod"
  | "shake_head"
  | "tilt_head"
  | "happy_jump"
  | "shy"
  | "surprised";
export type Expression =
  "neutral" | "smile" | "happy" | "shy" | "sad" | "surprised" | "thinking";
export type State =
  | "IDLE"
  | "LISTENING"
  | "THINKING"
  | "SPEAKING"
  | "HAPPY"
  | "SHY"
  | "SAD"
  | "SURPRISED";

// Implement with a Cubism model once layered artwork and motion files are available.
export interface CharacterDriver {
  play(motion: Motion): void;
  express(face: Expression): void;
  look(x: number, y: number): void;
  setMouth(open: number): void;
  destroy(): void;
}
