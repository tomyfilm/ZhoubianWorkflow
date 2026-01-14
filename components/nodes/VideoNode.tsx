import React, { useState, useRef } from 'react';
import { Node, StoryboardItem } from '../../types';

interface VideoNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onGeneratePreview: (id: string) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onCreateNodeFromCrop?: (id: string, croppedDataUrl: string) => void;
}

const VideoNode: React.FC<VideoNodeProps> = ({ 
    node, 
    onUpdate, 
    onGeneratePreview, 
    onToggleLock, 
    onPortMouseUp, 
    onPortMouseDown,
    onCreateNodeFromCrop
}) => {
  const { videoData } = node.data;
  const isPreviewLoading = videoData?.isPreviewLoading;
  const aspectRatio = videoData?.aspectRatio || '16:9';

  // Crop State
  const [isSelecting, setIsSelecting] = useState(false);
  const [selection, setSelection] = useState<{x: number, y: number, w: number, h: number} | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const startPosRef = useRef<{x: number, y: number} | null>(null);

  const getAspectRatioValue = () => {
      switch(aspectRatio) {
          case '16:9': return 16/9;
          case '9:16': return 9/16;
          case '1:1': return 1;
          case '2.39:1': return 2.39;
          default: return 16/9;
      }
  };

  const getAspectRatioClass = () => {
      switch(aspectRatio) {
          case '9:16': return 'aspect-[9/16]';
          case '1:1': return 'aspect-square';
          case '2.39:1': return 'aspect-[21/9]';
          case '16:9': 
          default: return 'aspect-video';
      }
  };

  const handleSave = () => {
      if (!videoData?.previewImageUrl) return;
      const link = document.createElement('a');
      link.href = videoData.previewImageUrl;
      link.download = `shot-preview-${node.id}-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  // --- Selection / Crop Logic ---
  const handleMouseDown = (e: React.MouseEvent) => {
      if (node.locked || isPreviewLoading || !videoData?.previewImageUrl) return;
      if (!containerRef.current) return;
      
      e.stopPropagation();
      e.preventDefault();
      
      const rect = containerRef.current.getBoundingClientRect();
      const scaleX = rect.width / containerRef.current.offsetWidth;
      const scaleY = rect.height / containerRef.current.offsetHeight;

      const x = (e.clientX - rect.left) / scaleX;
      const y = (e.clientY - rect.top) / scaleY;
      
      setIsSelecting(true);
      startPosRef.current = { x, y };
      setSelection({ x, y, w: 0, h: 0 });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
      if (!isSelecting || !startPosRef.current || !containerRef.current) return;
      
      e.stopPropagation();
      e.preventDefault();
      
      const rect = containerRef.current.getBoundingClientRect();
      const scaleX = rect.width / containerRef.current.offsetWidth;
      const scaleY = rect.height / containerRef.current.offsetHeight;

      const rawX = (e.clientX - rect.left) / scaleX;
      const rawY = (e.clientY - rect.top) / scaleY;
      
      const currentX = Math.max(0, Math.min(rawX, containerRef.current.offsetWidth));
      const currentY = Math.max(0, Math.min(rawY, containerRef.current.offsetHeight));
      
      const targetRatio = getAspectRatioValue();
      
      // Calculate width/height from drag
      let newW = Math.abs(currentX - startPosRef.current.x);
      let newH = newW / targetRatio; // Constraint height by width

      // Determine direction
      const dx = currentX - startPosRef.current.x;
      const dy = currentY - startPosRef.current.y; // Not directly used for size due to ratio constraint

      let newX = dx > 0 ? startPosRef.current.x : startPosRef.current.x - newW;
      let newY = dy > 0 ? startPosRef.current.y : startPosRef.current.y - newH;

      // Boundary check
      if (newX < 0) { newX = 0; }
      if (newY < 0) { newY = 0; }
      if (newX + newW > containerRef.current.offsetWidth) {
          // Constrain width to container
          newW = containerRef.current.offsetWidth - newX;
          newH = newW / targetRatio;
      }
      if (newY + newH > containerRef.current.offsetHeight) {
           // Constrain height to container
           newH = containerRef.current.offsetHeight - newY;
           newW = newH * targetRatio;
           // Re-adjust X if width changed and we were dragging left
           if (dx < 0) newX = startPosRef.current.x - newW;
      }

      setSelection({ x: newX, y: newY, w: newW, h: newH });
  };

  const handleMouseUp = (e: React.MouseEvent) => {
      if (!isSelecting) return;
      e.stopPropagation();
      setIsSelecting(false);
      startPosRef.current = null;
      if (selection && (selection.w < 20 || selection.h < 20)) {
          setSelection(null);
      }
  };

  const handleConfirmCrop = async () => {
      if (!selection || !imageRef.current || !containerRef.current || !onCreateNodeFromCrop) return;

      const img = imageRef.current;
      const container = containerRef.current;
      
      // The image fills the container in object-cover mode.
      // We need to map selection coordinates (relative to container) to image's natural coordinates.
      
      // Determine how the image is scaled in object-cover
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const containerRatio = container.clientWidth / container.clientHeight;
      
      let renderW, renderH, renderLeft, renderTop;
      
      if (imgRatio > containerRatio) {
          // Image is wider than container: Height matches, Width is cropped
          renderH = container.clientHeight;
          renderW = renderH * imgRatio;
          renderTop = 0;
          renderLeft = (container.clientWidth - renderW) / 2;
      } else {
          // Image is taller than container: Width matches, Height is cropped
          renderW = container.clientWidth;
          renderH = renderW / imgRatio;
          renderLeft = 0;
          renderTop = (container.clientHeight - renderH) / 2;
      }

      // Selection coords are relative to container (0,0 is top-left of container)
      // Image render coords (renderLeft, renderTop) are relative to container
      
      // 1. Calculate selection relative to the Rendered Image Rect
      const selRelX = selection.x - renderLeft;
      const selRelY = selection.y - renderTop;

      // 2. Map to Natural Image Dimensions
      const scale = img.naturalWidth / renderW; // same as naturalHeight / renderH
      
      const naturalX = selRelX * scale;
      const naturalY = selRelY * scale;
      const naturalW = selection.w * scale;
      const naturalH = selection.h * scale;

      const canvas = document.createElement('canvas');
      canvas.width = naturalW;
      canvas.height = naturalH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, naturalX, naturalY, naturalW, naturalH, 0, 0, naturalW, naturalH);
      
      const dataUrl = canvas.toDataURL('image/png');
      onCreateNodeFromCrop(node.id, dataUrl);
      setSelection(null);
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* --- INPUT PORTS (Spaced out for cleaner wiring) --- */}
      
      {/* Lens Input - NEW */}
      <div 
        className="absolute -left-3 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        style={{ top: '35px' }} 
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'lens', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'lens', true)}
        title="Input: Optics/Lens Control"
      >
        <div className="w-4 h-4 rounded-full bg-teal-500 border border-white shadow-md"></div>
        <span className="absolute left-5 text-[9px] font-bold text-teal-300 bg-black/90 px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap border border-gray-700">Lens</span>
      </div>

      <div 
        className="absolute -left-3 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        style={{ top: '80px' }} 
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'scene', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'scene', true)}
        title="Input: Scene / Background"
      >
        <div className="w-4 h-4 rounded-full bg-orange-600 border border-white shadow-md"></div>
        <span className="absolute left-5 text-[9px] font-bold text-gray-400 bg-black/90 px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap border border-gray-700">Scene</span>
      </div>
      <div 
        className="absolute -left-3 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        style={{ top: '160px' }}
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'main', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'main', true)}
        title="Input: Main Character"
      >
        <div className="w-4 h-4 rounded-full bg-pink-500 border border-white shadow-md"></div>
        <span className="absolute left-5 text-[9px] font-bold text-gray-400 bg-black/90 px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap border border-gray-700">Main Char</span>
      </div>
      <div 
        className="absolute -left-3 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        style={{ top: '240px' }}
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'support', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'support', true)}
        title="Input: Support Character"
      >
        <div className="w-4 h-4 rounded-full bg-purple-500 border border-white shadow-md"></div>
        <span className="absolute left-5 text-[9px] font-bold text-gray-400 bg-black/90 px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap border border-gray-700">Supp. Char</span>
      </div>

      {/* --- OUTPUT PORT --- */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'image', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'image', false)}
         title="Image Output"
      >
          <div className="w-5 h-5 rounded-full bg-red-400 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-red-300 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Image Out</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        {/* Header */}
        <div className="bg-red-900/20 border-b border-red-900/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing flex-none pl-6 h-12">
            <span className="text-red-400 font-bold text-sm uppercase tracking-wider select-text">Multimodal Shot</span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
        </div>

        <div className="flex-1 flex flex-col bg-black/40 min-h-0 overflow-y-auto custom-scrollbar">
            {/* Error Banner */}
            {node.data.error && (
                <div className="bg-red-900/90 border-b border-red-700 p-2 text-red-100 text-[10px] animate-in fade-in slide-in-from-top-2 relative">
                    <span className="font-bold mr-1">⚠️ Error:</span> {node.data.error}
                    <button 
                        className="absolute top-1 right-1 text-red-300 hover:text-white"
                        onClick={() => onUpdate(node.id, { error: undefined })}
                    >✕</button>
                </div>
            )}
            
            {/* Top Controls: Model & Aspect Ratio */}
            <div className="p-3 border-b border-gray-800 bg-black/20 nodrag grid grid-cols-2 gap-3">
                 <div>
                    <label className="text-[10px] text-gray-500 uppercase font-bold block mb-1.5">Model (Image)</label>
                    <select 
                        className="w-full bg-black/50 text-xs text-gray-300 border border-gray-700 rounded px-2 py-1.5 focus:border-red-500 focus:outline-none"
                        value={videoData?.selectedModel || 'gemini-2.5-flash-image'}
                        onChange={(e) => onUpdate(node.id, { videoData: { ...videoData, selectedModel: e.target.value } })}
                        disabled={node.locked}
                    >
                        <option value="gemini-2.5-flash-image">Gemini Flash (Fast)</option>
                        <option value="gemini-3-pro-image-preview">Gemini 3 Pro (2K)</option>
                    </select>
                 </div>
                 <div>
                    <label className="text-[10px] text-gray-500 uppercase font-bold block mb-1.5">Aspect Ratio</label>
                    <select 
                        className="w-full bg-black/50 text-xs text-gray-300 border border-gray-700 rounded px-2 py-1.5 focus:border-red-500 focus:outline-none"
                        value={videoData?.aspectRatio || '16:9'}
                        onChange={(e) => onUpdate(node.id, { videoData: { ...videoData, aspectRatio: e.target.value as any } })}
                        disabled={node.locked}
                    >
                        <option value="16:9">16:9 (Landscape)</option>
                        <option value="9:16">9:16 (Portrait)</option>
                        <option value="1:1">1:1 (Square)</option>
                        <option value="2.39:1">2.39:1 (Cinema)</option>
                    </select>
                 </div>
            </div>

            {/* Character Binding Inputs */}
            <div className="p-3 border-b border-gray-800 bg-black/20 nodrag">
                <label className="text-[10px] text-gray-400 uppercase font-bold block mb-2">
                    Character Identity Binding
                </label>
                <div className="flex gap-2 mb-2">
                    <div className="flex-1">
                        <input
                            className="w-full bg-black/50 border border-pink-900/50 text-pink-200 text-xs rounded px-2 py-1.5 focus:border-pink-500 focus:outline-none placeholder-pink-900/50"
                            placeholder="Main Char Name (e.g. Neo)"
                            value={videoData?.mainCharName || ''}
                            onChange={(e) => onUpdate(node.id, { videoData: { ...videoData, mainCharName: e.target.value } })}
                            disabled={node.locked || isPreviewLoading}
                        />
                    </div>
                    <div className="flex-1">
                         <input
                            className="w-full bg-black/50 border border-purple-900/50 text-purple-200 text-xs rounded px-2 py-1.5 focus:border-purple-500 focus:outline-none placeholder-purple-900/50"
                            placeholder="Supp. Char Name (e.g. Smith)"
                            value={videoData?.supportCharName || ''}
                            onChange={(e) => onUpdate(node.id, { videoData: { ...videoData, supportCharName: e.target.value } })}
                            disabled={node.locked || isPreviewLoading}
                        />
                    </div>
                </div>
            </div>

            {/* Prompt Input */}
            <div className="p-3 border-b border-gray-800 bg-black/20 nodrag">
                <label className="text-[10px] text-gray-400 uppercase font-bold block mb-1.5">
                    Visual Prompt / Shot Description
                </label>
                <textarea
                    className="w-full h-24 bg-black/50 border border-gray-700 text-gray-200 text-xs rounded px-2 py-1.5 focus:border-red-500 focus:outline-none resize-none placeholder-gray-600 font-mono"
                    placeholder="Describe the shot, action, and composition..."
                    value={videoData?.prompt || ''}
                    onChange={(e) => onUpdate(node.id, { videoData: { ...videoData, prompt: e.target.value } })}
                    disabled={node.locked || isPreviewLoading}
                    onPointerDown={(e) => e.stopPropagation()} 
                />
            </div>
            
            {/* Psychology Input */}
            <div className="p-3 border-b border-gray-800 bg-black/20 nodrag">
                <label className="text-[10px] text-pink-400 uppercase font-bold block mb-1.5">
                    Character Psychology / Emotion
                </label>
                <textarea
                    className="w-full h-16 bg-black/50 border border-gray-700 text-gray-300 text-xs rounded px-2 py-1.5 focus:border-pink-500 focus:outline-none resize-none placeholder-gray-600"
                    placeholder="Describe internal thoughts or emotions to guide facial expressions..."
                    value={videoData?.emotionPrompt || ''}
                    onChange={(e) => onUpdate(node.id, { videoData: { ...videoData, emotionPrompt: e.target.value } })}
                    disabled={node.locked || isPreviewLoading}
                    onPointerDown={(e) => e.stopPropagation()} 
                />
            </div>

            {/* Preview Area (Still Frame) */}
            <div className="flex-1 p-3 flex flex-col gap-2 relative">
                <div className="flex justify-between items-center mb-1">
                     <span className="text-[10px] text-red-400 uppercase font-bold tracking-wider">Composition</span>
                     <div className="flex gap-2">
                         <button
                            className={`px-3 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider transition-colors
                                ${!videoData?.previewImageUrl || isPreviewLoading
                                    ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                                    : 'bg-gray-700 hover:bg-gray-600 text-white'}`}
                            onClick={handleSave}
                            disabled={!videoData?.previewImageUrl || isPreviewLoading}
                            title="Download Image"
                         >
                            💾 Save
                         </button>
                         <button
                            className={`px-4 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider transition-colors
                                ${isPreviewLoading 
                                    ? 'bg-red-900/30 text-red-500 cursor-not-allowed' 
                                    : 'bg-red-700 hover:bg-red-600 text-white shadow-lg'}`}
                            onClick={() => onGeneratePreview(node.id)}
                            disabled={isPreviewLoading || node.locked}
                         >
                            {isPreviewLoading ? 'Rendering...' : 'Generate Shot'}
                         </button>
                     </div>
                </div>
                
                <div 
                    ref={containerRef}
                    className={`w-full bg-black rounded border border-gray-800 overflow-hidden relative group transition-all duration-300 ${getAspectRatioClass()} ${!isPreviewLoading && videoData?.previewImageUrl ? 'cursor-crosshair' : ''}`}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                >
                    {selection && (
                        <div 
                            className="absolute border-2 border-red-500 bg-red-500/10 z-20 pointer-events-none"
                            style={{ left: selection.x, top: selection.y, width: selection.w, height: selection.h }}
                        />
                    )}
                    {selection && selection.w > 20 && (
                        <div 
                            className="absolute z-30 transform -translate-x-1/2"
                            style={{ left: selection.x + selection.w / 2, top: selection.y + selection.h + 5 }}
                        >
                            <button
                                className="bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold px-3 py-1 rounded shadow-lg whitespace-nowrap animate-in fade-in zoom-in duration-200"
                                onMouseDown={(e) => { e.stopPropagation(); handleConfirmCrop(); }}
                            >
                                Crop to New Shot
                            </button>
                        </div>
                    )}

                    {isPreviewLoading ? (
                        <div className="w-full h-full flex items-center justify-center text-red-500 animate-pulse text-xs">Processing...</div>
                    ) : videoData?.previewImageUrl ? (
                        <img 
                            ref={imageRef}
                            src={videoData.previewImageUrl} 
                            className="w-full h-full object-cover pointer-events-none" 
                            alt="Preview" 
                        />
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-gray-700 text-xs italic p-4 text-center">
                            <span>Connect Inputs</span>
                            <span className="text-[9px] opacity-50 mt-1">Scene • Character</span>
                        </div>
                    )}
                </div>
                <div className="text-[9px] text-gray-500 text-center mt-1">
                   Draw box on image to refine/zoom into new node
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default VideoNode;