import React from 'react';
import { Node } from '../../types';

interface CharacterNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onAddImageNode: (id: string) => void;
}

const TAG_COLORS = [
  { id: 'red', color: 'bg-red-500', hover: 'hover:bg-red-500', border: 'border-red-900' },
  { id: 'orange', color: 'bg-orange-500', hover: 'hover:bg-orange-500', border: 'border-orange-900' },
  { id: 'yellow', color: 'bg-yellow-400', hover: 'hover:bg-yellow-400', border: 'border-yellow-900' },
  { id: 'green', color: 'bg-green-500', hover: 'hover:bg-green-500', border: 'border-green-900' },
  { id: 'blue', color: 'bg-blue-500', hover: 'hover:bg-blue-500', border: 'border-blue-900' },
  { id: 'purple', color: 'bg-purple-500', hover: 'hover:bg-purple-500', border: 'border-purple-900' },
  { id: 'gray', color: 'bg-gray-400', hover: 'hover:bg-gray-400', border: 'border-gray-700' },
];

const CharacterNode: React.FC<CharacterNodeProps> = ({ node, onUpdate, onToggleLock, onPortMouseUp, onPortMouseDown, onAddImageNode }) => {
  const { characterDetail } = node.data;

  const handleFieldChange = (field: keyof typeof characterDetail, value: string) => {
      if (!characterDetail) return;
      onUpdate(node.id, {
          characterDetail: { ...characterDetail, [field]: value }
      });
  };

  const getGlowStyle = () => {
    if (!node.data.colorTag) return '';
    const colorMap: Record<string, string> = {
        red: 'shadow-[0_0_15px_rgba(239,68,68,0.3)] border-red-900/50',
        orange: 'shadow-[0_0_15px_rgba(249,115,22,0.3)] border-orange-900/50',
        yellow: 'shadow-[0_0_15px_rgba(250,204,21,0.3)] border-yellow-900/50',
        green: 'shadow-[0_0_15px_rgba(34,197,94,0.3)] border-green-900/50',
        blue: 'shadow-[0_0_15px_rgba(59,130,246,0.3)] border-blue-900/50',
        purple: 'shadow-[0_0_15px_rgba(168,85,247,0.3)] border-purple-900/50',
        gray: 'shadow-[0_0_15px_rgba(156,163,175,0.3)] border-gray-700/50',
    };
    return colorMap[node.data.colorTag] || '';
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-all duration-300 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
      ${getGlowStyle()}
    `}>
      {/* Input Port */}
      <div 
        className="absolute -left-3 top-3 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'in', true)}
        onMouseUp={(e) => onPortMouseUp(e, node.id, 'in', true)}
        title="Input"
      >
        <div className="w-5 h-5 rounded-full bg-pink-500 border-2 border-white shadow-md"></div>
      </div>

      {/* Output Port */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'image', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'image', false)}
         title="Image Link"
      >
          <div className="w-5 h-5 rounded-full bg-pink-300 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-pink-300 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Image Gen</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
          <div className="bg-pink-900/20 border-b border-pink-900/30 px-3 py-2 flex items-center h-12 pl-6">
             <span 
                className="text-pink-400 font-bold text-sm uppercase tracking-wider select-text truncate flex-1 min-w-0 mr-2"
                title={`CHARACTER ${characterDetail?.name ? `- ${characterDetail.name}` : ''}`}
             >
                CHARACTER {characterDetail?.name ? `- ${characterDetail.name}` : ''}
             </span>

             {/* Color Tags */}
             <div className="flex gap-1.5 mr-3 items-center" onMouseDown={e => e.stopPropagation()}>
                {TAG_COLORS.map(tag => (
                    <button
                        key={tag.id}
                        className={`w-2.5 h-2.5 rounded-full transition-all duration-200 border ${tag.border} 
                            ${node.data.colorTag === tag.id 
                                ? tag.color + ' scale-125 ring-1 ring-white/70 shadow-[0_0_8px_currentColor]' 
                                : 'bg-transparent opacity-40 hover:opacity-100 ' + tag.hover}`}
                        onClick={() => onUpdate(node.id, { colorTag: node.data.colorTag === tag.id ? undefined : tag.id })}
                        title={`Tag ${tag.id}`}
                    />
                ))}
             </div>

             <button 
              className={`text-xs p-1 rounded flex-none hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
          </div>
          
          <div className="bg-black/20 p-2 border-b border-gray-800 nodrag flex justify-end">
              <button
                  className="text-[10px] bg-pink-700/50 hover:bg-pink-600 text-pink-100 px-2 py-1 rounded transition-colors uppercase font-bold tracking-wide"
                  onClick={() => onAddImageNode(node.id)}
                  disabled={node.locked}
              >
                  + Create Image Node
              </button>
          </div>

          <div className="flex-1 overflow-auto p-4 custom-scrollbar bg-neutral-900">
             {!characterDetail ? (
                <div className="text-gray-600 text-center italic mt-4">No data</div>
             ) : (
                 <div className="flex flex-col gap-3 h-full">
                     <div>
                         <span className="text-[10px] text-pink-400 uppercase tracking-widest font-bold block mb-1">Appearance</span>
                         <textarea
                             className="w-full text-gray-300 text-xs p-2 bg-black/20 rounded border border-gray-800 focus:border-pink-500 focus:outline-none resize-none h-20"
                             value={characterDetail.appearance}
                             onChange={(e) => handleFieldChange('appearance', e.target.value)}
                             disabled={node.locked}
                             onPointerDown={(e) => e.stopPropagation()}
                         />
                     </div>
                     
                     <div>
                         <span className="text-[10px] text-pink-400 uppercase tracking-widest font-bold block mb-1">Clothing</span>
                         <textarea
                             className="w-full text-gray-300 text-xs p-2 bg-black/20 rounded border border-gray-800 focus:border-pink-500 focus:outline-none resize-none h-16"
                             value={characterDetail.clothing}
                             onChange={(e) => handleFieldChange('clothing', e.target.value)}
                             disabled={node.locked}
                             onPointerDown={(e) => e.stopPropagation()}
                         />
                     </div>

                     <div className="flex-1 flex flex-col">
                         <span className="text-[10px] text-pink-400 uppercase tracking-widest font-bold block mb-1">Personality</span>
                         <textarea
                             className="flex-1 w-full text-gray-300 text-xs leading-relaxed italic p-2 bg-black/20 rounded border border-gray-800 focus:border-pink-500 focus:outline-none resize-none"
                             value={characterDetail.personality}
                             onChange={(e) => handleFieldChange('personality', e.target.value)}
                             disabled={node.locked}
                             onPointerDown={(e) => e.stopPropagation()}
                         />
                     </div>
                 </div>
             )}
          </div>
      </div>
    </div>
  );
};

export default CharacterNode;