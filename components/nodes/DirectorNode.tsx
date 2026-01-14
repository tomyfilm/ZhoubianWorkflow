import React, { useRef, useState, useEffect } from 'react';
import { Node } from '../../types';
import { generateDirectedVideo, interpretDirectorSketch } from '../../services/geminiService';

interface DirectorNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onCreateNodeFromFrame?: (nodeId: string, imageUrl: string) => void;
}

const COLORS = [
    { id: 'red', hex: '#ef4444' },
    { id: 'green', hex: '#22c55e' },
    { id: 'blue', hex: '#3b82f6' },
    { id: 'yellow', hex: '#eab308' },
];

const ASPECT_RATIOS = [
    { id: '16:9', label: '16:9 (Landscape)', w: 1280, h: 720 },
    { id: '9:16', label: '9:16 (Portrait)', w: 720, h: 1280 },
    { id: '1:1', label: '1:1 (Square)', w: 1024, h: 1024 },
    { id: '2.39:1', label: '2.39:1 (Cinema)', w: 1280, h: 536 }
];

const DirectorNode: React.FC<DirectorNodeProps> = ({ 
    node, 
    onUpdate, 
    onToggleLock, 
    onPortMouseUp, 
    onPortMouseDown,
    onCreateNodeFromFrame
}) => {
  const { directorData } = node.data;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Video Snapshot Refs
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [lastPos, setLastPos] = useState<{x: number, y: number} | null>(null);
  
  // Modes
  const [focusModeActive, setFocusModeActive] = useState(false);
  const [textModeActive, setTextModeActive] = useState(false);
  const [activeColor, setActiveColor] = useState('#ef4444');

  // Initialize data defaults
  const focusMode = directorData?.focusMode || 'fixed';
  const processing = directorData?.isProcessing;
  const labels = directorData?.textLabels || [];
  const hasStartFrame = !!directorData?.inputImageUrl;
  const hasEndFrame = !!directorData?.endFrameUrl;
  const aspectRatio = directorData?.aspectRatio || '16:9';
  const resolution = directorData?.resolution || '720p';
  const interpretedPrompt = directorData?.interpretedPrompt || "";

  // Determine current ratio config
  const ratioConfig = ASPECT_RATIOS.find(r => r.id === aspectRatio) || ASPECT_RATIOS[0];

  // --- Canvas Drawing Logic ---
  const startDrawing = (e: React.MouseEvent) => {
      // Prevent node dragging when drawing
      e.stopPropagation();
      e.preventDefault();

      if (node.locked || processing || focusModeActive || textModeActive) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);

      setIsDrawing(true);
      setLastPos({ x, y });
  };

  const draw = (e: React.MouseEvent) => {
      // Stop propagation to ensure smooth drawing without parent interference
      e.stopPropagation();
      e.preventDefault();

      if (!isDrawing || !lastPos || !canvasRef.current) return;
      
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);

      ctx.beginPath();
      ctx.moveTo(lastPos.x, lastPos.y);
      ctx.lineTo(x, y);
      ctx.strokeStyle = activeColor; 
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();

      setLastPos({ x, y });
  };

  const stopDrawing = (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      
      if (isDrawing) {
          setIsDrawing(false);
          setLastPos(null);
          saveCanvas();
          // NOTE: We do NOT clear interpretedPrompt here anymore. 
          // User must manually refresh analysis to save Vision API quota.
      }
  };

  // --- Interaction Logic (Focus & Text) ---
  const handleCanvasClick = (e: React.MouseEvent) => {
      e.stopPropagation(); // Prevent node selection toggling
      
      if ((!focusModeActive && !textModeActive) || !canvasRef.current) return;
      
      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      // Normalize to 0-100 range
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;

      if (focusModeActive) {
          if (focusMode === 'fixed') {
              onUpdate(node.id, { directorData: { ...directorData, focusPoint: { x, y } } });
          } else if (focusMode === 'rack') {
              if (!directorData?.focusPoint) {
                  onUpdate(node.id, { directorData: { ...directorData, focusPoint: { x, y } } });
              } else {
                  onUpdate(node.id, { directorData: { ...directorData, focusEnd: { x, y } } });
              }
          }
          setFocusModeActive(false); 
      } 
      else if (textModeActive) {
          const text = window.prompt("Enter text annotation:");
          if (text) {
              const newLabel = {
                  id: Math.random().toString(36).substr(2, 9),
                  x,
                  y,
                  text
              };
              onUpdate(node.id, { directorData: { ...directorData, textLabels: [...labels, newLabel] } });
          }
          setTextModeActive(false);
      }
  };

  const handleDeleteLabel = (id: string) => {
      const newLabels = labels.filter(l => l.id !== id);
      onUpdate(node.id, { directorData: { ...directorData, textLabels: newLabels } });
  };

  const saveCanvas = () => {
      if (canvasRef.current) {
          const dataUrl = canvasRef.current.toDataURL();
          onUpdate(node.id, { directorData: { ...directorData, sketchData: dataUrl } });
      }
  };

  const clearCanvas = () => {
      const canvas = canvasRef.current;
      if (canvas) {
          const ctx = canvas.getContext('2d');
          ctx?.clearRect(0, 0, canvas.width, canvas.height);
          saveCanvas();
          // Clear points, text, AND the cached interpretation
          onUpdate(node.id, { 
              directorData: { 
                  ...directorData, 
                  sketchData: undefined, 
                  focusPoint: undefined, 
                  focusEnd: undefined,
                  textLabels: [],
                  interpretedPrompt: undefined // Clear cache
              } 
          });
      }
  };

  // Restore drawing on mount/update/resize
  useEffect(() => {
      if (directorData?.sketchData && canvasRef.current) {
          const img = new Image();
          img.src = directorData.sketchData;
          img.onload = () => {
              const ctx = canvasRef.current?.getContext('2d');
              ctx?.clearRect(0, 0, canvasRef.current!.width, canvasRef.current!.height);
              ctx?.drawImage(img, 0, 0, canvasRef.current!.width, canvasRef.current!.height);
          };
      }
  }, [directorData?.sketchData, aspectRatio]); 

  // --- Video Snapshot Logic ---

  const captureVideoFrame = () => {
      if (!videoRef.current || !onCreateNodeFromFrame) return;
      
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Full frame capture
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);

      const dataUrl = canvas.toDataURL('image/png');
      onCreateNodeFromFrame(node.id, dataUrl);
  };

  // --- Image Processing Helpers ---

  // 1. Composite Sketch (Lines + Text)
  const getCompositeSketchData = (): string => {
      if (!canvasRef.current) return "";
      
      const TARGET_WIDTH = ratioConfig.w;
      const TARGET_HEIGHT = ratioConfig.h;

      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = TARGET_WIDTH;
      tempCanvas.height = TARGET_HEIGHT;
      const ctx = tempCanvas.getContext('2d');
      if (!ctx) return "";

      // Draw red lines (Scale up from UI resolution to Target Resolution)
      ctx.drawImage(canvasRef.current, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);

      // Draw Text Labels (Reposition based on percentage)
      if (directorData?.textLabels) {
          ctx.font = "bold 48px Arial"; 
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          
          directorData.textLabels.forEach(label => {
              const x = (label.x / 100) * tempCanvas.width;
              const y = (label.y / 100) * tempCanvas.height;
              
              // Shadow
              ctx.fillStyle = "black";
              ctx.fillText(label.text, x + 4, y + 4);
              
              // Text
              ctx.fillStyle = "#ef4444"; 
              ctx.fillText(label.text, x, y);
          });
      }

      return tempCanvas.toDataURL('image/png');
  };

  // 2. Crop Source Image to Selected Aspect Ratio
  const getCroppedBaseImage = (): Promise<string> => {
        return new Promise((resolve) => {
            if (!directorData?.inputImageUrl) { resolve(""); return; }
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.src = directorData.inputImageUrl;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = ratioConfig.w;
                canvas.height = ratioConfig.h;
                const ctx = canvas.getContext('2d');
                if (!ctx) { resolve(directorData.inputImageUrl!); return; }

                // Calculate Cover (Crop) Dimensions
                const sourceRatio = img.width / img.height;
                const targetRatio = canvas.width / canvas.height;
                
                let sx, sy, sWidth, sHeight;

                if (sourceRatio > targetRatio) {
                    // Source is wider: Crop width
                    sHeight = img.height;
                    sWidth = sHeight * targetRatio;
                    sy = 0;
                    sx = (img.width - sWidth) / 2;
                } else {
                    // Source is taller: Crop height
                    sWidth = img.width;
                    sHeight = sWidth / targetRatio;
                    sx = 0;
                    sy = (img.height - sHeight) / 2;
                }

                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/png', 0.95)); 
            };
            img.onerror = () => {
                console.warn("Failed to load input image for cropping, using original.");
                resolve(directorData.inputImageUrl!);
            };
        });
  };

  const getFocusStr = () => {
      return focusMode === 'fixed' 
      ? `Fixed Focus at ${Math.round(directorData?.focusPoint?.x || 50)}%, ${Math.round(directorData?.focusPoint?.y || 50)}%` 
      : `Rack Focus from ${Math.round(directorData?.focusPoint?.x || 50)}%,${Math.round(directorData?.focusPoint?.y || 50)}% to ${Math.round(directorData?.focusEnd?.x || 50)}%,${Math.round(directorData?.focusEnd?.y || 50)}%`;
  }

  // --- Step 1: Analyze Only ---
  const handleAnalyzeSketch = async () => {
      if (!directorData?.inputImageUrl) return;
      onUpdate(node.id, { error: undefined, directorData: { ...directorData, isProcessing: true, progressStep: 'Analyzing...' } });

      try {
          const croppedInputImage = await getCroppedBaseImage();
          const sketchBlob = getCompositeSketchData();
          
          const result = await interpretDirectorSketch(
              croppedInputImage || "", 
              sketchBlob,
              directorData?.cameraPrompt || "Cinematic movement",
              directorData?.supplementalPrompt || "",
              getFocusStr(),
              directorData?.endFrameUrl
          );

          onUpdate(node.id, { 
              directorData: { 
                  ...directorData, 
                  isProcessing: false, 
                  interpretedPrompt: result, 
                  progressStep: undefined 
              } 
          });
      } catch (err: any) {
          onUpdate(node.id, { 
              error: err.message,
              directorData: { ...directorData, isProcessing: false, progressStep: undefined } 
          });
      }
  };

  // --- Step 2: Generate Video (Uses existing prompt if available) ---
  const handleGenerate = async () => {
      if (!directorData?.inputImageUrl) return;

      // Clear previous errors and set processing
      onUpdate(node.id, { error: undefined, directorData: { ...directorData, isProcessing: true, progressStep: 'Initializing...' } });

      try {
          const depthStr = "Depth of Field Intensity: 5/10";
          const bokehStr = "Bokeh Shape: Circular";

          // Step 1: Get the cropped version of the base image
          onUpdate(node.id, { directorData: { ...directorData, isProcessing: true, progressStep: 'Preparing Images...' } });
          const croppedInputImage = await getCroppedBaseImage();

          // Step 2: Get the sketch overlay
          const sketchBlob = getCompositeSketchData();

          // Step 3: Send to API
          const { videoUrl, interpretedPrompt: newPrompt } = await generateDirectedVideo(
              croppedInputImage || "", 
              sketchBlob,
              directorData?.cameraPrompt || "Cinematic movement",
              directorData?.supplementalPrompt || "",
              getFocusStr(),
              depthStr,
              bokehStr,
              (status) => onUpdate(node.id, { directorData: { ...directorData, isProcessing: true, progressStep: status } }),
              directorData?.endFrameUrl,
              aspectRatio,
              resolution, // Pass resolution
              directorData?.interpretedPrompt // Pass the cached prompt if available
          );

          onUpdate(node.id, { 
              directorData: { 
                  ...directorData, 
                  isProcessing: false, 
                  generatedVideoUrl: videoUrl, 
                  interpretedPrompt: newPrompt, // Save the prompt for next time!
                  progressStep: undefined 
              } 
          });

      } catch (err: any) {
          onUpdate(node.id, { 
              error: err.message,
              directorData: { ...directorData, isProcessing: false, progressStep: undefined } 
          });
      }
  };

  // Determine UI container size preserving aspect ratio
  const uiWidth = 600;
  const maxUIHeight = 500;
  let finalUIWidth = uiWidth;
  let finalUIHeight = uiWidth / (ratioConfig.w / ratioConfig.h);
  
  if (finalUIHeight > maxUIHeight) {
      finalUIHeight = maxUIHeight;
      finalUIWidth = maxUIHeight * (ratioConfig.w / ratioConfig.h);
  }

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Input Port - START FRAME (Top) */}
      <div 
        className="absolute -left-3 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        style={{ top: '80px' }}
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'in', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'in', true)}
        title="Input: Start Frame"
      >
        <div className={`w-4 h-4 rounded-full border border-white shadow-md transition-colors duration-300 ${hasStartFrame ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.6)]' : 'bg-gray-600'}`}></div>
        <span className="absolute left-5 text-[9px] font-bold text-gray-400 bg-black/90 px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap border border-gray-700">Start Frame</span>
      </div>

       {/* Input Port - END FRAME (Bottom) */}
       <div 
        className="absolute -left-3 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        style={{ top: '160px' }}
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'end', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'end', true)}
        title="Input: End Frame (Optional)"
      >
        <div className={`w-4 h-4 rounded-full border border-white shadow-md transition-colors duration-300 ${hasEndFrame ? 'bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.6)]' : 'bg-gray-600'}`}></div>
        <span className="absolute left-5 text-[9px] font-bold text-gray-400 bg-black/90 px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap border border-gray-700">End Frame</span>
      </div>

      {/* Output Port - New */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'out', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'out', false)}
         title="Output: Use Generated Video Frame"
      >
          <div className="w-5 h-5 rounded-full bg-yellow-500 border-2 border-white shadow-md"></div>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        {/* Header */}
        <div className="bg-yellow-800/20 border-b border-yellow-800/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing flex-none pl-6 h-12">
            <span className="text-yellow-500 font-bold text-sm uppercase tracking-wider select-text flex items-center gap-2">
                🕴️ Director
            </span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-h-0 bg-black/40">
            {/* Viewport Area */}
            <div className="flex justify-center bg-black border-b border-gray-800 group/viewport relative overflow-hidden">
                <div 
                    className="relative bg-neutral-900 overflow-hidden"
                    style={{ 
                        width: finalUIWidth, 
                        height: finalUIHeight 
                    }}
                >
                    {!directorData?.inputImageUrl ? (
                        <div className="w-full h-full flex flex-col items-center justify-center text-gray-600 text-xs">
                            <span>Connect Start Frame</span>
                            <span className="text-[9px] mt-1">Image input required</span>
                        </div>
                    ) : (
                        <>
                            <img 
                                src={directorData.inputImageUrl} 
                                className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-80" 
                                alt="Reference" 
                            />
                            
                            <canvas
                                ref={canvasRef}
                                width={finalUIWidth}
                                height={finalUIHeight}
                                className={`absolute inset-0 w-full h-full z-10 nodrag 
                                    ${(focusModeActive || textModeActive) ? 'cursor-crosshair' : (isDrawing ? 'cursor-grabbing' : 'cursor-default')}`}
                                onMouseDown={(focusModeActive || textModeActive) ? undefined : startDrawing}
                                onMouseMove={(focusModeActive || textModeActive) ? undefined : draw}
                                onMouseUp={(focusModeActive || textModeActive) ? undefined : stopDrawing}
                                onMouseLeave={(focusModeActive || textModeActive) ? undefined : stopDrawing}
                                onClick={handleCanvasClick}
                            />

                            {/* Text Overlays */}
                            {labels.map((label) => (
                                <div
                                    key={label.id}
                                    className="absolute transform -translate-x-1/2 -translate-y-1/2 z-20 group/label"
                                    style={{ left: `${label.x}%`, top: `${label.y}%` }}
                                >
                                    <span className="text-red-500 font-bold text-sm drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)] whitespace-nowrap cursor-default pointer-events-auto select-none">
                                        {label.text}
                                    </span>
                                    <button
                                        className="absolute -top-3 -right-3 bg-red-900 text-white w-3 h-3 flex items-center justify-center rounded-full text-[8px] opacity-0 group-hover/label:opacity-100 cursor-pointer pointer-events-auto hover:bg-red-700"
                                        onClick={(e) => { e.stopPropagation(); handleDeleteLabel(label.id); }}
                                    >
                                        ✕
                                    </button>
                                </div>
                            ))}

                            {/* Focus Indicators */}
                            {directorData?.focusPoint && (
                                <div 
                                    className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 border-2 border-green-500 rounded-full z-20 pointer-events-none flex items-center justify-center shadow-[0_0_5px_rgba(0,255,0,0.8)]"
                                    style={{ left: `${directorData.focusPoint.x}%`, top: `${directorData.focusPoint.y}%` }}
                                >
                                    <div className="w-0.5 h-0.5 bg-green-500 rounded-full"></div>
                                </div>
                            )}
                            {directorData?.focusEnd && (
                                <div 
                                    className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 border-2 border-blue-500 rounded-full z-20 pointer-events-none flex items-center justify-center shadow-[0_0_5px_rgba(59,130,246,0.8)]"
                                    style={{ left: `${directorData.focusEnd.x}%`, top: `${directorData.focusEnd.y}%` }}
                                >
                                    <div className="w-0.5 h-0.5 bg-blue-500 rounded-full"></div>
                                </div>
                            )}

                            {/* Status Overlay */}
                            <div className="absolute top-2 right-2 z-20 flex flex-col gap-1 items-end pointer-events-none">
                                {hasStartFrame && (
                                    <div className="bg-green-900/80 border border-green-500 rounded px-1.5 py-0.5 flex items-center gap-1.5 animate-in fade-in zoom-in">
                                        <div className="w-1.5 h-1.5 rounded-full bg-green-400 shadow-[0_0_5px_rgba(74,222,128,0.8)]"></div>
                                        <span className="text-[9px] text-green-200 font-bold uppercase tracking-wide">Start Linked</span>
                                    </div>
                                )}
                                {hasEndFrame && (
                                    <div className="bg-purple-900/80 border border-purple-500 rounded px-1.5 py-0.5 flex items-center gap-1.5 animate-in fade-in zoom-in">
                                        <div className="w-1.5 h-1.5 rounded-full bg-purple-400 shadow-[0_0_5px_rgba(192,132,252,0.8)]"></div>
                                        <span className="text-[9px] text-purple-200 font-bold uppercase tracking-wide">End Linked</span>
                                    </div>
                                )}
                            </div>

                            {/* Processing Overlay */}
                            {processing && (
                                <div className="absolute inset-0 bg-black/80 z-30 flex flex-col items-center justify-center text-yellow-500 animate-pulse">
                                    <span className="text-2xl mb-2">🎬</span>
                                    <span className="text-xs font-bold uppercase tracking-widest">{directorData.progressStep || 'Processing'}</span>
                                </div>
                            )}

                            {/* Result Video Overlay */}
                            {!processing && directorData?.generatedVideoUrl && (
                                <div 
                                    className="absolute inset-0 z-40 bg-black group/video"
                                >
                                    <video 
                                        ref={videoRef}
                                        src={directorData.generatedVideoUrl} 
                                        controls 
                                        autoPlay 
                                        loop 
                                        className="w-full h-full object-contain pointer-events-auto"
                                    />
                                    
                                    {/* Video Toolbar */}
                                    <div className="absolute top-2 right-2 flex flex-col gap-2 items-end z-50 opacity-0 group-hover/video:opacity-100 transition-opacity">
                                        <button 
                                            className="bg-black/50 text-white text-[10px] px-2 py-1 rounded hover:bg-red-600 transition-colors border border-white/20 pointer-events-auto"
                                            onClick={() => onUpdate(node.id, { directorData: { ...directorData, generatedVideoUrl: undefined } })}
                                        >
                                            ✕ Close
                                        </button>
                                        
                                        <div className="bg-black/80 rounded border border-gray-700 p-1 flex flex-col gap-1 pointer-events-auto">
                                            <button 
                                                className="bg-gray-700 hover:bg-gray-600 text-white text-[10px] px-2 py-1 rounded transition-colors flex items-center gap-1"
                                                onClick={() => captureVideoFrame()}
                                            >
                                                <span>📸</span> Snap Frame
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                    
                    {/* Canvas Tools Overlay */}
                    <div className="absolute top-2 left-2 flex flex-col gap-2 z-20 opacity-0 group-hover/viewport:opacity-100 transition-opacity">
                        <div className="flex gap-1 bg-black/60 p-1 rounded border border-gray-700">
                            {COLORS.map(c => (
                                <button
                                    key={c.id}
                                    className={`w-4 h-4 rounded-full border border-black/50 hover:scale-125 transition-transform ${activeColor === c.hex ? 'ring-1 ring-white' : ''}`}
                                    style={{ backgroundColor: c.hex }}
                                    onClick={() => setActiveColor(c.hex)}
                                    title={c.id}
                                />
                            ))}
                        </div>

                        <div className="flex gap-1">
                            <button 
                                className="bg-black/60 text-red-400 p-1.5 rounded border border-gray-700 hover:bg-black hover:text-red-300 text-xs"
                                onClick={clearCanvas}
                                title="Clear All"
                            >
                                🗑️
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Controls */}
            <div className="flex-1 p-3 flex flex-col gap-3 overflow-y-auto custom-scrollbar nodrag">
                
                {/* Camera Prompt */}
                <div>
                    <label className="text-[10px] text-gray-500 uppercase font-bold block mb-1">Camera Movement</label>
                    <input 
                        className="w-full bg-black/20 border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-200 focus:border-yellow-600 focus:outline-none placeholder-gray-600"
                        placeholder="e.g. Pan Right, Zoom In slow, Handheld shake..."
                        value={directorData?.cameraPrompt || ''}
                        onChange={(e) => onUpdate(node.id, { directorData: { ...directorData, cameraPrompt: e.target.value } })}
                        disabled={processing || node.locked}
                        onPointerDown={(e) => e.stopPropagation()}
                    />
                </div>

                {/* Supplemental Prompt */}
                <div>
                    <label className="text-[10px] text-gray-500 uppercase font-bold block mb-1">Sketch Context</label>
                    <textarea 
                        className="w-full h-12 bg-black/20 border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-200 focus:border-yellow-600 focus:outline-none placeholder-gray-600 resize-none"
                        placeholder="Explain your drawing. E.g. 'Red arrow is movement'..."
                        value={directorData?.supplementalPrompt || ''}
                        onChange={(e) => onUpdate(node.id, { directorData: { ...directorData, supplementalPrompt: e.target.value } })}
                        disabled={processing || node.locked}
                        onPointerDown={(e) => e.stopPropagation()}
                    />
                </div>

                {/* Interpreted Prompt (Read-only / Editable) */}
                <div className="animate-in fade-in zoom-in">
                    <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] text-green-500 uppercase font-bold flex items-center gap-2">
                            AI Interpretation
                            {interpretedPrompt && <span className="text-[8px] bg-green-900/50 text-green-300 px-1 rounded">CACHED</span>}
                        </label>
                        <button 
                            className={`text-[9px] px-2 py-0.5 rounded uppercase font-bold transition-colors
                                ${!directorData?.inputImageUrl 
                                    ? 'text-gray-600 cursor-not-allowed'
                                    : 'bg-green-800 hover:bg-green-700 text-white'}`}
                            onClick={handleAnalyzeSketch}
                            disabled={processing || !directorData?.inputImageUrl}
                            title="Run Vision API to interpret sketch (Saves Video quota)"
                        >
                            🪄 Analyze Sketch
                        </button>
                    </div>
                    <textarea
                        className="w-full h-16 bg-black/40 border border-green-900/50 rounded px-2 py-1.5 text-[10px] text-green-100 focus:border-green-500 focus:outline-none resize-none font-mono placeholder-green-900/50"
                        value={interpretedPrompt}
                        placeholder="Interpretation will appear here. Click 'Analyze Sketch' to generate."
                        onChange={(e) => onUpdate(node.id, { directorData: { ...directorData, interpretedPrompt: e.target.value } })}
                        disabled={processing || node.locked}
                        onPointerDown={(e) => e.stopPropagation()}
                    />
                </div>

                {/* Tools Grid */}
                <div className="flex flex-col gap-2">
                        <label className="text-[10px] text-gray-500 uppercase font-bold block">Motion Tools</label>
                        <div className="grid grid-cols-2 gap-1 mb-1">
                            <button
                                className={`text-[9px] py-1 rounded border transition-colors ${focusMode === 'fixed' ? 'bg-yellow-900/40 border-yellow-600 text-yellow-500' : 'bg-black/20 border-gray-700 text-gray-500'}`}
                                onClick={() => onUpdate(node.id, { directorData: { ...directorData, focusMode: 'fixed' } })}
                            >
                                Fixed Focus
                            </button>
                            <button
                                className={`text-[9px] py-1 rounded border transition-colors ${focusMode === 'rack' ? 'bg-yellow-900/40 border-yellow-600 text-yellow-500' : 'bg-black/20 border-gray-700 text-gray-500'}`}
                                onClick={() => onUpdate(node.id, { directorData: { ...directorData, focusMode: 'rack' } })}
                            >
                                Rack Focus
                            </button>
                        </div>
                        <div className="flex gap-1">
                             <button 
                                className={`flex-1 text-[9px] py-1 rounded border border-dashed transition-colors flex items-center justify-center gap-1
                                    ${focusModeActive ? 'bg-green-900/30 border-green-500 text-green-400 animate-pulse' : 'border-gray-600 text-gray-400 hover:border-gray-400'}`}
                                onClick={() => {
                                    setFocusModeActive(!focusModeActive);
                                    setTextModeActive(false);
                                }}
                                disabled={processing || !directorData?.inputImageUrl}
                            >
                                {focusModeActive ? 'Click Point...' : '🎯 Set Focus'}
                            </button>
                            <button 
                                className={`flex-1 text-[9px] py-1 rounded border border-dashed transition-colors flex items-center justify-center gap-1
                                    ${textModeActive ? 'bg-red-900/30 border-red-500 text-red-400 animate-pulse' : 'border-gray-600 text-gray-400 hover:border-gray-400'}`}
                                onClick={() => {
                                    setTextModeActive(!textModeActive);
                                    setFocusModeActive(false);
                                }}
                                disabled={processing || !directorData?.inputImageUrl}
                            >
                                {textModeActive ? 'Click to Add...' : 'T Add Text'}
                            </button>
                        </div>
                </div>

                {/* Settings Grid: Aspect Ratio & Resolution */}
                <div className="pt-2 border-t border-gray-800 grid grid-cols-2 gap-2">
                    <div>
                        <label className="text-[10px] text-gray-500 uppercase font-bold block mb-1">Aspect Ratio</label>
                        <select
                            className="w-full bg-black/20 border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-200 focus:border-yellow-600 focus:outline-none"
                            value={aspectRatio}
                            onChange={(e) => onUpdate(node.id, { directorData: { ...directorData, aspectRatio: e.target.value as any } })}
                            disabled={processing || node.locked}
                        >
                            {ASPECT_RATIOS.map(r => (
                                <option key={r.id} value={r.id}>{r.label}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] text-gray-500 uppercase font-bold block mb-1">Resolution</label>
                        <select
                            className="w-full bg-black/20 border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-200 focus:border-yellow-600 focus:outline-none"
                            value={resolution}
                            onChange={(e) => onUpdate(node.id, { directorData: { ...directorData, resolution: e.target.value as any } })}
                            disabled={processing || node.locked}
                        >
                            <option value="720p">720p (Fast)</option>
                            <option value="1080p">1080p (HD)</option>
                        </select>
                    </div>
                </div>

                {/* Error Display */}
                {node.data.error && (
                    <div className="bg-red-900/30 border border-red-800 p-2 rounded text-[10px] text-red-300 mt-2">
                        {node.data.error}
                    </div>
                )}

                <div className="mt-2">
                    <button
                        className={`w-full py-2 rounded text-xs font-bold uppercase tracking-wider shadow-lg transition-all
                            ${processing || !directorData?.inputImageUrl
                                ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                                : 'bg-yellow-700 hover:bg-yellow-600 text-white hover:scale-[1.02]'}`}
                        onClick={handleGenerate}
                        disabled={processing || node.locked || !directorData?.inputImageUrl}
                    >
                        {processing ? 'Processing...' : hasEndFrame ? `Generate Transition (${resolution})` : interpretedPrompt ? `Generate Video (${resolution})` : `Auto-Generate (${resolution})`}
                    </button>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default DirectorNode;
