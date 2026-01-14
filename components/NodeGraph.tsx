
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Node, Connection, DragState, CanvasTransform, NodeData, ContextMenuState, StoryboardItem, NodeType } from '../types';
import ConnectionLine from './ConnectionLine';
import ExpanderNode from './nodes/ExpanderNode';
import ScriptNode from './nodes/ScriptNode';
import StoryboardNode from './nodes/StoryboardNode';
import DialogueNode from './nodes/DialogueNode';
import SceneNode from './nodes/SceneNode';
import CharacterNode from './nodes/CharacterNode';
import ImageNode from './nodes/ImageNode';
import UploadNode from './nodes/UploadNode';
import TextControlNode from './nodes/TextControlNode';
import StyleControlNode from './nodes/StyleControlNode';
import VideoNode from './nodes/VideoNode';
import PromptLibraryNode from './nodes/PromptLibraryNode';
import DirectorNode from './nodes/DirectorNode';
import LensNode from './nodes/LensNode';
import AnalysisNode from './nodes/AnalysisNode';
import VehicleRigNode from './nodes/VehicleRigNode';
import StyleRefNode from './nodes/StyleRefNode';
import ElementGenNode from './nodes/ElementGenNode';
import MiniMap from './MiniMap';
import { generateCreativeContent, analyzeScript, generateImage, updateDerivedContent, translateDialogue, translateLine, generateMultimodalPreview, generateVideo } from '../services/geminiService';

const INITIAL_NODES: Node[] = [
  { 
    id: 'node-1', 
    type: 'expander', 
    x: 100, 
    y: 200, 
    width: 350, 
    height: 400, 
    data: { 
        inputText: 'A lost astronaut finds an ancient library on Mars.',
        inputDuration: '1',
        selectedModel: 'gemini-2.5-flash'
    }, 
    label: 'Story Expander',
    selected: false,
    locked: false
  },
  { 
    id: 'node-2', 
    type: 'script', 
    x: 600, 
    y: 50, 
    width: 500, 
    height: 600, 
    data: {}, 
    label: 'Screenplay',
    selected: false,
    locked: false
  },
  { 
    id: 'node-3', 
    type: 'storyboard', 
    x: 1200, 
    y: 100, 
    width: 550, 
    height: 600, 
    data: {}, 
    label: 'Shot List',
    selected: false,
    locked: false
  },
  { 
    id: 'node-4', 
    type: 'dialogue', 
    x: 1200, 
    y: 750, 
    width: 400, 
    height: 350, 
    data: {
      selectedLanguage: 'Chinese (Simplified)'
    }, 
    label: 'Dialogue',
    selected: false,
    locked: false
  }
];

const INITIAL_CONNECTIONS: Connection[] = [
  { id: 'c1', fromNodeId: 'node-1', fromPort: 'script', toNodeId: 'node-2', toPort: 'in' },
  { id: 'c2', fromNodeId: 'node-1', fromPort: 'storyboard', toNodeId: 'node-3', toPort: 'in' },
  { id: 'c3', fromNodeId: 'node-1', fromPort: 'dialogue', toNodeId: 'node-4', toPort: 'in' },
];

const STYLE_PROMPTS = [
  "Rough hand-drawn concept sketch, pencil on paper, expressive lines, artistic draft, monochrome or muted colors.", 
  "Comic Book art, bold ink outlines, vibrant flat colors, graphic novel aesthetic, halftone patterns, distinct cel-shading.", 
  "2D Cartoon animation, flat color, clean vector lines, anime/manga aesthetic, vibrant, simplified details.", 
  "3D Cartoon character, Pixar/Disney style, soft volumetric lighting, cute proportions, smooth textures, subsurface scattering, rendered.", 
  "C4D Abstract Render, stylized 3D, plastic or clay materials, studio lighting, octane render, clean, avant-garde.", 
  "Super-Realistic 3D, Unreal Engine 5, cinematic lighting, highly detailed textures, raytracing, 8k, game cinematic look.", 
  "PHOTOREALISTIC, raw photography, 85mm lens, realistic skin texture, film grain, natural lighting, 8k, live action movie frame. NO CARTOON FEATURES." 
];

const ToolButton = ({ icon, label, onClick, colorClass }: { icon: React.ReactNode, label: string, onClick: () => void, colorClass: string }) => (
    <button 
        onClick={(e) => {
            e.stopPropagation();
            onClick();
        }} 
        className="w-full text-left text-xs font-bold text-gray-300 hover:text-white hover:bg-white/5 p-1.5 rounded-md transition-all flex items-center group border border-transparent hover:border-white/5"
    >
        <div className={`w-8 h-8 flex-none flex items-center justify-center rounded-md ${colorClass} mr-3 text-lg shadow-sm group-hover:scale-105 group-hover:shadow-md transition-all duration-200 border border-white/5`}>
            {icon}
        </div>
        <span className="tracking-wide opacity-90 group-hover:opacity-100">{label}</span>
    </button>
);

const NodeGraph: React.FC = () => {
  const [nodes, setNodes] = useState<Node[]>(INITIAL_NODES);
  const [connections, setConnections] = useState<Connection[]>(INITIAL_CONNECTIONS);
  const [transform, setTransform] = useState<CanvasTransform>({ x: 0, y: 0, scale: 1 });
  const [bgColor, setBgColor] = useState('#1e1e1e');
  const [showHelp, setShowHelp] = useState(false);
  
  // API Key Modal State
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);
  const [tempApiKey, setTempApiKey] = useState('');

  const [dragState, setDragState] = useState<DragState>({ type: 'none', startX: 0, startY: 0 });
  const [clipboard, setClipboard] = useState<{ nodes: Node[], connections: Connection[] } | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const hasPanMovedRef = useRef(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  const getMousePos = (e: MouseEvent | React.MouseEvent) => {
    return {
      x: (e.clientX - transform.x) / transform.scale,
      y: (e.clientY - transform.y) / transform.scale
    };
  };

  const generateId = () => Math.random().toString(36).substr(2, 9);

  const handleGenerate = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.data.inputText) return;
    updateNodeData(nodeId, { isLoading: true, error: undefined });
    try {
      const result = await generateCreativeContent(node.data.inputText, node.data.inputDuration || "5", node.data.selectedModel);
      updateNodeData(nodeId, { isLoading: false });
      propagateData(nodeId, result);
    } catch (err: any) {
      updateNodeData(nodeId, { isLoading: false, error: err.message || "Failed to generate content" });
    }
  };

  const handleElementGeneration = async (nodeId: string) => {
      const node = nodes.find(n => n.id === nodeId);
      if (!node || !node.data.elementData?.prompt) return;
      const { prompt, selectedModel, generationType, aspectRatio } = node.data.elementData;
      let finalPrompt = prompt;
      if (generationType === 'prop') {
          finalPrompt = `[TASK: ISOLATED ASSET GENERATION]\nSubject: ${prompt}\nStyle: High quality 3D render or detailed photography.\nBackground: Solid white background or transparent. Isolated.\nComposition: Center frame, full object visible.`;
      } else if (generationType === 'environment') {
          finalPrompt = `[TASK: ENVIRONMENT CONCEPT ART]\nLocation: ${prompt}\nStyle: Cinematic, wide angle establishing shot, highly detailed atmosphere.`;
      } else if (generationType === 'texture') {
          finalPrompt = `[TASK: TEXTURE GENERATION]\nMaterial: ${prompt}\nView: Top-down, flat lighting.\nProperties: Seamless, high resolution pattern.`;
      } else if (generationType === 'element') {
          finalPrompt = `[TASK: VFX ELEMENT GENERATION]\nElement: ${prompt}\nStyle: Photorealistic VFX asset on black background.`;
      }
      updateNodeData(nodeId, { isLoading: true, error: undefined });
      try {
          const base64Image = await generateImage(finalPrompt, selectedModel || 'gemini-2.5-flash-image', undefined, undefined, aspectRatio || '1:1');
          updateNodeData(nodeId, { isLoading: false, elementData: { ...node.data.elementData, imageUrl: base64Image } });
      } catch (err: any) {
          updateNodeData(nodeId, { isLoading: false, error: err.message || "Generation failed" });
      }
  };

  const handleTranslateDialogue = async (nodeId: string) => {
      const node = nodes.find(n => n.id === nodeId);
      if (!node || !node.data.dialogueContent || node.data.dialogueContent.length === 0) {
          updateNodeData(nodeId, { error: "No dialogue to translate!" });
          return;
      }
      const targetLang = node.data.selectedLanguage || 'Chinese (Simplified)';
      updateNodeData(nodeId, { isLoading: true, error: undefined });
      try {
          const translatedItems = await translateDialogue(node.data.dialogueContent, targetLang, node.data.selectedModel);
          updateNodeData(nodeId, { isLoading: false, dialogueContent: translatedItems });
      } catch (err: any) {
          updateNodeData(nodeId, { isLoading: false, error: err.message || "Translation failed" });
      }
  };

  const handleTranslateLine = async (nodeId: string, index: number) => {
      const node = nodes.find(n => n.id === nodeId);
      if (!node || !node.data.dialogueContent || !node.data.dialogueContent[index]) return;
      const targetLang = node.data.selectedLanguage || 'Chinese (Simplified)';
      const item = node.data.dialogueContent[index];
      const newContent = [...node.data.dialogueContent];
      newContent[index] = { ...item, line: "Translating..." };
      updateNodeData(nodeId, { dialogueContent: newContent });
      try {
          const translatedLine = await translateLine(item.line, item.character, targetLang, node.data.selectedModel);
          const updatedContent = [...node.data.dialogueContent];
          updatedContent[index] = { ...item, line: translatedLine };
          updateNodeData(nodeId, { dialogueContent: updatedContent });
      } catch (err: any) {
          const updatedContent = [...node.data.dialogueContent];
          updatedContent[index] = { ...item, line: `Error: ${err.message}` };
          updateNodeData(nodeId, { dialogueContent: updatedContent });
      }
  };

  const handleSyncScript = async (nodeId: string) => {
      const node = nodes.find(n => n.id === nodeId);
      if (!node || !node.data.scriptContent) {
          updateNodeData(nodeId, { error: "No script to sync!" });
          return;
      }
      updateNodeData(nodeId, { isLoading: true, error: undefined });
      try {
          const result = await updateDerivedContent(node.data.scriptContent, node.data.selectedModel);
          updateNodeData(nodeId, { isLoading: false });
          const downstreamConns = connections.filter(c => c.fromNodeId === nodeId);
          const updates: { id: string, data: Partial<NodeData> }[] = [];
          downstreamConns.forEach(conn => {
              if (conn.fromPort === 'storyboard' || conn.fromPort === 'out') {
                  updates.push({ id: conn.toNodeId, data: { storyboardContent: result.storyboard } });
              }
              if (conn.fromPort === 'dialogue') {
                  updates.push({ id: conn.toNodeId, data: { dialogueContent: result.dialogue } });
              }
          });
          if (updates.length > 0) {
              setNodes(prev => prev.map(n => {
                  const update = updates.find(u => u.id === n.id);
                  return update ? { ...n, data: { ...n.data, ...update.data } } : n;
              }));
          } else {
             updateNodeData(nodeId, { error: "No connected Storyboard or Dialogue nodes found." });
          }
      } catch (err: any) {
          updateNodeData(nodeId, { isLoading: false, error: err.message || "Sync failed" });
      }
  };

  const handleAnalyzeScript = async (nodeId: string) => {
      const node = nodes.find(n => n.id === nodeId);
      if (!node || !node.data.scriptContent) {
          updateNodeData(nodeId, { error: "No script to analyze!" });
          return;
      }
      updateNodeData(nodeId, { isLoading: true, error: undefined });
      try {
          const result = await analyzeScript(node.data.scriptContent, node.data.selectedModel);
          updateNodeData(nodeId, { isLoading: false });
          const analysisConnections = connections.filter(c => c.fromNodeId === nodeId && (c.fromPort === 'analysis' || c.fromPort === 'out'));
          const nodesToRemove = analysisConnections.map(c => c.toNodeId);
          setNodes(prev => prev.filter(n => !nodesToRemove.includes(n.id)));
          setConnections(prev => prev.filter(c => !nodesToRemove.includes(c.toNodeId) && !nodesToRemove.includes(c.fromNodeId)));
          const newNodes: Node[] = [];
          const newConnections: Connection[] = [];
          let startX = node.x + node.width + 100;
          let startY = node.y;
          result.scenes.forEach(scene => {
              const id = `scene-${generateId()}`;
              newNodes.push({ id, type: 'scene', x: startX, y: startY, width: 300, height: 250, label: 'Scene', data: { sceneDetail: scene }, selected: false, locked: false });
              newConnections.push({ id: `c-${generateId()}`, fromNodeId: nodeId, fromPort: 'analysis', toNodeId: id, toPort: 'in' });
              startY += 270;
          });
          result.characters.forEach(char => {
              const id = `char-${generateId()}`;
              newNodes.push({ id, type: 'character', x: startX, y: startY, width: 300, height: 350, label: 'Character', data: { characterDetail: char }, selected: false, locked: false });
              newConnections.push({ id: `c-${generateId()}`, fromNodeId: nodeId, fromPort: 'analysis', toNodeId: id, toPort: 'in' });
              startY += 370;
          });
          setNodes(prev => [...prev, ...newNodes]);
          setConnections(prev => [...prev, ...newConnections]);
      } catch (err: any) {
          updateNodeData(nodeId, { isLoading: false, error: err.message || "Analysis failed" });
      }
  };

  const handleGenerateImageNode = (sourceNodeId: string) => {
      const sourceNode = nodes.find(n => n.id === sourceNodeId);
      if (!sourceNode) return;
      const newId = `img-${generateId()}`;
      const sourceType = sourceNode.type === 'character' ? 'character' : 'scene';
      const newNode: Node = { id: newId, type: 'image', x: sourceNode.x + sourceNode.width + 100, y: sourceNode.y, width: 450, height: 500, label: 'Visual Gen', data: { imageData: { angle: 0, shotScale: 3, viewMode: 'front', sourceType: sourceType, selectedModel: 'gemini-2.5-flash-image' } }, selected: true, locked: false };
      const newConn: Connection = { id: `c-${generateId()}`, fromNodeId: sourceNodeId, fromPort: 'image', toNodeId: newId, toPort: 'in' };
      setNodes(prev => [...prev.map(n => ({...n, selected: false})), newNode]);
      setConnections(prev => [...prev, newConn]);
  };

  const handleSendToVisualGen = (uploadNodeId: string, imageBase64: string) => {
      const sourceNode = nodes.find(n => n.id === uploadNodeId);
      if (!sourceNode) return;
      const newId = `img-${generateId()}`;
      const newNode: Node = { id: newId, type: 'image', x: sourceNode.x + sourceNode.width + 50, y: sourceNode.y, width: 450, height: 500, label: 'Visual Gen (Edit)', data: { imageData: { imageUrl: imageBase64, snapshotUrl: imageBase64, sourceType: 'character', angle: 0, shotScale: 3, selectedModel: 'gemini-2.5-flash-image' } }, selected: true, locked: false };
      const newConn: Connection = { id: `c-${generateId()}`, fromNodeId: uploadNodeId, fromPort: 'ref', toNodeId: newId, toPort: 'in' };
      setNodes(prev => [...prev.map(n => ({...n, selected: false})), newNode]);
      setConnections(prev => [...prev, newConn]);
  };

  const handleCreateNodeFromCrop = (sourceNodeId: string, croppedImageUrl: string) => {
      const sourceNode = nodes.find(n => n.id === sourceNodeId);
      if (!sourceNode) return;
      const newId = `img-${generateId()}`;
      const newNode: Node = { id: newId, type: 'image', x: sourceNode.x + sourceNode.width + 50, y: sourceNode.y + 50, width: 450, height: 500, label: 'Visual Ref', data: { imageData: { imageUrl: croppedImageUrl, sourceType: sourceNode.data.imageData?.sourceType, selectedModel: 'gemini-2.5-flash-image' } }, selected: true, locked: false };
      const newConn: Connection = { id: `c-${generateId()}`, fromNodeId: sourceNodeId, fromPort: 'image', toNodeId: newId, toPort: 'in' };
      setNodes(prev => [...prev.map(n => ({...n, selected: false})), newNode]);
      setConnections(prev => [...prev, newConn]);
  };

  const handleCreateNodeFromVideoCrop = (sourceNodeId: string, croppedImageUrl: string) => {
    const sourceNode = nodes.find(n => n.id === sourceNodeId);
    if (!sourceNode) return;
    const newId = `vid-${generateId()}`;
    const aspectRatio = sourceNode.data.videoData?.aspectRatio || '16:9';
    const newNode: Node = { id: newId, type: 'video', x: sourceNode.x + sourceNode.width + 50, y: sourceNode.y + 50, width: 600, height: 720, data: { videoData: { previewImageUrl: croppedImageUrl, prompt: sourceNode.data.videoData?.prompt || "", selectedModel: 'gemini-3-pro-image-preview', aspectRatio: aspectRatio } }, label: 'Multimodal Shot (Crop)', selected: true, locked: false };
    setNodes(prev => [...prev.map(n => ({...n, selected: false})), newNode]);
  };

  const handleCreateNodeFromFrame = (sourceNodeId: string, imageUrl: string) => {
      const sourceNode = nodes.find(n => n.id === sourceNodeId);
      if (!sourceNode) return;
      const newId = `img-${generateId()}`;
      const newNode: Node = { id: newId, type: 'image', x: sourceNode.x + sourceNode.width + 50, y: sourceNode.y + 50, width: 450, height: 500, label: 'Visual Frame', data: { imageData: { imageUrl: imageUrl, snapshotUrl: imageUrl, sourceType: 'scene', selectedModel: 'gemini-2.5-flash-image' } }, selected: true, locked: false };
      const newConn: Connection = { id: `c-${generateId()}`, fromNodeId: sourceNodeId, fromPort: 'out', toNodeId: newId, toPort: 'in' };
      setNodes(prev => [...prev.map(n => ({...n, selected: false})), newNode]);
      setConnections(prev => [...prev, newConn]);
  };

  const handleTriggerDownstream = (nodeId: string) => {
      const downstreamConns = connections.filter(c => c.fromNodeId === nodeId);
      downstreamConns.forEach(conn => {
          if (nodes.find(n => n.id === conn.toNodeId)?.type === 'image') {
              handleImageGeneration(conn.toNodeId);
          }
      });
  };

  const handleVideoPreviewGeneration = async (nodeId: string) => {
      const node = nodes.find(n => n.id === nodeId);
      if (!node) return;
      const inputs = connections.filter(c => c.toNodeId === nodeId);
      let sceneImage = "", protagonistImage = "", supportImage = "", opticsPrompt = "";
      inputs.forEach(conn => {
          const sourceNode = nodes.find(n => n.id === conn.fromNodeId);
          if (!sourceNode) return;
          if (sourceNode.type === 'image' || sourceNode.type === 'upload' || sourceNode.type === 'element-gen') {
               const img = sourceNode.data.imageData?.imageUrl || sourceNode.data.uploadedImages?.[0] || sourceNode.data.elementData?.imageUrl; 
               if (img) {
                   if (conn.toPort === 'scene') sceneImage = img;
                   if (conn.toPort === 'main') protagonistImage = img;
                   if (conn.toPort === 'support') supportImage = img;
               }
          }
          if (sourceNode.type === 'lens-control' && conn.toPort === 'lens' && sourceNode.data.lensData) {
              const l = sourceNode.data.lensData;
              opticsPrompt = `CINEMATIC OPTICS: ${l.focalLength}, ${l.aperture}, ${l.lensCharacter}, ${l.filmStock}. CAMERA: ${l.cameraRig}.`;
          }
      });
      if (!sceneImage && node.data.videoData?.previewImageUrl) sceneImage = node.data.videoData.previewImageUrl;
      let finalPrompt = (opticsPrompt ? `${opticsPrompt}\n\n` : "") + (node.data.videoData?.prompt || "Cinematic shot");
      if (node.data.videoData?.emotionPrompt) finalPrompt += ` [EMOTION: ${node.data.videoData.emotionPrompt}]`;
      updateNodeData(nodeId, { videoData: { ...node.data.videoData, isPreviewLoading: true } });
      try {
          const previewUrl = await generateMultimodalPreview(finalPrompt, sceneImage, protagonistImage, supportImage, node.data.videoData?.aspectRatio, node.data.videoData?.selectedModel, node.data.videoData?.mainCharName, node.data.videoData?.supportCharName);
          updateNodeData(nodeId, { videoData: { ...node.data.videoData, isPreviewLoading: false, previewImageUrl: previewUrl } });
          connections.filter(c => c.fromNodeId === nodeId && c.fromPort === 'image').forEach(conn => {
              const target = nodes.find(n => n.id === conn.toNodeId);
              if (target && target.type === 'director') {
                  if (conn.toPort === 'in') updateNodeData(target.id, { directorData: { ...target.data.directorData, inputImageUrl: previewUrl } });
                  else if (conn.toPort === 'end') updateNodeData(target.id, { directorData: { ...target.data.directorData, endFrameUrl: previewUrl } });
              }
          });
      } catch (err: any) {
          updateNodeData(nodeId, { videoData: { ...node.data.videoData, isPreviewLoading: false }, error: err.message || "Preview generation failed" });
      }
  };

  const handleImageGeneration = async (nodeId: string) => {
      const node = nodes.find(n => n.id === nodeId);
      if (!node) return;
      const inConn = connections.find(c => c.toNodeId === nodeId && c.toPort === 'in');
      const controlConns = connections.filter(c => c.toNodeId === nodeId && c.toPort === 'control');
      let promptText = "";
      let sourceNode = inConn ? nodes.find(n => n.id === inConn.fromNodeId) : null;
      let referenceImage = node.data.imageData?.snapshotUrl || node.data.imageData?.imageUrl;
      const extraReferences: string[] = [];
      let controlInstructions = "", styleInstruction = "", faceSwapInstruction = "", propInstruction = "", forcedStyle = "";
      controlConns.forEach(c => {
          const upstream = nodes.find(n => n.id === c.fromNodeId);
          if (!upstream) return;
          if (upstream.type === 'text-control') {
              controlInstructions += (upstream.data.controlText || "") + " ";
              connections.filter(tc => tc.toNodeId === upstream.id).forEach(tnc => {
                  const inputNode = nodes.find(n => n.id === tnc.fromNodeId);
                  if (inputNode && inputNode.type === 'upload' && inputNode.data.uploadedImages) extraReferences.push(...inputNode.data.uploadedImages);
              });
          } else if (upstream.type === 'upload' && upstream.data.uploadedImages) {
              extraReferences.push(...upstream.data.uploadedImages);
          } else if (upstream.type === 'element-gen' && upstream.data.elementData?.imageUrl) {
              extraReferences.push(upstream.data.elementData.imageUrl);
          } else if (upstream.type === 'style-control') {
              forcedStyle = STYLE_PROMPTS[upstream.data.stylePreference ?? 3];
          } else if (upstream.type === 'style-ref' && upstream.data.styleRefData) {
              if (upstream.data.styleRefData.resultPrompt) styleInstruction += " " + upstream.data.styleRefData.resultPrompt;
              if (upstream.data.styleRefData.colorPalette?.length) {
                  styleInstruction += ` PRIMARY COLORS: [${upstream.data.styleRefData.colorPalette.map(c => `${c.name} (${c.hex})`).join(', ')}].`;
              }
          }
      });
      if (extraReferences.length > 0 && !styleInstruction) styleInstruction = "CRITICAL: Mimic the visual medium, lighting, and texture of the [REFERENCE IMAGES]. ";
      else if (!styleInstruction) styleInstruction = "Style: Cinematic lighting, high quality.";
      if (forcedStyle) styleInstruction = forcedStyle + " " + styleInstruction;
      const cmd = controlInstructions.toLowerCase();
      if (cmd.includes('swap face') || cmd.includes('face swap')) faceSwapInstruction = "[TASK: FACE SWAP] Replace ONLY the face area with the Reference Face features. Match identity precisely.";
      if (cmd.includes('holding') || cmd.includes('prop')) propInstruction = "Include the object from references as described.";
      const angle = node.data.imageData?.angle || 0;
      const shotScale = node.data.imageData?.shotScale ?? 3;
      let view = angle >= 315 || angle < 45 ? "Front View" : angle < 135 ? "Side View (Left)" : angle < 225 ? "Back View" : "Side View (Right)";
      const shotTypes = ["Wide Full Body", "Cowboy Shot", "Medium Shot", "Medium Close-Up", "Close-Up", "Extreme Macro"];
      const shotDescription = shotTypes[shotScale];
      if (sourceNode?.type === 'character' && sourceNode.data.characterDetail) {
          const d = sourceNode.data.characterDetail;
          promptText = referenceImage ? `[TASK: ROTATE to ${view}] ${shotDescription}. Consistent identity, clothes (${d.clothing}).` : `Cinematic Portrait, ${shotDescription}, ${view}. ${d.name}, ${d.appearance}, ${d.clothing}.`;
      } else if (referenceImage && node.data.imageData?.sourceType === 'character') {
          promptText = `[TASK: ROTATE to ${view}] ${shotDescription}. Maintain identity and style from Reference.`;
      } else if (sourceNode?.type === 'scene' && sourceNode.data.sceneDetail) {
          const d = sourceNode.data.sceneDetail;
          promptText = `Location: ${d.location}. Atmosphere: ${d.atmosphere}. View: ${node.data.imageData?.viewMode || 'front'}.`;
      } else {
          promptText = "A creative cinematic visualization.";
      }
      let finalPrompt = forcedStyle ? `STYLE: ${forcedStyle}\n\nCONTENT: ${promptText}` : promptText + (styleInstruction ? `\n\n${styleInstruction}` : "");
      if (controlInstructions || extraReferences.length) finalPrompt += `\n\nUSER: ${controlInstructions} ${faceSwapInstruction} ${propInstruction}`;
      updateNodeData(nodeId, { isLoading: true, error: undefined });
      try {
          const base64Image = await generateImage(finalPrompt, node.data.imageData?.selectedModel, referenceImage, extraReferences);
          updateNodeData(nodeId, { isLoading: false, imageData: { ...node.data.imageData, imageUrl: base64Image, prompt: finalPrompt } });
          connections.filter(c => c.fromNodeId === nodeId && c.fromPort === 'image').forEach(conn => {
              const target = nodes.find(n => n.id === conn.toNodeId);
              if (target && target.type === 'director') {
                  if (conn.toPort === 'in') updateNodeData(target.id, { directorData: { ...target.data.directorData, inputImageUrl: base64Image } });
                  else if (conn.toPort === 'end') updateNodeData(target.id, { directorData: { ...target.data.directorData, endFrameUrl: base64Image } });
              }
          });
      } catch (err: any) {
          updateNodeData(nodeId, { isLoading: false, error: err.message || "Image generation failed" });
      }
  };

  const propagateData = (sourceId: string, data: any) => {
      const relevantConnections = connections.filter(c => c.fromNodeId === sourceId);
      const updates: { id: string, data: Partial<NodeData> }[] = [];
      relevantConnections.forEach(conn => {
        if (conn.fromPort === 'script') updates.push({ id: conn.toNodeId, data: { scriptContent: data.script } });
        if (conn.fromPort === 'storyboard') updates.push({ id: conn.toNodeId, data: { storyboardContent: data.storyboard } });
        if (conn.fromPort === 'dialogue') updates.push({ id: conn.toNodeId, data: { dialogueContent: data.dialogue } });
      });
      setNodes(prev => prev.map(n => {
        const update = updates.find(u => u.id === n.id);
        return update ? { ...n, data: { ...n.data, ...update.data } } : n;
      }));
  };

  const updateNodeData = (id: string, data: Partial<NodeData>) => {
    setNodes(prev => prev.map(n => n.id === id ? { ...n, data: { ...n.data, ...data } } : n));
  };

  const toggleNodeLock = (id: string) => {
      setNodes(prev => prev.map(n => n.id === id ? { ...n, locked: !n.locked } : n));
  };

  const handleAutoArrange = () => {
    const startX = 50, startY = 50, xSpacing = 550, ySpacing = 50;
    const levels: Record<string, number> = {};
    nodes.forEach(n => levels[n.id] = 0);
    for (let i = 0; i < nodes.length; i++) {
        connections.forEach(c => {
            if (levels[c.toNodeId] < levels[c.fromNodeId] + 1) levels[c.toNodeId] = levels[c.fromNodeId] + 1;
        });
    }
    const rows: Record<number, Node[]> = {};
    nodes.forEach(n => {
        const lvl = levels[n.id];
        if (!rows[lvl]) rows[lvl] = [];
        rows[lvl].push(n);
    });
    const newNodes = nodes.map(n => ({...n}));
    Object.keys(rows).map(Number).sort((a,b) => a - b).forEach(lvl => {
        let currentY = startY;
        rows[lvl].sort((a, b) => a.y - b.y).forEach(node => {
            const target = newNodes.find(n => n.id === node.id);
            if (target) { target.x = startX + lvl * xSpacing; target.y = currentY; currentY += target.height + ySpacing; }
        });
    });
    setNodes(newNodes);
  };

  // --- API Key Management ---
  const handleOpenApiKeyModal = () => {
      const existingKey = localStorage.getItem('gemini_api_key') || '';
      setTempApiKey(existingKey);
      setApiKeyModalOpen(true);
  };

  const handleSaveApiKey = () => {
      if (tempApiKey.trim()) {
          localStorage.setItem('gemini_api_key', tempApiKey.trim());
      } else {
          localStorage.removeItem('gemini_api_key');
      }
      setApiKeyModalOpen(false);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.nodrag')) return;
    if (e.button === 1 || e.button === 2) {
        e.preventDefault();
        hasPanMovedRef.current = false;
        setDragState({ type: 'pan', startX: e.clientX, startY: e.clientY });
        return;
    }
    if (e.button === 0) {
        setContextMenu(null);
        if (!e.shiftKey) {
            setNodes(ns => ns.map(n => ({ ...n, selected: false })));
            setConnections(cs => cs.map(c => ({ ...c, selected: false })));
        }
        const pos = getMousePos(e);
        setDragState({ type: 'box', startX: pos.x, startY: pos.y, boxStartX: pos.x, boxStartY: pos.y, currX: pos.x, currY: pos.y });
    }
  };

  const handleMouseDownNode = (e: React.MouseEvent, nodeId: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setContextMenu(null);
    const node = nodes.find(n => n.id === nodeId);
    if (!node || node.locked) return;
    if (e.shiftKey) setNodes(ns => ns.map(n => n.id === nodeId ? { ...n, selected: !n.selected } : n));
    else if (!node.selected) {
        setNodes(ns => ns.map(n => ({ ...n, selected: n.id === nodeId })));
        setConnections(cs => cs.map(c => ({ ...c, selected: false })));
    }
    if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes((e.target as HTMLElement).tagName) || (e.target as HTMLElement).closest('.nodrag')) return;
    setDragState({
        type: 'node',
        nodeIds: nodes.filter(n => n.selected).map(n => n.id).includes(nodeId) ? nodes.filter(n => n.selected).map(n => n.id) : [nodeId],
        startX: e.clientX,
        startY: e.clientY,
        initialPositions: nodes.reduce((acc, n) => ({...acc, [n.id]: {x: n.x, y: n.y}}), {})
    });
  };

  const handlePortMouseDown = (e: React.MouseEvent, nodeId: string, portName: string, isInput: boolean = false) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      setContextMenu(null);
      const pos = getMousePos(e);
      setDragState({ type: 'connection', startX: e.clientX, startY: e.clientY, fromNodeId: nodeId, fromPort: portName, isInput, tempX: pos.x, tempY: pos.y });
  };

  const handlePortMouseUp = (e: React.MouseEvent, nodeId: string, portName: string, isInput: boolean = false) => {
      if (e.button !== 0) return;
      e.stopPropagation(); e.preventDefault();
      if (dragState.type === 'connection' && dragState.fromNodeId && dragState.fromNodeId !== nodeId) {
          const fromId = !dragState.isInput ? dragState.fromNodeId : nodeId;
          const fromPort = !dragState.isInput ? dragState.fromPort! : portName;
          const toId = !dragState.isInput ? nodeId : dragState.fromNodeId;
          const toPort = !dragState.isInput ? portName : dragState.fromPort!;
          if (dragState.isInput !== isInput) {
              const newConn: Connection = { id: `c-${generateId()}`, fromNodeId: fromId, fromPort: fromPort, toNodeId: toId, toPort: toPort };
              setConnections(prev => [...prev.filter(c => !(c.toNodeId === toId && c.toPort === toPort && !['control', 'director-img'].includes(toPort))), newConn]);
              const fromNode = nodes.find(n => n.id === fromId);
              if (fromNode) {
                  if (fromPort === 'script' && fromNode.data.scriptContent) updateNodeData(toId, { scriptContent: fromNode.data.scriptContent });
                  else if (fromPort === 'storyboard' && fromNode.data.storyboardContent) updateNodeData(toId, { storyboardContent: fromNode.data.storyboardContent });
                  else if (fromPort === 'dialogue' && fromNode.data.dialogueContent) updateNodeData(toId, { dialogueContent: fromNode.data.dialogueContent });
                  else if (['video', 'image'].includes(fromNode.type) && fromPort === 'image') {
                      const img = fromNode.data.videoData?.previewImageUrl || fromNode.data.imageData?.imageUrl;
                      if (img) updateNodeData(toId, { directorData: { ...nodes.find(n=>n.id===toId)?.data.directorData, [toPort === 'end' ? 'endFrameUrl' : 'inputImageUrl']: img } });
                  }
              }
          }
      }
      setDragState({ type: 'none', startX: 0, startY: 0 });
  };

  const handleAddNode = (type: NodeType, pos?: { x: number, y: number }) => {
      const centerX = pos ? (pos.x - transform.x) / transform.scale : (window.innerWidth / 2 - transform.x) / transform.scale;
      const centerY = pos ? (pos.y - transform.y) / transform.scale : (window.innerHeight / 2 - transform.y) / transform.scale;
      const newId = `${type.split('-')[0]}-${generateId()}`;
      let newNode: Node;
      switch(type) {
          case 'upload': newNode = { id: newId, type, x: centerX - 100, y: centerY - 100, width: 200, height: 200, data: { uploadedImages: [] }, label: 'Local Upload', selected: true, locked: false }; break;
          case 'text-control': newNode = { id: newId, type, x: centerX - 125, y: centerY - 75, width: 250, height: 150, data: { controlText: '' }, label: 'Text Control', selected: true, locked: false }; break;
          case 'style-control': newNode = { id: newId, type, x: centerX - 140, y: centerY - 90, width: 280, height: 180, data: { stylePreference: 3 }, label: 'Style Control', selected: true, locked: false }; break;
          case 'video': newNode = { id: newId, type, x: centerX - 300, y: centerY - 360, width: 600, height: 720, data: { videoData: { aspectRatio: '16:9', resolution: '720p', selectedModel: 'gemini-2.5-flash-image' } }, label: 'Multimodal Shot', selected: true, locked: false }; break;
          case 'director': newNode = { id: newId, type, x: centerX - 300, y: centerY - 300, width: 600, height: 600, data: { directorData: { cameraPrompt: "", focusMode: 'fixed', aspectRatio: '16:9' } }, label: 'Director Control', selected: true, locked: false }; break;
          case 'lens-control': newNode = { id: newId, type, x: centerX - 140, y: centerY - 190, width: 280, height: 380, data: { lensData: { focalLength: "35mm", aperture: "f/2.8", lensCharacter: "Anamorphic", cameraRig: "Tripod", filmStock: "Digital" } }, label: 'Optics & Rig', selected: true, locked: false }; break;
          case 'analysis': newNode = { id: newId, type, x: centerX - 160, y: centerY - 200, width: 320, height: 400, data: { analysisData: {} }, label: 'Shot Analysis', selected: true, locked: false }; break;
          case 'vehicle-rig': newNode = { id: newId, type, x: centerX - 175, y: centerY - 225, width: 350, height: 450, data: { vehicleData: { vehicleType: 'car' } }, label: 'Vehicle Rig', selected: true, locked: false }; break;
          case 'style-ref': newNode = { id: newId, type, x: centerX - 160, y: centerY - 200, width: 320, height: 400, data: { styleRefData: { mode: 'image' } }, label: 'Style Hunter', selected: true, locked: false }; break;
          case 'element-gen': newNode = { id: newId, type, x: centerX - 160, y: centerY - 225, width: 320, height: 450, data: { elementData: { generationType: 'prop' } }, label: 'Asset Generator', selected: true, locked: false }; break;
          default: newNode = { id: newId, type: 'prompt-lib', x: centerX - 160, y: centerY - 200, width: 320, height: 400, data: {}, label: 'Prompt Book', selected: true, locked: false }; break;
      }
      setNodes(prev => [...prev.map(n=>({...n, selected:false})), newNode]);
      setContextMenu(null);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (dragState.type === 'pan') {
      const dx = e.clientX - dragState.startX, dy = e.clientY - dragState.startY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) hasPanMovedRef.current = true;
      setTransform(t => ({ ...t, x: t.x + dx, y: t.y + dy }));
      setDragState(prev => ({ ...prev, startX: e.clientX, startY: e.clientY }));
    } else if (dragState.type === 'node' && dragState.nodeIds && dragState.initialPositions) {
      const dx = (e.clientX - dragState.startX) / transform.scale, dy = (e.clientY - dragState.startY) / transform.scale;
      setNodes(prev => prev.map(n => dragState.nodeIds?.includes(n.id) ? { ...n, x: dragState.initialPositions![n.id].x + dx, y: dragState.initialPositions![n.id].y + dy } : n));
    } else if (dragState.type === 'connection') {
        const pos = getMousePos(e);
        setDragState(prev => ({ ...prev, tempX: pos.x, tempY: pos.y }));
    } else if (dragState.type === 'box') {
        const pos = getMousePos(e);
        setDragState(prev => ({ ...prev, currX: pos.x, currY: pos.y }));
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (dragState.type === 'box') {
        const x1 = Math.min(dragState.boxStartX!, dragState.currX!), x2 = Math.max(dragState.boxStartX!, dragState.currX!);
        const y1 = Math.min(dragState.boxStartY!, dragState.currY!), y2 = Math.max(dragState.boxStartY!, dragState.currY!);
        setNodes(prev => prev.map(n => {
            const cx = n.x + n.width / 2, cy = n.y + n.height / 2;
            const selected = cx >= x1 && cx <= x2 && cy >= y1 && cy <= y2;
            return { ...n, selected: e.shiftKey ? (n.selected || selected) : selected };
        }));
    }
    if (dragState.type === 'pan' && e.button === 1 && !hasPanMovedRef.current) {
         setContextMenu({ x: e.clientX, y: e.clientY, fromNodeId: '', fromPort: '' });
    }
    setDragState({ type: 'none', startX: 0, startY: 0 });
  };

  const handleWheel = (e: React.WheelEvent) => {
      const zoomIntensity = 0.001;
      const newScale = Math.min(Math.max(.1, transform.scale - e.deltaY * zoomIntensity), 5);
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const mouseX = e.clientX - rect.left, mouseY = e.clientY - rect.top;
      const newX = mouseX - (mouseX - transform.x) * (newScale / transform.scale), newY = mouseY - (mouseY - transform.y) * (newScale / transform.scale);
      setTransform({ x: newX, y: newY, scale: newScale });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
      // Improved input detection to include contentEditable elements
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return;
      
      const isModKey = e.ctrlKey || e.metaKey; // Windows Ctrl or Mac Cmd
      const key = e.key.toLowerCase();

      // Focus Functionality ('F' key)
      if (key === 'f') {
          const selectedNode = nodes.find(n => n.selected);
          const anySelected = selectedNode || connections.some(c => c.selected);
          const viewW = window.innerWidth;
          const viewH = window.innerHeight;

          if (selectedNode) {
              const focusScale = 1.1; 
              const newX = (viewW / 2) - (selectedNode.x + selectedNode.width / 2) * focusScale;
              const newY = (viewH / 2) - (selectedNode.y + selectedNode.height / 2) * focusScale;
              setTransform({ x: newX, y: newY, scale: focusScale });
          } else if (!anySelected && nodes.length > 0) {
              const padding = 100;
              const minX = Math.min(...nodes.map(n => n.x));
              const minY = Math.min(...nodes.map(n => n.y));
              const maxX = Math.max(...nodes.map(n => n.x + n.width));
              const maxY = Math.max(...nodes.map(n => n.y + n.height));
              const contentW = maxX - minX + padding * 2;
              const contentH = maxY - minY + padding * 2;
              const fitScale = Math.min(viewW / contentW, viewH / contentH);
              const finalScale = Math.min(Math.max(fitScale, 0.1), 1.5);
              const centerX = (minX + maxX) / 2;
              const centerY = (minY + maxY) / 2;
              setTransform({ x: (viewW / 2) - centerX * finalScale, y: (viewH / 2) - centerY * finalScale, scale: finalScale });
          }
          return;
      }

      // Copy (Cmd/Ctrl + C)
      if (isModKey && key === 'c') {
          e.preventDefault(); // Prevent browser native copy (avoids system beep on Mac)
          const sel = nodes.filter(n => n.selected);
          if (sel.length) {
              setClipboard({ 
                  nodes: sel, 
                  connections: connections.filter(c => sel.map(n=>n.id).includes(c.fromNodeId) && sel.map(n=>n.id).includes(c.toNodeId)) 
              });
          }
          return;
      }

      // Paste (Cmd/Ctrl + V)
      if (isModKey && key === 'v' && clipboard) {
          e.preventDefault(); // Prevent browser paste
          const idMap: Record<string, string> = {};
          const newNodes = clipboard.nodes.map(n => { 
              const newId = generateId(); 
              idMap[n.id] = newId; 
              // Offset the pasted nodes slightly so they don't perfectly overlap
              return { ...n, id: newId, x: n.x + 50, y: n.y + 50, selected: true }; 
          });
          const newConns = clipboard.connections.map(c => ({ 
              ...c, 
              id: `c-${generateId()}`, 
              fromNodeId: idMap[c.fromNodeId], 
              toNodeId: idMap[c.toNodeId], 
              selected: true 
          }));
          
          // Deselect old nodes
          setNodes(prev => [...prev.map(n => ({ ...n, selected: false })), ...newNodes]);
          setConnections(prev => [...prev.map(c => ({ ...c, selected: false })), ...newConns]);
          return;
      }

      // Select All (Cmd/Ctrl + A)
      if (isModKey && key === 'a') {
          e.preventDefault(); // Prevent text selection
          setNodes(ns => ns.map(n => ({ ...n, selected: true })));
          return;
      }

      // Delete (Backspace / Delete)
      if (e.key === 'Delete' || e.key === 'Backspace') {
          const selectedNodes = nodes.filter(n => n.selected);
          const selectedConnections = connections.filter(c => c.selected);
          
          // Check if we have anything selected (locked or unlocked)
          if (selectedNodes.length > 0 || selectedConnections.length > 0) {
              e.preventDefault();
              
              // Only delete nodes that are NOT locked
              const nodesToDelete = selectedNodes.filter(n => !n.locked);
              const nodeIdsToDelete = nodesToDelete.map(n => n.id);

              if (nodesToDelete.length > 0 || selectedConnections.length > 0) {
                  setNodes(prev => prev.filter(n => !nodeIdsToDelete.includes(n.id)));
                  setConnections(prev => prev.filter(c => !c.selected && !nodeIdsToDelete.includes(c.fromNodeId) && !nodeIdsToDelete.includes(c.toNodeId)));
              }
          }
      }
  };

  return (
    <div ref={canvasRef} className="w-full h-screen overflow-hidden relative select-none outline-none transition-colors duration-500" style={{ backgroundColor: bgColor }} onWheel={handleWheel} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onKeyDown={handleKeyDown} tabIndex={0} onContextMenu={(e) => e.preventDefault()}>
      <div className="absolute inset-0 pointer-events-none opacity-20" style={{ backgroundImage: 'radial-gradient(#555 1px, transparent 1px)', backgroundSize: `${30 * transform.scale}px ${30 * transform.scale}px`, backgroundPosition: `${transform.x}px ${transform.y}px` }} />
      <div className="absolute origin-top-left" style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})` }}>
        <svg className="absolute top-0 left-0 w-[5000px] h-[5000px] pointer-events-none overflow-visible">
            {connections.map(conn => <ConnectionLine key={conn.id} connection={conn} nodes={nodes} onSelect={(id, multi) => { setConnections(prev => prev.map(c => ({ ...c, selected: multi ? (c.id === id ? !c.selected : c.selected) : c.id === id }))); if (!multi) setNodes(ns => ns.map(n => ({ ...n, selected: false }))); }} />)}
            {dragState.type === 'connection' && <path d={`M ${(dragState.startX! - transform.x)/transform.scale} ${(dragState.startY! - transform.y)/transform.scale} L ${dragState.tempX} ${dragState.tempY}`} stroke="#f7931e" strokeWidth="2" strokeDasharray="5,5" fill="none" />}
        </svg>
        {nodes.map(node => (
            <div key={node.id} className="absolute" style={{ left: node.x, top: node.y, width: node.width, height: node.height, zIndex: node.selected ? 10 : 1 }} onMouseDown={(e) => handleMouseDownNode(e, node.id)}>
                {node.type === 'expander' && <ExpanderNode node={node} onUpdate={updateNodeData} onGenerate={handleGenerate} onToggleLock={toggleNodeLock} onPortMouseDown={handlePortMouseDown} onPortMouseUp={handlePortMouseUp} />}
                {node.type === 'script' && <ScriptNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} onAnalyze={handleAnalyzeScript} onSync={handleSyncScript} />}
                {node.type === 'storyboard' && <StoryboardNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} />}
                {node.type === 'dialogue' && <DialogueNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} onTranslate={handleTranslateDialogue} onTranslateLine={handleTranslateLine} />}
                {node.type === 'scene' && <SceneNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} onAddImageNode={handleGenerateImageNode} />}
                {node.type === 'character' && <CharacterNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} onAddImageNode={handleGenerateImageNode} />}
                {node.type === 'image' && <ImageNode node={node} onUpdate={updateNodeData} onGenerate={handleImageGeneration} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} onCreateNodeFromCrop={handleCreateNodeFromCrop} />}
                {node.type === 'upload' && <UploadNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseDown={handlePortMouseDown} onPortMouseUp={handlePortMouseUp} onSendToVisualGen={handleSendToVisualGen} />}
                {node.type === 'text-control' && <TextControlNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} onTriggerDownstream={handleTriggerDownstream} />}
                {node.type === 'style-control' && <StyleControlNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} onTriggerDownstream={handleTriggerDownstream} />}
                {node.type === 'video' && <VideoNode node={node} onUpdate={updateNodeData} onGeneratePreview={handleVideoPreviewGeneration} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} onCreateNodeFromCrop={handleCreateNodeFromVideoCrop} />}
                {node.type === 'prompt-lib' && <PromptLibraryNode node={node} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} />}
                {node.type === 'director' && <DirectorNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} onCreateNodeFromFrame={handleCreateNodeFromFrame} />}
                {node.type === 'lens-control' && <LensNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} />}
                {node.type === 'analysis' && <AnalysisNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} />}
                {node.type === 'vehicle-rig' && <VehicleRigNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} />}
                {node.type === 'style-ref' && <StyleRefNode node={node} onUpdate={updateNodeData} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} />}
                {node.type === 'element-gen' && <ElementGenNode node={node} onUpdate={updateNodeData} onGenerate={handleElementGeneration} onToggleLock={toggleNodeLock} onPortMouseUp={handlePortMouseUp} onPortMouseDown={handlePortMouseDown} onSendToVisualGen={handleSendToVisualGen} />}
            </div>
        ))}
      </div>
      <div className="absolute top-4 left-4 z-50 flex flex-col gap-3">
         <div className="bg-nuke-panel border border-nuke-node rounded-lg p-2 flex flex-col gap-1 shadow-2xl w-48 nodrag">
             <div className="text-[10px] uppercase font-bold text-gray-500 text-center mb-1 tracking-widest py-1 border-b border-gray-800">Workflow Tools</div>
             <ToolButton icon="🖼️" label="Upload Ref" onClick={() => handleAddNode('upload')} colorClass="bg-gray-700 text-gray-200" />
             <ToolButton icon="📝" label="Text Control" onClick={() => handleAddNode('text-control')} colorClass="bg-indigo-900/60 text-indigo-300 border border-indigo-500/30" />
             <ToolButton icon="🎨" label="Style Control" onClick={() => handleAddNode('style-control')} colorClass="bg-pink-900/60 text-pink-300 border border-pink-500/30" />
             <ToolButton icon="👁️" label="Style Hunter" onClick={() => handleAddNode('style-ref')} colorClass="bg-violet-900/60 text-violet-300 border border-violet-500/30" />
             <ToolButton icon="📦" label="Asset Gen" onClick={() => handleAddNode('element-gen')} colorClass="bg-lime-900/60 text-lime-300 border border-lime-500/30" />
             <div className="h-px bg-gray-800 my-1 mx-2" />
             <ToolButton icon="🎥" label="Video / Shot" onClick={() => handleAddNode('video')} colorClass="bg-red-900/60 text-red-300 border border-red-500/30" />
             <ToolButton icon="📷" label="Optics & Rig" onClick={() => handleAddNode('lens-control')} colorClass="bg-teal-900/60 text-teal-300 border border-teal-500/30" />
             <ToolButton icon="🚗" label="Vehicle Rig" onClick={() => handleAddNode('vehicle-rig')} colorClass="bg-slate-700/60 text-slate-300 border border-slate-500/30" />
             <ToolButton icon="🕴️" label="Director" onClick={() => handleAddNode('director')} colorClass="bg-yellow-900/60 text-yellow-300 border border-yellow-500/30" />
             <div className="h-px bg-gray-800 my-1 mx-2" />
             <ToolButton icon="🔎" label="Shot Analysis" onClick={() => handleAddNode('analysis')} colorClass="bg-blue-900/60 text-blue-300 border border-blue-500/30" />
             <ToolButton icon="📖" label="Prompt Book" onClick={() => handleAddNode('prompt-lib')} colorClass="bg-emerald-900/60 text-emerald-300 border border-emerald-500/30" />
         </div>
         <div className="flex gap-2 ml-1">
            <button onClick={() => setShowHelp(!showHelp)} className="bg-gray-800 text-gray-400 w-8 h-8 rounded-full flex items-center justify-center font-bold border border-gray-700 hover:bg-gray-700 hover:text-white shadow-lg text-xs" title="Shortcuts">?</button>
            <button onClick={handleOpenApiKeyModal} className="bg-gray-800 text-nuke-accent w-8 h-8 rounded-full flex items-center justify-center font-bold border border-gray-700 hover:bg-gray-700 hover:text-white shadow-lg text-xs" title="Set Custom Gemini API Key">🔑</button>
         </div>
      </div>
      
      {/* API Key Modal */}
      {apiKeyModalOpen && (
          <div className="absolute inset-0 bg-black/80 z-[100] flex items-center justify-center" onClick={() => setApiKeyModalOpen(false)}>
              <div className="bg-nuke-panel border border-nuke-node p-6 rounded-lg max-w-md w-full shadow-2xl nodrag" onClick={e => e.stopPropagation()}>
                  <h2 className="text-lg font-bold text-nuke-accent mb-2">Set Gemini API Key</h2>
                  <p className="text-gray-400 text-xs mb-4 leading-relaxed">
                      Enter your own Google Gemini API Key. It will be stored in your browser's Local Storage. 
                      This allows you to use the app on static hosting (GitHub Pages) without a backend.
                  </p>
                  
                  <div className="flex flex-col gap-4">
                      <div>
                          <label className="block text-[10px] uppercase font-bold text-gray-500 mb-1">API Key</label>
                          <input 
                              type="password"
                              className="w-full bg-black/40 border border-gray-700 rounded px-3 py-2 text-sm text-white focus:border-nuke-accent focus:outline-none"
                              placeholder="AIzaSy..."
                              value={tempApiKey}
                              onChange={(e) => setTempApiKey(e.target.value)}
                          />
                      </div>
                      
                      <div className="flex gap-2 justify-end mt-2">
                          <button 
                              className="px-4 py-2 rounded text-xs font-bold uppercase tracking-wider bg-gray-700 hover:bg-gray-600 text-white transition-colors"
                              onClick={() => setApiKeyModalOpen(false)}
                          >
                              Cancel
                          </button>
                          <button 
                              className="px-4 py-2 rounded text-xs font-bold uppercase tracking-wider bg-nuke-accent hover:bg-orange-400 text-black transition-colors"
                              onClick={handleSaveApiKey}
                          >
                              Save Key
                          </button>
                      </div>
                      
                      <div className="text-[10px] text-gray-600 text-center mt-2">
                          Need a key? Get one at <a href="https://aistudio.google.com/app/apikey" target="_blank" className="text-nuke-accent hover:underline">Google AI Studio</a>.
                      </div>
                  </div>
              </div>
          </div>
      )}

      {showHelp && <div className="absolute inset-0 bg-black/80 z-[100] flex items-center justify-center" onClick={() => setShowHelp(false)}><div className="bg-gray-900 border border-gray-700 p-8 rounded-lg max-w-2xl shadow-2xl" onClick={e => e.stopPropagation()}><h2 className="text-xl font-bold text-nuke-accent mb-4">Shortcuts</h2><div className="grid grid-cols-2 gap-x-8 gap-y-4 text-sm text-gray-300"><div>MMB Click: Add Node Menu</div><div>MMB Drag: Pan</div><div>LMB Drag: Select/Move</div><div>Wheel: Zoom</div><div>F Key: Focus All / Selection</div><div>Del: Remove</div><div>Ctrl+C/V: Copy/Paste</div></div><button className="mt-8 bg-nuke-accent text-black font-bold px-4 py-2 rounded hover:bg-orange-400 w-full" onClick={() => setShowHelp(false)}>Close</button></div></div>}
      <MiniMap nodes={nodes} transform={transform} onAutoArrange={handleAutoArrange} bgColor={bgColor} onBgColorChange={setBgColor} />
      {contextMenu && (
          <div 
            className="fixed z-[100] bg-nuke-panel border border-nuke-node rounded-lg p-2 flex flex-col gap-1 shadow-2xl w-48 nodrag"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
          >
             <div className="text-[10px] uppercase font-bold text-gray-500 text-center mb-1 tracking-widest py-1 border-b border-gray-800">Add Node</div>
             <ToolButton icon="🖼️" label="Upload Ref" onClick={() => handleAddNode('upload', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-gray-700 text-gray-200" />
             <ToolButton icon="📝" label="Text Control" onClick={() => handleAddNode('text-control', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-indigo-900/60 text-indigo-300 border border-indigo-500/30" />
             <ToolButton icon="🎨" label="Style Control" onClick={() => handleAddNode('style-control', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-pink-900/60 text-pink-300 border border-pink-500/30" />
             <ToolButton icon="👁️" label="Style Hunter" onClick={() => handleAddNode('style-ref', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-violet-900/60 text-violet-300 border border-violet-500/30" />
             <ToolButton icon="📦" label="Asset Gen" onClick={() => handleAddNode('element-gen', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-lime-900/60 text-lime-300 border border-lime-500/30" />
             <div className="h-px bg-gray-800 my-1 mx-2" />
             <ToolButton icon="🎥" label="Video / Shot" onClick={() => handleAddNode('video', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-red-900/60 text-red-300 border border-red-500/30" />
             <ToolButton icon="📷" label="Optics & Rig" onClick={() => handleAddNode('lens-control', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-teal-900/60 text-teal-300 border border-teal-500/30" />
             <ToolButton icon="🚗" label="Vehicle Rig" onClick={() => handleAddNode('vehicle-rig', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-slate-700/60 text-slate-300 border border-slate-500/30" />
             <ToolButton icon="🕴️" label="Director" onClick={() => handleAddNode('director', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-yellow-900/60 text-yellow-300 border border-yellow-500/30" />
             <div className="h-px bg-gray-800 my-1 mx-2" />
             <ToolButton icon="🔎" label="Shot Analysis" onClick={() => handleAddNode('analysis', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-blue-900/60 text-blue-300 border border-blue-500/30" />
             <ToolButton icon="📖" label="Prompt Book" onClick={() => handleAddNode('prompt-lib', { x: contextMenu.x, y: contextMenu.y })} colorClass="bg-emerald-900/60 text-emerald-300 border border-emerald-500/30" />
          </div>
      )}
    </div>
  );
};

export default NodeGraph;
