
import React from 'react';
import { Node, ElementGenNodeData } from '../../types';

interface ElementGenNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onGenerate: (id: string) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onSendToVisualGen: (nodeId: string, imageBase64: string) => void;
}

const MODES = [
    { id: 'prop', label: '📦 Prop / Object', desc: 'Isolated object, solid background' },
    { id: 'environment', label: '🏞️ Environment', desc: 'Wide establishing shot' },
    { id: 'element', label: '🔥 VFX Element', desc: 'Fire, smoke, debris, overlay' },
    { id: 'texture', label: '🧱 Texture', desc: 'Seamless top-down material' },
];

const MODELS = [
    { id: 'gemini-2.5-flash-image', name: 'Gemini 2.5 Flash' },
    { id: 'gemini-3-pro-image-preview', name: 'Gemini 3 Pro (2K)' },
];

const ElementGenNode: React.FC<ElementGenNodeProps> = ({ 
    node, 
    onUpdate, 
    onGenerate,
    onToggleLock, 
    onPortMouseUp, 
    onPortMouseDown,
    onSendToVisualGen
}) => {
  const data = node.data.elementData || { 
      generationType: 'prop', 
      aspectRatio: '1:1', 
      selectedModel: 'gemini-2.5-flash-image' 
  };
  const isLoading = node.data.isLoading;

  const updateField = (field: keyof ElementGenNodeData, value: any) => {
      onUpdate(node.id, { elementData: { ...data, [field]: value } });
  };

  const getAspectRatioClass = () => {
      switch(data.aspectRatio) {
          case '16:9': return 'aspect-video';
          case '9:16': return 'aspect-[9/16]';
          case '4:3': return 'aspect-[4/3]';
          default: return 'aspect-square';
      }
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Output Port */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'ref', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'ref', false)}
         title="Asset Reference Output"
      >
          <div className="w-5 h-5 rounded-full bg-lime-500 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-lime-400 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Asset Out</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        {/* Header */}
        <div className="bg-lime-900/20 border-b border-lime-900/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing flex-none pl-4 h-12">
            <span className="text-lime-400 font-bold text-sm uppercase tracking-wider select-text flex items-center gap-2">
                💠 Asset Gen
            </span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-400'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
        </div>

        <div className="flex-1 flex flex-col bg-black/20 min-h-0 overflow-y-auto custom-scrollbar">
            
            {/* Top Controls: Mode & Ratio */}
            <div className="p-3 border-b border-gray-800 bg-black/20 nodrag grid grid-cols-2 gap-2">
                 <select 
                    className="w-full bg-black/50 text-[10px] text-lime-200 border border-gray-700 rounded px-1 py-1.5 focus:border-lime-500 focus:outline-none"
                    value={data.generationType}
                    onChange={(e) => updateField('generationType', e.target.value)}
                    disabled={node.locked || isLoading}
                 >
                    {MODES.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                 </select>
                 <select 
                    className="w-full bg-black/50 text-[10px] text-gray-300 border border-gray-700 rounded px-1 py-1.5 focus:border-lime-500 focus:outline-none"
                    value={data.aspectRatio}
                    onChange={(e) => updateField('aspectRatio', e.target.value)}
                    disabled={node.locked || isLoading}
                 >
                    <option value="1:1">1:1 Square</option>
                    <option value="16:9">16:9 Wide</option>
                    <option value="9:16">9:16 Portrait</option>
                    <option value="4:3">4:3 Standard</option>
                 </select>
            </div>

            {/* Prompt Area */}
            <div className="p-3 flex-none nodrag">
                <textarea
                    className="w-full h-20 bg-black/40 border border-gray-700 rounded p-2 text-xs text-gray-200 focus:border-lime-500 focus:outline-none resize-none placeholder-gray-600 font-mono"
                    placeholder={`Describe your ${data.generationType}...`}
                    value={data.prompt || ''}
                    onChange={(e) => updateField('prompt', e.target.value)}
                    disabled={node.locked || isLoading}
                    onPointerDown={(e) => e.stopPropagation()}
                />
            </div>

            {/* Image Preview Area */}
            <div className="flex-1 p-3 flex flex-col gap-2 min-h-0 bg-neutral-900 border-y border-gray-800 relative">
                <div className={`w-full bg-black/50 rounded border border-gray-800 overflow-hidden relative flex items-center justify-center self-center transition-all ${getAspectRatioClass()}`}>
                    {isLoading ? (
                        <div className="flex flex-col items-center gap-2 text-lime-500 animate-pulse">
                            <div className="w-6 h-6 border-2 border-lime-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-[10px] font-bold uppercase tracking-wider">Generating...</span>
                        </div>
                    ) : data.imageUrl ? (
                        <div className="relative w-full h-full group/image">
                            <img 
                                src={data.imageUrl} 
                                className="w-full h-full object-contain" 
                                alt="Generated Asset" 
                            />
                            {/* Send to Visual Gen Button */}
                            <button
                                className="absolute bottom-2 right-2 bg-cyan-600/90 hover:bg-cyan-500 text-white rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wide opacity-0 group-hover/image:opacity-100 transition-opacity shadow-lg z-10 flex items-center gap-1"
                                onClick={(e) => { e.stopPropagation(); onSendToVisualGen(node.id, data.imageUrl!); }}
                                title="Send to Visual Gen Node for Editing"
                            >
                                <span>🪄</span> To Edit
                            </button>
                        </div>
                    ) : (
                        <div className="text-gray-700 text-[10px] italic text-center px-4">
                            Ready to Generate<br/>
                            <span className="opacity-50">{MODES.find(m => m.id === data.generationType)?.desc}</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Controls: Model & Generate */}
            <div className="p-3 bg-black/20 nodrag flex flex-col gap-2">
                <select 
                    className="w-full bg-black/40 border border-gray-700 text-gray-400 text-[10px] rounded px-2 py-1 focus:border-lime-500 focus:outline-none"
                    value={data.selectedModel}
                    onChange={(e) => updateField('selectedModel', e.target.value)}
                    disabled={node.locked || isLoading}
                >
                    {MODELS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                
                <button
                    className={`w-full py-2 rounded text-xs font-bold uppercase tracking-wider transition-all shadow-lg
                        ${isLoading || !data.prompt
                            ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                            : 'bg-lime-700 hover:bg-lime-600 text-white hover:scale-[1.02] shadow-lime-900/20'}`}
                    onClick={() => onGenerate(node.id)}
                    disabled={isLoading || node.locked || !data.prompt}
                >
                    {isLoading ? 'Processing...' : 'Generate Asset'}
                </button>
                
                {node.data.error && (
                    <div className="text-[9px] text-red-400 text-center bg-red-900/20 py-1 rounded truncate">
                        {node.data.error}
                    </div>
                )}
            </div>

        </div>
      </div>
    </div>
  );
};

export default ElementGenNode;
