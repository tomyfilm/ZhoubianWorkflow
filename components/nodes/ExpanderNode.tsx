import React from 'react';
import { Node } from '../../types';

interface ExpanderNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onGenerate: (id: string) => void;
  onToggleLock: (id: string) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseUp?: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
}

const ExpanderNode: React.FC<ExpanderNodeProps> = ({ node, onUpdate, onGenerate, onToggleLock, onPortMouseDown, onPortMouseUp }) => {
  const models = [
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (Recommended)' },
    { id: 'gemini-3-flash-preview', name: 'Gemini 3.0 Flash (Fast)' },
    { id: 'gemini-3-pro-preview', name: 'Gemini 3.0 Pro (Reasoning)' }
  ];

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Inner Content Container - Clips content */}
      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
          {/* Header */}
          <div className="bg-yellow-600/20 border-b border-yellow-600/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing h-12">
            <span className="text-yellow-500 font-bold text-sm uppercase tracking-wider select-text">{node.label}</span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
          </div>

          {/* Body */}
          <div className="p-4 flex-1 flex flex-col gap-4 relative">
            {/* Blocker for Locked State */}
            {node.locked && <div className="absolute inset-0 z-10 bg-black/10 cursor-not-allowed" />}

            <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-xs text-gray-500 mb-1 block uppercase font-semibold">Model</label>
                  <select 
                    className="w-full bg-black/40 border border-gray-700 text-gray-300 text-sm rounded px-2 py-1.5 focus:border-yellow-500 focus:outline-none disabled:opacity-50"
                    value={node.data.selectedModel || 'gemini-2.5-flash'}
                    onChange={(e) => onUpdate(node.id, { selectedModel: e.target.value })}
                    disabled={node.locked}
                  >
                    {models.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div className="w-1/3">
                  <label className="text-xs text-gray-500 mb-1 block uppercase font-semibold" title="Target film duration in minutes">Duration (min)</label>
                  <div className="relative">
                      <input
                        type="number"
                        min="1"
                        max="180"
                        className="w-full bg-black/40 border border-gray-700 text-gray-300 text-sm rounded px-2 py-1.5 focus:border-yellow-500 focus:outline-none disabled:opacity-50 text-center font-mono"
                        placeholder="Min"
                        value={node.data.inputDuration || '1'}
                        onChange={(e) => onUpdate(node.id, { inputDuration: e.target.value })}
                        disabled={node.locked}
                      />
                  </div>
                </div>
            </div>

            <div className="flex-1 flex flex-col">
              <label className="text-xs text-gray-500 mb-1 block uppercase font-semibold">Concept Input</label>
              <textarea
                className="flex-1 w-full bg-black/40 border border-gray-700 text-gray-200 text-sm p-2 rounded resize-none focus:border-yellow-500 focus:outline-none placeholder-gray-600 leading-relaxed font-mono disabled:opacity-50"
                placeholder="Describe your story idea here..."
                value={node.data.inputText || ''}
                onChange={(e) => onUpdate(node.id, { inputText: e.target.value })}
                disabled={node.locked}
              />
            </div>

            <button
              className={`w-full py-2 rounded text-sm font-bold uppercase tracking-wider transition-colors
                ${node.data.isLoading 
                  ? 'bg-yellow-900/50 text-yellow-700 cursor-not-allowed' 
                  : 'bg-yellow-600 hover:bg-yellow-500 text-black disabled:bg-gray-700 disabled:text-gray-500'}`}
              onClick={() => onGenerate(node.id)}
              disabled={node.data.isLoading || node.locked}
            >
              {node.data.isLoading ? 'Processing...' : 'Generate Nodes'}
            </button>

            {node.data.error && (
                <div className="text-red-500 text-xs mt-2 p-2 bg-red-900/20 border border-red-900 rounded">
                    {node.data.error}
                </div>
            )}
          </div>
      </div>

      {/* --- EXTERNAL PORTS (Hanging outside the right edge) --- */}
      
      {/* Script Port (Top) */}
      <div 
         className="absolute -right-3 top-14 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         title="Script Output"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'script', false)}
         onMouseUp={(e) => onPortMouseUp && onPortMouseUp(e, node.id, 'script', false)}
      >
          <div className="w-5 h-5 rounded-full bg-blue-500 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-blue-400 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Script</span>
      </div>

      {/* Storyboard Port (Middle) */}
      <div 
         className="absolute -right-3 top-26 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         style={{ top: '108px' }}
         title="Storyboard Output"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'storyboard', false)}
         onMouseUp={(e) => onPortMouseUp && onPortMouseUp(e, node.id, 'storyboard', false)}
      >
          <div className="w-5 h-5 rounded-full bg-green-500 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-green-400 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Storyboard</span>
      </div>

      {/* Dialogue Port (Bottom) */}
      <div 
         className="absolute -right-3 top-38 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         style={{ top: '158px' }}
         title="Dialogue Output"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'dialogue', false)}
         onMouseUp={(e) => onPortMouseUp && onPortMouseUp(e, node.id, 'dialogue', false)}
      >
          <div className="w-5 h-5 rounded-full bg-purple-500 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-purple-400 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Dialogue</span>
      </div>

    </div>
  );
};

export default ExpanderNode;