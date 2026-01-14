
import React from 'react';
import { Node, CanvasTransform } from '../types';

interface MiniMapProps {
  nodes: Node[];
  transform: CanvasTransform;
  onAutoArrange: () => void;
  bgColor: string;
  onBgColorChange: (color: string) => void;
}

const MiniMap: React.FC<MiniMapProps> = ({ nodes, transform, onAutoArrange, bgColor, onBgColorChange }) => {
  // Calculate bounding box of all nodes
  const xs = nodes.map(n => n.x);
  const ys = nodes.map(n => n.y);
  const minX = Math.min(...xs, 0);
  const minY = Math.min(...ys, 0);
  const maxX = Math.max(...xs.map((x, i) => x + nodes[i].width), 2000);
  const maxY = Math.max(...ys.map((y, i) => y + nodes[i].height), 2000);

  const worldWidth = maxX - minX + 500; // padding
  const worldHeight = maxY - minY + 500;

  const mapWidth = 160;
  const mapHeight = 100;

  const scale = Math.min(mapWidth / worldWidth, mapHeight / worldHeight);

  // Helper to scale coordinates
  const s = (val: number) => val * scale;
  
  // Calculate viewport rect in mini-map space
  const viewX = -transform.x / transform.scale;
  const viewY = -transform.y / transform.scale;
  const viewW = window.innerWidth / transform.scale;
  const viewH = window.innerHeight / transform.scale;

  const getNodeColor = (type: string) => {
      switch(type) {
          case 'expander': return '#eab308'; // yellow-500
          case 'script': return '#3b82f6'; // blue-500
          case 'storyboard': return '#22c55e'; // green-500
          case 'dialogue': return '#a855f7'; // purple-500
          case 'scene': return '#ea580c'; // orange-600
          case 'character': return '#ec4899'; // pink-500
          case 'image': return '#06b6d4'; // cyan-500
          case 'vehicle-rig': return '#475569'; // slate-600
          case 'element-gen': return '#84cc16'; // lime-500
          default: return '#666';
      }
  };

  return (
    <div className="absolute bottom-4 right-4 flex flex-col gap-1.5 nodrag z-50">
        {/* Map Container */}
        <div 
            className="bg-nuke-panel border border-nuke-node rounded-lg shadow-2xl overflow-hidden relative group"
            style={{ width: mapWidth, height: mapHeight }}
        >
            <svg width="100%" height="100%" viewBox={`${minX} ${minY} ${worldWidth} ${worldHeight}`}>
                {/* Nodes */}
                {nodes.map(node => (
                    <rect
                        key={node.id}
                        x={node.x}
                        y={node.y}
                        width={node.width}
                        height={node.height}
                        fill={getNodeColor(node.type)}
                        opacity={0.6}
                    />
                ))}
                
                {/* Viewport Indicator */}
                <rect
                    x={viewX}
                    y={viewY}
                    width={viewW}
                    height={viewH}
                    fill="none"
                    stroke="white"
                    strokeWidth={5 / scale}
                    strokeDasharray={`${10/scale},${10/scale}`}
                    opacity={0.5}
                />
            </svg>

            {/* Overlay Controls */}
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                 <button
                    onClick={onAutoArrange}
                    className="bg-nuke-accent text-black text-[9px] font-bold px-2 py-1 rounded hover:scale-105 transition-transform"
                 >
                    Auto Arrange
                 </button>
            </div>
        </div>

        {/* Bottom Toolbar: Color Picker */}
        <div className="flex items-center gap-2 bg-nuke-panel backdrop-blur rounded p-1 border border-nuke-node w-full">
             <div className="relative w-4 h-4 rounded-full overflow-hidden border border-gray-500 cursor-pointer hover:border-white transition-colors flex-none">
                <input 
                    type="color" 
                    value={bgColor}
                    onChange={(e) => onBgColorChange(e.target.value)}
                    className="absolute inset-0 w-[150%] h-[150%] -left-1/4 -top-1/4 cursor-pointer p-0 border-0"
                    title="Change Background Color"
                />
             </div>
             <span className="text-[9px] text-gray-400 uppercase tracking-wider font-bold">Canvas BG</span>
        </div>
    </div>
  );
};

export default MiniMap;
