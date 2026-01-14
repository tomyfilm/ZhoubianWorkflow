
import React, { useState, useRef, useEffect } from 'react';
import { Node } from '../../types';

interface ImageNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onGenerate: (id: string) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onCreateNodeFromCrop?: (id: string, croppedDataUrl: string) => void;
}

const ImageNode: React.FC<ImageNodeProps> = ({ node, onUpdate, onGenerate, onToggleLock, onPortMouseUp, onPortMouseDown, onCreateNodeFromCrop }) => {
  const { imageData, isLoading, error } = node.data;
  // Default to character if undefined, or respect current value
  const currentSourceType = imageData?.sourceType || 'character';
  const isCharacter = currentSourceType === 'character';
  const isScene = currentSourceType === 'scene';
  
  const hasSnapshot = !!imageData?.snapshotUrl;
  
  const [isComparing, setIsComparing] = useState(false);
  
  // Selection / Crop State
  const [isSelecting, setIsSelecting] = useState(false);
  const [selection, setSelection] = useState<{x: number, y: number, w: number, h: number} | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const startPosRef = useRef<{x: number, y: number} | null>(null);

  const models = [
    { id: 'gemini-2.5-flash-image', name: 'Gemini 2.5 Flash Image' },
    { id: 'gemini-3-pro-image-preview', name: 'Gemini 3 Pro Image' },
    { id: 'imagen-3.0-generate-001', name: 'Imagen 3' }
  ];

  const getAngleDescription = (angle: number) => {
      if (angle >= 315 || angle < 45) return "Front View";
      if (angle >= 45 && angle < 135) return "Left Profile";
      if (angle >= 135 && angle < 225) return "Back View";
      if (angle >= 225 && angle < 315) return "Right Profile";
      return "Front View";
  };

  const getShotScaleDescription = (scale: number) => {
      const scales = ['Full Body', '3/4 Knees', 'Half Waist', 'Chest Up', 'Head', 'Macro'];
      return scales[scale] || 'Chest Up';
  };

  const handleSnapshot = () => {
    if (imageData?.imageUrl) {
        onUpdate(node.id, { 
            imageData: { ...imageData, snapshotUrl: imageData.imageUrl } 
        });
    }
  };

  const handleRestore = () => {
    if (imageData?.snapshotUrl) {
        onUpdate(node.id, { 
            imageData: { ...imageData, imageUrl: imageData.snapshotUrl } 
        });
    }
  };

  const handleSave = () => {
      if (!imageData?.imageUrl) return;
      const link = document.createElement('a');
      link.href = imageData.imageUrl;
      link.download = `nuke-gen-${node.id}-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  // --- Selection Logic ---

  const handleMouseDown = (e: React.MouseEvent) => {
      if (node.locked || isLoading || !imageData?.imageUrl || isComparing) return;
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
      
      const newX = Math.min(startPosRef.current.x, currentX);
      const newY = Math.min(startPosRef.current.y, currentY);
      const newW = Math.abs(currentX - startPosRef.current.x);
      const newH = Math.abs(currentY - startPosRef.current.y);
      
      setSelection({ x: newX, y: newY, w: newW, h: newH });
  };

  const handleMouseUp = (e: React.MouseEvent) => {
      if (!isSelecting) return;
      e.stopPropagation();
      setIsSelecting(false);
      startPosRef.current = null;
      if (selection && (selection.w < 10 || selection.h < 10)) {
          setSelection(null);
      }
  };

  const handleConfirmCrop = async () => {
      if (!selection || !imageRef.current || !containerRef.current || !onCreateNodeFromCrop) return;

      const img = imageRef.current;
      const container = containerRef.current;
      
      // Calculate rendered dimensions of the image (object-contain)
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const containerRatio = container.clientWidth / container.clientHeight;
      
      let renderW, renderH, renderLeft, renderTop;
      
      if (imgRatio > containerRatio) {
          // Image fits width
          renderW = container.clientWidth;
          renderH = renderW / imgRatio;
          renderLeft = 0;
          renderTop = (container.clientHeight - renderH) / 2;
      } else {
          // Image fits height
          renderH = container.clientHeight;
          renderW = renderH * imgRatio;
          renderTop = 0;
          renderLeft = (container.clientWidth - renderW) / 2;
      }

      // Intersect selection with rendered image area
      const cropX = Math.max(selection.x, renderLeft);
      const cropY = Math.max(selection.y, renderTop);
      const cropR = Math.min(selection.x + selection.w, renderLeft + renderW);
      const cropB = Math.min(selection.y + selection.h, renderTop + renderH);
      
      const cropW = cropR - cropX;
      const cropH = cropB - cropY;

      if (cropW <= 0 || cropH <= 0) {
          setSelection(null);
          return;
      }

      // Map to natural image coordinates
      const scaleX = img.naturalWidth / renderW;
      const scaleY = img.naturalHeight / renderH;

      const finalX = (cropX - renderLeft) * scaleX;
      const finalY = (cropY - renderTop) * scaleY;
      const finalW = cropW * scaleX;
      const finalH = cropH * scaleY;

      const canvas = document.createElement('canvas');
      canvas.width = finalW;
      canvas.height = finalH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, finalX, finalY, finalW, finalH, 0, 0, finalW, finalH);
      
      const dataUrl = canvas.toDataURL('image/png');
      onCreateNodeFromCrop(node.id, dataUrl);
      setSelection(null);
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Input Ports */}
      <div 
        className="absolute -left-3 top-3 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'in', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'in', true)}
        title="Input"
      >
        <div className="w-5 h-5 rounded-full bg-cyan-500 border-2 border-white shadow-md"></div>
      </div>
      <div 
        className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'control', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'control', true)}
        title="Control Input"
      >
        <div className="w-5 h-5 rounded-full bg-indigo-500 border-2 border-white shadow-md"></div>
      </div>

      {/* Output Port */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'image', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'image', false)}
         title="Image Output"
      >
          <div className="w-5 h-5 rounded-full bg-cyan-300 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-cyan-300 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Image Out</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
          {/* Header */}
          <div className="bg-cyan-900/20 border-b border-cyan-900/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing flex-none pl-6">
             <span className="text-cyan-400 font-bold text-sm uppercase tracking-wider select-text">{node.label}</span>
             <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
          </div>

          <div className="flex-1 flex flex-col bg-black/40 relative min-h-0">
              {/* Image Area */}
              <div 
                ref={containerRef}
                className={`flex-1 flex items-center justify-center overflow-hidden bg-neutral-900 relative w-full min-h-0 select-none ${!isLoading && !node.locked ? 'cursor-crosshair' : ''}`}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
              >
                  {selection && (
                      <div 
                        className="absolute border-2 border-nuke-accent bg-nuke-accent/20 z-20 pointer-events-none"
                        style={{ left: selection.x, top: selection.y, width: selection.w, height: selection.h }}
                      />
                  )}
                  {selection && selection.w > 0 && (
                      <div 
                        className="absolute z-30 transform -translate-x-1/2"
                        style={{ left: selection.x + selection.w / 2, top: selection.y + selection.h + 10 }}
                      >
                          <button
                            className="bg-nuke-accent hover:bg-orange-400 text-black text-xs font-bold px-3 py-1 rounded shadow-lg whitespace-nowrap animate-in fade-in zoom-in duration-200"
                            onMouseDown={(e) => { e.stopPropagation(); handleConfirmCrop(); }}
                          >
                              Create New Node
                          </button>
                      </div>
                  )}

                  {isComparing && hasSnapshot ? (
                      <div className="flex w-full h-full pointer-events-none">
                          <div className="w-1/2 h-full border-r-2 border-nuke-accent relative overflow-hidden bg-black">
                              <div className="absolute top-2 left-2 bg-black/70 text-cyan-400 text-[9px] px-1.5 py-0.5 rounded z-10 border border-cyan-900 font-bold tracking-wider">NEW</div>
                              {isLoading ? (
                                  <div className="w-full h-full flex items-center justify-center bg-black">
                                      <div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
                                  </div>
                              ) : (
                                  <img src={imageData?.imageUrl} className="w-full h-full object-contain" />
                              )}
                          </div>
                          <div className="w-1/2 h-full relative overflow-hidden bg-black/20">
                              <div className="absolute top-2 right-2 bg-black/70 text-yellow-400 text-[9px] px-1.5 py-0.5 rounded z-10 border border-yellow-900 font-bold tracking-wider">SNAPSHOT</div>
                              <img src={imageData?.snapshotUrl} className="w-full h-full object-contain opacity-80 grayscale-[0.3]" />
                          </div>
                      </div>
                  ) : (
                      <>
                        {isLoading ? (
                            <div className="flex flex-col items-center gap-2 text-cyan-500 animate-pulse p-4 pointer-events-none">
                                <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
                                <span className="text-xs uppercase font-bold tracking-wider">Rendering...</span>
                            </div>
                        ) : imageData?.imageUrl ? (
                            <img 
                                ref={imageRef}
                                src={imageData.imageUrl} 
                                alt="Generated" 
                                className="w-full h-full object-contain pointer-events-none" 
                            />
                        ) : (
                            <div className="text-gray-600 text-xs text-center px-8 pointer-events-none">
                                Connect to a Character or Scene node to generate visuals.
                            </div>
                        )}
                      </>
                  )}
                  {error && (
                      <div className="absolute bottom-2 left-2 right-2 bg-red-900/90 text-red-200 text-[10px] p-2 rounded border border-red-700 backdrop-blur-sm shadow-lg z-20 pointer-events-none">
                          {error}
                      </div>
                  )}
              </div>

              {/* Controls */}
              <div className="flex-none p-3 border-t border-gray-800 bg-nuke-panel nodrag flex flex-col gap-3 z-10">
                  {/* ... Toolbar ... */}
                  <div className="flex gap-1 justify-between bg-black/30 p-1 rounded border border-gray-800">
                      <button 
                          className="flex-1 text-[9px] uppercase font-bold py-1.5 rounded text-gray-300 hover:bg-gray-700 hover:text-white transition-colors flex items-center justify-center gap-1"
                          onClick={handleSave}
                          disabled={!imageData?.imageUrl || isLoading}
                      >
                          <span>💾</span> Save
                      </button>
                      <button 
                          className="flex-1 text-[9px] uppercase font-bold py-1.5 rounded text-gray-300 hover:bg-gray-700 hover:text-white transition-colors flex items-center justify-center gap-1 border-l border-gray-800"
                          onClick={handleSnapshot}
                          disabled={!imageData?.imageUrl || isLoading}
                      >
                          <span>📷</span> Snap
                      </button>
                      <button 
                          className={`flex-1 text-[9px] uppercase font-bold py-1.5 rounded transition-colors flex items-center justify-center gap-1 border-x border-gray-800
                              ${hasSnapshot 
                                  ? 'text-yellow-500 hover:bg-yellow-900/30 hover:text-yellow-400 cursor-pointer active:scale-95' 
                                  : 'text-gray-600 cursor-not-allowed'}`}
                          onMouseDown={() => hasSnapshot && setIsComparing(true)}
                          onMouseUp={() => setIsComparing(false)}
                          onMouseLeave={() => setIsComparing(false)}
                          disabled={!hasSnapshot}
                      >
                          <span>🆚</span> Compare
                      </button>
                      <button 
                          className={`flex-1 text-[9px] uppercase font-bold py-1.5 rounded transition-colors flex items-center justify-center gap-1
                              ${hasSnapshot 
                                  ? 'text-red-400 hover:bg-red-900/30 hover:text-red-300 cursor-pointer' 
                                  : 'text-gray-600 cursor-not-allowed'}`}
                          onClick={handleRestore}
                          disabled={!hasSnapshot || isLoading || node.locked}
                      >
                          <span>↩️</span> Restore
                      </button>
                  </div>

                  <div className="flex gap-2 items-center">
                      <select 
                            className="flex-1 bg-black/40 border border-gray-700 text-gray-300 text-[10px] rounded px-2 py-1.5 focus:border-cyan-500 focus:outline-none"
                            value={imageData?.selectedModel || 'gemini-2.5-flash-image'}
                            onChange={(e) => onUpdate(node.id, { imageData: { ...imageData, selectedModel: e.target.value } })}
                            disabled={node.locked || isLoading}
                      >
                            {models.map(m => (
                            <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                      </select>
                      <button
                            className={`px-4 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider transition-colors border border-transparent
                            ${isLoading 
                                ? 'bg-cyan-900/30 text-cyan-500 cursor-not-allowed border-cyan-900/50' 
                                : 'bg-cyan-600 hover:bg-cyan-500 text-white hover:border-cyan-400 shadow-lg shadow-cyan-900/20'}`}
                            onClick={() => onGenerate(node.id)}
                            disabled={isLoading || node.locked}
                      >
                            Generate
                      </button>
                  </div>

                  {/* Mode Toggle */}
                  <div className="flex bg-black/40 p-1 rounded border border-gray-700">
                      <button
                          className={`flex-1 py-1 text-[9px] uppercase font-bold rounded transition-colors ${isCharacter ? 'bg-pink-700 text-white shadow-md' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
                          onClick={() => onUpdate(node.id, { imageData: { ...imageData, sourceType: 'character' } })}
                          disabled={node.locked || isLoading}
                      >
                          Character
                      </button>
                      <button
                          className={`flex-1 py-1 text-[9px] uppercase font-bold rounded transition-colors ${isScene ? 'bg-orange-700 text-white shadow-md' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
                          onClick={() => onUpdate(node.id, { imageData: { ...imageData, sourceType: 'scene' } })}
                          disabled={node.locked || isLoading}
                      >
                          Environment
                      </button>
                  </div>

                  {/* Variable Controls Container - Fixed Height to prevent layout shift */}
                  <div className="h-32 relative">
                    {/* Character Controls: Rotation & Framing */}
                    {isCharacter && (
                        <div className="flex flex-col gap-3 pt-2 border-t border-gray-700 animate-in fade-in slide-in-from-top-1 duration-200 absolute inset-0">
                            {/* Rotation Slider */}
                            <div className="flex flex-col gap-1">
                                <div className="flex justify-between items-center text-[10px] text-cyan-400 font-bold uppercase">
                                    <span>Rotation</span>
                                    <span className="bg-black/40 px-1.5 py-0.5 rounded border border-gray-700 text-gray-300 min-w-[80px] text-center">
                                        {getAngleDescription(imageData?.angle || 0)} 
                                    </span>
                                </div>
                                <div className="relative h-6 flex items-center">
                                    <input 
                                        type="range" 
                                        min="0" 
                                        max="360" 
                                        step="45"
                                        value={imageData?.angle || 0}
                                        onChange={(e) => onUpdate(node.id, { imageData: { ...imageData, angle: parseInt(e.target.value) } })}
                                        className="w-full h-1.5 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-cyan-500 hover:accent-cyan-400"
                                        disabled={node.locked || isLoading}
                                        onPointerDown={(e) => e.stopPropagation()} 
                                    />
                                </div>
                                <div className="flex justify-between text-[8px] text-gray-500 px-1 font-mono uppercase tracking-wider">
                                    <span>Front</span>
                                    <span>Back</span>
                                    <span>Front</span>
                                </div>
                            </div>

                            {/* Framing (Shot Scale) Slider */}
                            <div className="flex flex-col gap-1">
                                <div className="flex justify-between items-center text-[10px] text-pink-400 font-bold uppercase">
                                    <span>Framing</span>
                                    <span className="bg-black/40 px-1.5 py-0.5 rounded border border-gray-700 text-gray-300 min-w-[80px] text-center">
                                        {getShotScaleDescription(imageData?.shotScale ?? 3)}
                                    </span>
                                </div>
                                <input 
                                    type="range" 
                                    min="0" 
                                    max="5" 
                                    step="1"
                                    value={imageData?.shotScale ?? 3}
                                    onChange={(e) => onUpdate(node.id, { imageData: { ...imageData, shotScale: parseInt(e.target.value) } })}
                                    className="w-full h-1.5 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-pink-500 hover:accent-pink-400"
                                    disabled={node.locked || isLoading}
                                    onPointerDown={(e) => e.stopPropagation()} 
                                />
                                <div className="flex justify-between text-[8px] text-gray-600 px-1 font-mono uppercase tracking-wider">
                                    <span>Full</span>
                                    <span>Macro</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Scene View Buttons */}
                    {isScene && (
                        <div className="flex flex-col gap-2 pt-2 border-t border-gray-700 animate-in fade-in slide-in-from-top-1 duration-200 absolute inset-0">
                            <div className="flex justify-between items-center text-[10px] text-cyan-400 font-bold uppercase">
                                <span>Camera Angle</span>
                            </div>
                            <div className="grid grid-cols-3 gap-1">
                                {[
                                    { label: 'Front', val: 'front' },
                                    { label: 'Left', val: 'left' },
                                    { label: 'Back', val: 'back' },
                                    { label: 'Right', val: 'right' },
                                    { label: 'High/Top', val: 'high' },
                                    { label: 'Low/Up', val: 'low' },
                                ].map((btn) => (
                                    <button
                                        key={btn.label}
                                        className={`text-[9px] font-bold uppercase py-1.5 rounded border transition-all
                                            ${(imageData?.viewMode || 'front') === btn.val 
                                                ? 'bg-cyan-600 border-cyan-500 text-white shadow-[0_0_10px_rgba(6,182,212,0.3)]' 
                                                : 'bg-black/40 border-gray-700 text-gray-400 hover:bg-gray-800 hover:text-gray-200'}`}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onUpdate(node.id, { imageData: { ...imageData, viewMode: btn.val as any } });
                                        }}
                                        disabled={node.locked || isLoading}
                                    >
                                        {btn.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                  </div>
              </div>
          </div>
      </div>
    </div>
  );
};

export default ImageNode;
