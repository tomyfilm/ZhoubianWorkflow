import React from 'react';
import { Node, StoryboardItem } from '../../types';

interface StoryboardNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
}

const StoryboardNode: React.FC<StoryboardNodeProps> = ({ node, onUpdate, onToggleLock, onPortMouseUp, onPortMouseDown }) => {
  const items = node.data.storyboardContent || [];

  const handleItemChange = (index: number, field: keyof StoryboardItem, value: string | number) => {
      if (node.locked) return;
      const newItems = [...items];
      newItems[index] = { ...newItems[index], [field]: value };
      onUpdate(node.id, { storyboardContent: newItems });
  };

  const toggleStatus = (index: number) => {
      if (node.locked) return;
      const newItems = [...items];
      newItems[index] = { ...newItems[index], isDone: !newItems[index].isDone };
      onUpdate(node.id, { storyboardContent: newItems });
  };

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
        <div className="w-5 h-5 rounded-full bg-green-500 border-2 border-white shadow-md"></div>
      </div>

      {/* Main Output Port (Right Header) - Keeps the whole list output */}
      <div 
         className="absolute -right-3 top-3 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'text', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'text', false)}
         title="Full Shot List Output"
      >
          <div className="w-5 h-5 rounded-full bg-green-500 border-2 border-white shadow-md"></div>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
          <div className="bg-green-900/20 border-b border-green-900/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing h-12 pl-6 flex-none">
            <span className="text-green-400 font-bold text-sm uppercase tracking-wider select-text">{node.label}</span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
          </div>
          
          <div className={`flex-1 overflow-auto bg-neutral-900 nodrag custom-scrollbar ${node.locked ? 'opacity-50 pointer-events-none' : ''}`}>
            {items.length === 0 ? (
                <div className="text-gray-600 text-center mt-10 italic">Waiting for shot list...</div>
            ) : (
                <table className="w-full text-left border-collapse relative">
                    <thead className="bg-neutral-800 text-gray-500 text-xs uppercase sticky top-0 z-10 h-10 shadow-sm font-bold tracking-wide">
                        <tr>
                            <th className="p-3 w-16 border-b border-gray-700 text-center text-[10px]">SC</th>
                            <th className="p-3 w-16 border-b border-gray-700 text-center text-[10px]">SH</th>
                            <th className="p-3 border-b border-gray-700 text-[10px]">VISUAL DESCRIPTION</th>
                            <th className="p-3 w-28 border-b border-gray-700 text-[10px]">CAMERA / AUDIO</th>
                            <th className="p-3 w-12 border-b border-gray-700 text-center text-[10px]">✓</th>
                        </tr>
                    </thead>
                    <tbody className="text-sm divide-y divide-neutral-800">
                        {items.map((item, idx) => (
                            <tr key={idx} className={`group relative h-24 transition-colors ${item.isDone ? 'bg-green-900/10' : 'hover:bg-neutral-800/50'}`}>
                                <td className="p-2 align-top">
                                    <input 
                                        className="w-full bg-transparent text-center font-bold text-green-500 text-lg focus:bg-black/40 focus:outline-none rounded border border-transparent focus:border-green-800"
                                        value={item.scene}
                                        onChange={(e) => handleItemChange(idx, 'scene', parseInt(e.target.value) || 0)}
                                    />
                                </td>
                                <td className="p-2 align-top">
                                    <input 
                                        className="w-full bg-transparent text-center font-mono text-gray-300 text-lg focus:bg-black/40 focus:outline-none rounded border border-transparent focus:border-green-800"
                                        value={item.shot}
                                        onChange={(e) => handleItemChange(idx, 'shot', parseInt(e.target.value) || 0)}
                                    />
                                </td>
                                <td className="p-2 align-top">
                                    <textarea
                                        className={`w-full h-full bg-transparent text-gray-300 text-sm leading-relaxed focus:bg-black/40 focus:outline-none rounded p-1.5 border border-transparent focus:border-green-800 resize-none overflow-hidden ${item.isDone ? 'line-through opacity-50' : ''}`}
                                        value={item.description}
                                        onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                                        rows={4}
                                    />
                                </td>
                                <td className="p-2 align-top flex flex-col gap-2">
                                    <input 
                                        className="w-full bg-transparent text-blue-400 text-xs font-mono uppercase focus:bg-black/40 focus:outline-none rounded border border-transparent focus:border-blue-900"
                                        value={item.camera}
                                        onChange={(e) => handleItemChange(idx, 'camera', e.target.value)}
                                        placeholder="Camera..."
                                    />
                                    {item.audio && (
                                        <textarea
                                            className="w-full bg-transparent text-[10px] text-yellow-600 italic mt-0.5 focus:bg-black/40 focus:outline-none rounded border border-transparent focus:border-yellow-900 resize-none h-10"
                                            value={item.audio}
                                            onChange={(e) => handleItemChange(idx, 'audio', e.target.value)}
                                            placeholder="Audio cues..."
                                        />
                                    )}
                                </td>
                                
                                {/* Status Marker Toggle */}
                                <td className="p-2 align-middle text-center">
                                     <button
                                        className={`w-6 h-6 rounded-full border flex items-center justify-center transition-all duration-200 outline-none
                                            ${item.isDone 
                                                ? 'bg-green-600 border-green-400 text-white scale-110 shadow-[0_0_10px_rgba(34,197,94,0.4)]' 
                                                : 'bg-transparent border-gray-700 text-transparent hover:border-gray-500 hover:bg-gray-800'
                                            }`}
                                        onClick={() => toggleStatus(idx)}
                                        title={item.isDone ? "Mark as To Do" : "Mark as Done"}
                                     >
                                         <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                                             <polyline points="20 6 9 17 4 12"></polyline>
                                         </svg>
                                     </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
          </div>
      </div>
    </div>
  );
};

export default StoryboardNode;