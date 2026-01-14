import React from 'react';
import { Node } from '../../types';

interface StyleControlNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onTriggerDownstream: (nodeId: string) => void;
}

const STYLES = [
  { label: "Hand-drawn", sub: "Concept Art", desc: "Sketchy, loose pencil lines" },
  { label: "Comic Book", sub: "Graphic Novel", desc: "Bold ink lines, flat colors" },
  { label: "2D Cartoon", sub: "Anime/Animation", desc: "Clean lines, cel shading" },
  { label: "3D Cartoon", sub: "Pixar Style", desc: "Soft lighting, cute, rendered" },
  { label: "C4D Render", sub: "Abstract 3D", desc: "Clay/Plastic textures, studio light" },
  { label: "Super Real", sub: "Unreal Engine 5", desc: "Highly detailed 3D render" },
  { label: "Real Photo", sub: "Live Action", desc: "Photorealistic, 8k, cinematic" },
];

const StyleControlNode: React.FC<StyleControlNodeProps> = ({ node, onUpdate, onToggleLock, onPortMouseUp, onPortMouseDown, onTriggerDownstream }) => {
  const currentIndex = node.data.stylePreference ?? 3; // Default to 3D Cartoon
  const currentStyle = STYLES[currentIndex] || STYLES[3];

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate(node.id, { stylePreference: parseInt(e.target.value) });
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Output Port (Right Center) */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'control', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'control', false)}
         title="Style Output"
      >
          <div className="w-5 h-5 rounded-full bg-pink-400 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-pink-300 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Style Out</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        <div className="bg-pink-900/20 border-b border-pink-900/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing h-12 pl-6">
           <span className="text-pink-400 font-bold text-sm uppercase tracking-wider select-text">Style Mixer</span>
           <button 
            className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
            onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
          >
            {node.locked ? '🔒' : '🔓'}
          </button>
        </div>

        <div className="flex-1 bg-black/20 p-4 flex flex-col gap-4 relative nodrag">
            <div className="flex flex-col gap-1">
                 <div className="flex justify-between items-end mb-2">
                     <div className="flex flex-col">
                        <span className="text-xl font-bold text-white tracking-tight leading-none">{currentStyle.label}</span>
                        <span className="text-[10px] text-pink-400 font-bold uppercase tracking-wider">{currentStyle.sub}</span>
                     </div>
                     <span className="text-[10px] text-gray-400 font-mono text-right max-w-[100px] leading-tight">{currentStyle.desc}</span>
                 </div>
                 
                 <div className="relative h-10 flex items-center mt-2">
                    {/* Gradient Background Track */}
                    <div className="absolute w-full h-1.5 bg-gray-800 rounded-full overflow-hidden">
                        <div 
                            className="h-full bg-gradient-to-r from-pink-900 via-pink-600 to-pink-400 transition-all duration-300 ease-out"
                            style={{ width: `${(currentIndex / 6) * 100}%` }}
                        />
                    </div>
                    
                    <input 
                       type="range"
                       min="0"
                       max="6"
                       step="1"
                       value={currentIndex}
                       onChange={handleChange}
                       className="w-full h-full bg-transparent appearance-none cursor-pointer z-10 absolute inset-0
                                  [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 
                                  [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-pink-500 
                                  [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(236,72,153,0.5)] [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-110"
                       disabled={node.locked}
                       onPointerDown={(e) => e.stopPropagation()}
                    />
                    
                    {/* Tick marks */}
                    <div className="absolute w-full flex justify-between px-1 pointer-events-none opacity-50 top-1/2 -translate-y-1/2">
                        {[0,1,2,3,4,5,6].map(i => (
                            <div key={i} className={`w-1 h-1 rounded-full transition-colors duration-300 ${i <= currentIndex ? 'bg-pink-300' : 'bg-gray-600'}`}></div>
                        ))}
                    </div>
                 </div>
                 <div className="flex justify-between text-[8px] text-gray-600 font-mono mt-1 uppercase">
                     <span>Sketch</span>
                     <span>Real</span>
                 </div>
            </div>
            
            <button 
              className="bg-pink-700 hover:bg-pink-600 text-white text-[10px] uppercase font-bold py-2 rounded transition-colors shadow-lg mt-auto border border-pink-600"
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

export default StyleControlNode;