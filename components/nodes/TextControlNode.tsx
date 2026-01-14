import React from 'react';
import { Node } from '../../types';

interface TextControlNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onTriggerDownstream: (nodeId: string) => void;
}

const TextControlNode: React.FC<TextControlNodeProps> = ({ node, onUpdate, onToggleLock, onPortMouseUp, onPortMouseDown, onTriggerDownstream }) => {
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
        <div className="w-5 h-5 rounded-full bg-gray-400 border-2 border-white shadow-md"></div>
      </div>

      {/* Output Port (Right Center) */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'control', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'control', false)}
         title="Control Output"
      >
          <div className="w-5 h-5 rounded-full bg-indigo-400 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-indigo-300 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Control Out</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        <div className="bg-indigo-900/20 border-b border-indigo-900/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing h-12 pl-6">
           <span className="text-indigo-400 font-bold text-sm uppercase tracking-wider select-text">Control</span>
           <button 
            className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
            onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
          >
            {node.locked ? '🔒' : '🔓'}
          </button>
        </div>

        <div className="flex-1 bg-black/20 p-2 flex flex-col gap-2 relative">
            <textarea
               className="flex-1 w-full bg-black/40 border border-gray-700 text-gray-300 text-xs p-2 rounded resize-none focus:border-indigo-500 focus:outline-none placeholder-gray-600 font-mono nodrag"
               placeholder="Enter commands: e.g. 'swap face', 'holding sword', 'cyberpunk style'..."
               value={node.data.controlText || ''}
               onChange={(e) => onUpdate(node.id, { controlText: e.target.value })}
               disabled={node.locked}
               onPointerDown={(e) => e.stopPropagation()}
            />
            
            <button 
              className="bg-indigo-700 hover:bg-indigo-600 text-white text-[10px] uppercase font-bold py-1 rounded transition-colors shadow-lg"
              onClick={() => onTriggerDownstream(node.id)}
              disabled={node.locked}
            >
              ↻ Update Downstream
            </button>
        </div>
      </div>
    </div>
  );
};

export default TextControlNode;