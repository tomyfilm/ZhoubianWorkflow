import React, { useState, useRef } from 'react';
import { Node } from '../../types';
import { analyzeShotStructure } from '../../services/geminiService';

interface AnalysisNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
}

const AnalysisNode: React.FC<AnalysisNodeProps> = ({ 
    node, 
    onUpdate, 
    onToggleLock,
    onPortMouseUp, 
    onPortMouseDown 
}) => {
  const { analysisData, isLoading, error } = node.data;
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAnalyze = async () => {
      if (!analysisData?.inputImageUrl) return;
      
      onUpdate(node.id, { isLoading: true, error: undefined });
      
      try {
          const result = await analyzeShotStructure(analysisData.inputImageUrl);
          onUpdate(node.id, { 
              isLoading: false, 
              analysisData: { ...analysisData, analysisResult: result } 
          });
      } catch (err: any) {
          onUpdate(node.id, { 
              isLoading: false, 
              error: err.message 
          });
      }
  };

  const handleCopy = () => {
      if (analysisData?.analysisResult) {
          navigator.clipboard.writeText(analysisData.analysisResult);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
      }
  };

  // --- Direct Upload Logic ---
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (ev) => {
            if (ev.target?.result) {
                onUpdate(node.id, {
                    analysisData: { ...analysisData, inputImageUrl: ev.target.result as string }
                });
            }
        };
        reader.readAsDataURL(file);
    }
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (node.locked) return;

      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          const file = e.dataTransfer.files[0];
          if (!file.type.startsWith('image/')) return;

          const reader = new FileReader();
          reader.onload = (ev) => {
              if (ev.target?.result) {
                  onUpdate(node.id, {
                      analysisData: { ...analysisData, inputImageUrl: ev.target.result as string }
                  });
              }
          };
          reader.readAsDataURL(file);
      }
  };

  const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
  };

  const handleClearImage = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (node.locked) return;
      onUpdate(node.id, { analysisData: { ...analysisData, inputImageUrl: undefined, analysisResult: undefined } });
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Input Port (Left) - Still available for connections */}
      <div 
        className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'image', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'image', true)}
        title="Input: Image Reference"
      >
        <div className="w-4 h-4 rounded-full bg-slate-400 border border-white shadow-md"></div>
        <span className="absolute left-5 text-[9px] font-bold text-slate-300 bg-black/90 px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap border border-gray-700">Ref Image</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        {/* Header */}
        <div className="bg-slate-800 border-b border-slate-700 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing flex-none pl-6 h-12">
            <span className="text-slate-300 font-bold text-sm uppercase tracking-wider select-text flex items-center gap-2">
                🔎 Shot Analysis
            </span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-400'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
        </div>

        <div className="flex-1 flex flex-col bg-black/20 min-h-0">
            {/* Image Preview / Upload Area */}
            <div 
                className={`flex-1 bg-black/40 relative flex items-center justify-center p-2 min-h-[120px] transition-colors
                    ${!analysisData?.inputImageUrl && !node.locked ? 'cursor-pointer hover:bg-white/5' : ''}`}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={() => !analysisData?.inputImageUrl && !node.locked && fileInputRef.current?.click()}
            >
                {analysisData?.inputImageUrl ? (
                    <div className="relative w-full h-full group/image">
                        <img 
                            src={analysisData.inputImageUrl} 
                            className="w-full h-full object-contain max-h-[200px]" 
                            alt="Analysis Target" 
                        />
                        {!node.locked && (
                            <button 
                                className="absolute top-1 right-1 bg-red-900/80 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] opacity-0 group-hover/image:opacity-100 transition-opacity hover:bg-red-700"
                                onClick={handleClearImage}
                                title="Remove Image"
                            >
                                ✕
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="text-gray-500 text-xs italic text-center flex flex-col gap-1 select-none pointer-events-none">
                        <span className="text-xl">📥</span>
                        <span>Click or Drop Image Here</span>
                        <span className="text-[9px] opacity-50">(Or connect input)</span>
                    </div>
                )}
                
                <input 
                    type="file" 
                    accept="image/*" 
                    ref={fileInputRef} 
                    className="hidden" 
                    onChange={handleFileChange}
                />

                {isLoading && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10">
                        <div className="w-6 h-6 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                )}
            </div>

            {/* Analysis Result Area */}
            <div className="flex-1 bg-[#151515] p-2 flex flex-col gap-2 border-t border-gray-800 nodrag">
                <div className="flex justify-between items-center">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Cinematography Prompt</span>
                    <button
                        className={`text-[9px] px-2 py-0.5 rounded uppercase font-bold transition-colors
                            ${copied ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
                        onClick={handleCopy}
                        disabled={!analysisData?.analysisResult}
                    >
                        {copied ? 'Copied' : 'Copy'}
                    </button>
                </div>
                <textarea
                    className="flex-1 w-full bg-black/30 border border-gray-700 rounded p-2 text-xs text-slate-200 focus:border-slate-500 focus:outline-none resize-none font-mono leading-relaxed"
                    value={analysisData?.analysisResult || ''}
                    onChange={(e) => onUpdate(node.id, { analysisData: { ...analysisData, analysisResult: e.target.value } })}
                    placeholder="Analysis result will appear here..."
                    disabled={node.locked}
                    onPointerDown={(e) => e.stopPropagation()}
                />
            </div>

            {/* Action Bar */}
            <div className="p-2 border-t border-gray-800 bg-black/20">
                <button
                    className={`w-full py-2 rounded text-xs font-bold uppercase tracking-wider transition-all shadow-lg
                        ${isLoading || !analysisData?.inputImageUrl
                            ? 'bg-slate-900/50 text-slate-600 cursor-not-allowed'
                            : 'bg-slate-700 hover:bg-slate-600 text-white hover:scale-[1.02]'}`}
                    onClick={handleAnalyze}
                    disabled={isLoading || node.locked || !analysisData?.inputImageUrl}
                >
                    {isLoading ? 'Analyzing...' : 'Analyze Shot'}
                </button>
                {error && (
                    <div className="text-[10px] text-red-400 mt-2 text-center bg-red-900/20 py-1 rounded">
                        {error}
                    </div>
                )}
            </div>
        </div>
      </div>
    </div>
  );
};

export default AnalysisNode;