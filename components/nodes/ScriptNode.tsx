import React from 'react';
import { Node } from '../../types';

interface ScriptNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void; 
  onAnalyze: (id: string) => void; 
  onSync: (id: string) => void;
}

const ScriptNode: React.FC<ScriptNodeProps> = ({ node, onUpdate, onToggleLock, onPortMouseUp, onPortMouseDown, onAnalyze, onSync }) => {
  const models = [
    { id: 'gemini-3-flash-preview', name: 'Gemini 3.0 Flash' },
    { id: 'gemini-3-pro-preview', name: 'Gemini 3.0 Pro' },
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' }
  ];

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Input Port (Left Header) */}
      <div 
        className="absolute -left-3 top-3 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'in', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'in', true)}
        title="Input"
      >
        <div className="w-5 h-5 rounded-full bg-blue-500 border-2 border-white shadow-md"></div>
      </div>

      {/* --- Output Ports --- */}
      
      {/* Analysis Output (Top Right) */}
      <div 
         className="absolute -right-3 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         style={{ top: '50px' }}
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'analysis', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'analysis', false)}
         title="Analysis Output (Scenes/Characters)"
      >
          <div className="w-5 h-5 rounded-full bg-orange-500 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-orange-400 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Analysis</span>
      </div>

      {/* Storyboard Output (Middle Right) */}
      <div 
         className="absolute -right-3 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         style={{ top: '110px' }}
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'storyboard', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'storyboard', false)}
         title="Storyboard Output"
      >
          <div className="w-5 h-5 rounded-full bg-green-500 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-green-400 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Storyboard</span>
      </div>

      {/* Dialogue Output (Bottom Right) */}
      <div 
         className="absolute -right-3 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         style={{ top: '170px' }}
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'dialogue', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'dialogue', false)}
         title="Dialogue Output"
      >
          <div className="w-5 h-5 rounded-full bg-purple-500 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-purple-400 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Dialogue</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        <div className="bg-blue-900/20 border-b border-blue-900/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing h-12 pl-6">
           <span className="text-blue-400 font-bold text-sm uppercase tracking-wider select-text">{node.label}</span>
           <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
        </div>
        
        {/* Controls Area */}
        <div className="bg-black/20 p-2 flex flex-col gap-2 border-b border-gray-800 nodrag">
            <div className="flex gap-2 flex-wrap">
               <select 
                  className="flex-1 min-w-[120px] bg-black/40 border border-gray-700 text-gray-300 text-[10px] rounded px-1 py-1 focus:border-blue-500 focus:outline-none"
                  value={node.data.selectedModel || 'gemini-3-flash-preview'}
                  onChange={(e) => onUpdate(node.id, { selectedModel: e.target.value })}
                  disabled={node.locked}
               >
                  {models.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
               </select>
               
               <button
                  className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-colors
                     ${node.data.isLoading 
                       ? 'bg-blue-900/30 text-blue-500 cursor-not-allowed' 
                       : 'bg-blue-600 hover:bg-blue-500 text-white'}`}
                  onClick={() => onAnalyze(node.id)}
                  disabled={node.data.isLoading || node.locked}
                  title="Generate Scenes & Characters"
               >
                  Analyze
               </button>

               <button
                  className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-colors border border-transparent
                     ${node.data.isLoading 
                       ? 'bg-purple-900/30 text-purple-500 cursor-not-allowed' 
                       : 'bg-purple-700 hover:bg-purple-600 text-white shadow-sm'}`}
                  onClick={() => onSync(node.id)}
                  disabled={node.data.isLoading || node.locked}
                  title="Update connected Storyboard & Dialogue based on current script"
               >
                  Sync Nodes
               </button>
            </div>
            {node.data.error && (
                <div className="text-red-400 text-[10px] bg-red-900/20 px-1 rounded">{node.data.error}</div>
            )}
        </div>

        <div className="flex-1 p-0 overflow-hidden relative">
          <textarea
              className="w-full h-full bg-neutral-900 text-gray-300 p-4 font-mono text-sm leading-relaxed resize-none focus:outline-none border-none custom-scrollbar disabled:opacity-50"
              value={node.data.scriptContent || ''}
              onChange={(e) => onUpdate(node.id, { scriptContent: e.target.value })}
              placeholder="Paste your screenplay here..."
              spellCheck={false}
              disabled={node.locked}
          />
        </div>
      </div>
    </div>
  );
};

export default ScriptNode;