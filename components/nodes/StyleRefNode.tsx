

import React, { useRef } from 'react';
import { Node, StyleRefNodeData } from '../../types';
import { extractStyleDescription, analyzeColorPalette } from '../../services/geminiService';

interface StyleRefNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
}

const StyleRefNode: React.FC<StyleRefNodeProps> = ({ 
    node, 
    onUpdate, 
    onToggleLock, 
    onPortMouseUp, 
    onPortMouseDown 
}) => {
  const data = node.data.styleRefData || { mode: 'image' };
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isLoading = node.data.isLoading;

  const handleModeSwitch = (mode: 'image' | 'text') => {
      onUpdate(node.id, { styleRefData: { ...data, mode } });
  };

  const handleAnalyze = async () => {
      const input = data.mode === 'image' ? data.inputImage : data.inputText;
      if (!input) return;

      onUpdate(node.id, { isLoading: true, error: undefined });

      try {
          // Parallel execution of style text extraction and color palette analysis
          const [resultPrompt, colors] = await Promise.all([
              extractStyleDescription(data.mode, input),
              analyzeColorPalette(input, data.mode)
          ]);

          onUpdate(node.id, { 
              isLoading: false, 
              styleRefData: { ...data, resultPrompt, colorPalette: colors } 
          });
      } catch (err: any) {
          onUpdate(node.id, { 
              isLoading: false, 
              error: err.message 
          });
      }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = (ev) => {
              if (ev.target?.result) {
                  onUpdate(node.id, { 
                      styleRefData: { ...data, inputImage: ev.target.result as string } 
                  });
              }
          };
          reader.readAsDataURL(file);
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      if (node.locked || data.mode !== 'image') return;
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          const file = e.dataTransfer.files[0];
          if (file.type.startsWith('image/')) {
              const reader = new FileReader();
              reader.onload = (ev) => {
                  if (ev.target?.result) {
                      onUpdate(node.id, { 
                          styleRefData: { ...data, inputImage: ev.target.result as string } 
                      });
                  }
              };
              reader.readAsDataURL(file);
          }
      }
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Output Port */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'control', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'control', false)}
         title="Style Control Output"
      >
          <div className="w-5 h-5 rounded-full bg-violet-500 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-violet-400 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Style Out</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        {/* Header */}
        <div className="bg-violet-900/20 border-b border-violet-900/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing flex-none pl-4 h-12">
            <span className="text-violet-400 font-bold text-sm uppercase tracking-wider select-text flex items-center gap-2">
                🎨 Style Hunter
            </span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-400'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
        </div>

        <div className="flex-1 flex flex-col bg-black/20 min-h-0">
            {/* Tabs */}
            <div className="flex border-b border-gray-800 flex-none">
                <button
                    className={`flex-1 py-2 text-[10px] uppercase font-bold transition-colors ${data.mode === 'image' ? 'bg-violet-900/20 text-violet-300' : 'text-gray-500 hover:text-gray-300'}`}
                    onClick={() => handleModeSwitch('image')}
                >
                    From Image
                </button>
                <button
                    className={`flex-1 py-2 text-[10px] uppercase font-bold transition-colors ${data.mode === 'text' ? 'bg-violet-900/20 text-violet-300' : 'text-gray-500 hover:text-gray-300'}`}
                    onClick={() => handleModeSwitch('text')}
                >
                    From Keyword
                </button>
            </div>

            {/* Content Container */}
            <div className="flex-1 p-3 flex flex-col gap-2 nodrag min-h-0 overflow-hidden">
                
                {/* Top Section: Input + Button */}
                <div className="flex-none flex flex-col gap-2">
                    {data.mode === 'image' ? (
                        <div 
                            className={`aspect-[21/9] w-full rounded border-2 border-dashed border-gray-700 bg-black/40 flex items-center justify-center relative overflow-hidden transition-colors
                                ${!data.inputImage && !node.locked ? 'cursor-pointer hover:border-gray-500' : ''}`}
                            onClick={() => !data.inputImage && !node.locked && fileInputRef.current?.click()}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={handleDrop}
                        >
                            {data.inputImage ? (
                                <>
                                    <img src={data.inputImage} className="w-full h-full object-contain" />
                                    <button 
                                        className="absolute top-1 right-1 bg-black/60 text-white w-5 h-5 rounded-full flex items-center justify-center text-xs hover:bg-red-600"
                                        onClick={(e) => { e.stopPropagation(); onUpdate(node.id, { styleRefData: { ...data, inputImage: undefined } }); }}
                                    >✕</button>
                                </>
                            ) : (
                                <div className="text-center text-gray-500 text-xs">
                                    <p>Drop Image / Click</p>
                                </div>
                            )}
                            <input type="file" className="hidden" ref={fileInputRef} onChange={handleFileChange} accept="image/*" />
                        </div>
                    ) : (
                        <div className="flex flex-col gap-1">
                            <input
                                className="w-full bg-black/40 border border-gray-700 rounded px-2 py-2 text-xs text-gray-200 focus:border-violet-500 focus:outline-none placeholder-gray-600"
                                placeholder='e.g. "Blade Runner 2049"'
                                value={data.inputText || ''}
                                onChange={(e) => onUpdate(node.id, { styleRefData: { ...data, inputText: e.target.value } })}
                                disabled={node.locked}
                            />
                        </div>
                    )}

                    <button
                        className={`w-full py-1.5 rounded text-[10px] font-bold uppercase tracking-wider shadow-lg transition-all
                            ${isLoading || (data.mode === 'image' && !data.inputImage) || (data.mode === 'text' && !data.inputText)
                                ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                                : 'bg-violet-700 hover:bg-violet-600 text-white hover:scale-[1.02]'}`}
                        onClick={handleAnalyze}
                        disabled={isLoading || node.locked}
                    >
                        {isLoading ? 'Scanning...' : 'Extract Style'}
                    </button>
                    
                     {node.data.error && (
                        <div className="bg-red-900/30 border border-red-800 p-1 rounded text-[9px] text-red-300 truncate">
                            {node.data.error}
                        </div>
                    )}
                </div>

                {/* Color Palette Display - Compact Bar */}
                {data.colorPalette && data.colorPalette.length > 0 && (
                    <div className="flex-none animate-in fade-in slide-in-from-top-1">
                        <div className="flex h-4 rounded-sm overflow-hidden border border-gray-700 shadow-sm cursor-help">
                            {data.colorPalette.map((c, i) => (
                                <div 
                                    key={i} 
                                    className="flex-1 h-full relative group/color transition-all duration-300 hover:flex-[3]"
                                    style={{ backgroundColor: c.hex }}
                                    onClick={() => navigator.clipboard.writeText(c.hex)}
                                    title={`${c.name} (${c.hex})`}
                                >
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Text Area - Takes remaining space */}
                <div className="flex-1 flex flex-col min-h-0">
                    <label className="text-[9px] text-violet-400 uppercase font-bold mb-0.5 flex-none">Style Keywords</label>
                    <textarea
                        className="flex-1 bg-black/40 border border-violet-900/30 rounded p-2 text-[10px] text-gray-300 focus:border-violet-500 focus:outline-none resize-none font-mono custom-scrollbar leading-relaxed"
                        value={data.resultPrompt || ''}
                        onChange={(e) => onUpdate(node.id, { styleRefData: { ...data, resultPrompt: e.target.value } })}
                        placeholder="Extracted style prompts..."
                        disabled={node.locked}
                        onPointerDown={(e) => e.stopPropagation()}
                    />
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default StyleRefNode;