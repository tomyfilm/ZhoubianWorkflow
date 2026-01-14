

export type NodeType = 'expander' | 'script' | 'storyboard' | 'dialogue' | 'scene' | 'character' | 'image' | 'upload' | 'text-control' | 'style-control' | 'video' | 'prompt-lib' | 'director' | 'lens-control' | 'analysis' | 'vehicle-rig' | 'style-ref' | 'element-gen';

export interface StoryboardItem {
  scene: number;
  shot: number;
  description: string;
  camera: string; // e.g., "Close-up", "Wide", "Tracking"
  audio: string;
  isDone?: boolean; // Status marker
}

export interface DialogueItem {
  character: string;
  line: string;
  emotion?: string;
}

export interface SceneDetail {
  location: string;
  time: string;
  atmosphere: string;
}

export interface CharacterDetail {
  name: string;
  appearance: string;
  clothing: string;
  personality: string;
}

export interface ImageNodeData {
  imageUrl?: string;
  snapshotUrl?: string; // Cached image for comparison/restore
  prompt?: string;
  angle?: number; // 0-360 for characters
  shotScale?: number; // 0=Full, 1=3/4, 2=Half, 3=Chest, 4=Head, 5=Macro
  viewMode?: 'front' | 'left' | 'right' | 'back' | 'high' | 'low'; // Specific views for scenes
  sourceType?: 'scene' | 'character'; 
  selectedModel?: string;
}

export interface VideoNodeData {
  previewImageUrl?: string; // The generated still frame
  videoUrl?: string;
  prompt?: string;
  dialogueText?: string; // New: Specific dialogue for this shot
  
  // Settings
  selectedModel?: string;
  aspectRatio?: '16:9' | '9:16' | '1:1' | '2.39:1';
  resolution?: '720p' | '1080p';
  
  // New Control
  emotionPrompt?: string; // Character psychology/expression control
  mainCharName?: string; // Explicit name binding for Main Character Image
  supportCharName?: string; // Explicit name binding for Support Character Image

  // State
  isPreviewLoading?: boolean;
  isVideoLoading?: boolean;
  progress?: string; // e.g. "Generating Preview...", "Queueing Video..."
}

export interface DirectorTextLabel {
  id: string;
  x: number; // Percentage 0-100
  y: number; // Percentage 0-100
  text: string;
}

export interface DirectorNodeData {
  inputImageUrl?: string; // The clean image from upstream
  endFrameUrl?: string;   // End Frame (Optional)
  
  // Drawing Data
  sketchData?: string; // Base64 of the drawing canvas
  textLabels?: DirectorTextLabel[]; // Text annotations
  
  // Controls
  cameraPrompt?: string;
  supplementalPrompt?: string; // Context for the sketch (e.g. "Red arrow is camera path")
  dialogueText?: string; // New: Dialogue/Lines for the character to speak (Visual Only)
  focusMode?: 'fixed' | 'rack';
  focusPoint?: { x: number, y: number };
  focusEnd?: { x: number, y: number }; // For rack focus
  
  aspectRatio?: '16:9' | '9:16' | '1:1' | '2.39:1'; // New: Aspect Ratio control
  resolution?: '720p' | '1080p'; // New: Resolution control

  // Output
  generatedVideoUrl?: string;
  isProcessing?: boolean;
  progressStep?: string;
  interpretedPrompt?: string;
}

export interface LensNodeData {
  focalLength: string; // e.g. "35mm", "85mm"
  aperture: string; // e.g. "f/1.4", "f/8"
  lensCharacter: string; // e.g. "Anamorphic", "Vintage", "Sharp"
  cameraRig: string; // e.g. "Handheld", "Steadicam", "Drone"
  filmStock: string; // e.g. "Kodak Portra", "Clean Digital"
}

export interface AnalysisNodeData {
  inputImageUrl?: string;
  analysisResult?: string;
}

export interface VehicleRigNodeData {
  vehicleType: 'car' | 'bike' | 'aircraft';
  selectedCamPrompt?: string;
  selectedSeatPrompt?: string;
}

export interface StyleRefNodeData {
  mode: 'image' | 'text';
  inputImage?: string;
  inputText?: string;
  resultPrompt?: string;
  colorPalette?: { hex: string, name: string }[];
}

export interface ElementGenNodeData {
  prompt?: string;
  imageUrl?: string;
  selectedModel?: string;
  aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3';
  generationType?: 'prop' | 'environment' | 'texture' | 'element';
}

export interface NodeData {
  // Input specific
  inputText?: string;
  inputDuration?: string; // Duration in minutes
  selectedModel?: string;
  selectedLanguage?: string; // New field for Translation
  
  // Output specific
  scriptContent?: string;
  storyboardContent?: StoryboardItem[];
  dialogueContent?: DialogueItem[];
  
  // Analysis specific
  sceneDetail?: SceneDetail;
  characterDetail?: CharacterDetail;

  // Image specific
  imageData?: ImageNodeData;

  // Video specific
  videoData?: VideoNodeData;

  // Director specific
  directorData?: DirectorNodeData;
  
  // Lens specific
  lensData?: LensNodeData;
  
  // Shot Analysis specific
  analysisData?: AnalysisNodeData;
  
  // Vehicle Rig specific
  vehicleData?: VehicleRigNodeData;

  // Style Ref specific
  styleRefData?: StyleRefNodeData;

  // Element Gen specific
  elementData?: ElementGenNodeData;

  // Control specific
  uploadedImages?: string[];
  controlText?: string;
  stylePreference?: number; // 0-6 for Style Control Node
  
  // State
  isLoading?: boolean;
  error?: string;
  colorTag?: string; // 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'gray'
}

export interface Node {
  id: string;
  type: NodeType;
  x: number;
  y: number;
  width: number;
  height: number;
  data: NodeData;
  label: string;
  // UI State
  selected?: boolean;
  locked?: boolean;
}

export interface Connection {
  id: string;
  fromNodeId: string;
  fromPort: string; // 'script' | 'storyboard' | 'dialogue' | 'out' | 'analysis' | 'image' | 'ref' | 'control' | 'lens'
  toNodeId: string;
  toPort: string; // 'in' | 'control' | 'scene' | 'main' | 'support' | 'text' | 'end' | 'lens'
  selected?: boolean;
}

export interface DragState {
  type: 'node' | 'connection' | 'box' | 'pan' | 'none';
  // Node Drag
  nodeIds?: string[]; // IDs of all dragging nodes
  startX: number;
  startY: number;
  initialPositions?: { [id: string]: { x: number; y: number } };
  // Connection Drag
  fromNodeId?: string;
  fromPort?: string;
  isInput?: boolean; // NEW: Tracks if the drag started from an input port
  tempX?: number;
  tempY?: number;
  // Box Select
  boxStartX?: number;
  boxStartY?: number;
  currX?: number;
  currY?: number;
}

export interface CanvasTransform {
  x: number;
  y: number;
  scale: number;
}

export interface ContextMenuState {
  x: number;
  y: number;
  fromNodeId: string;
  fromPort: string;
}