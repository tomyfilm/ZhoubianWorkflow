
import React from 'react';
import { Node, LensNodeData } from '../../types';

interface LensNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
}

const FOCAL_LENGTHS = [
    { val: "16mm", label: "16mm (Ultra Wide)" },
    { val: "24mm", label: "24mm (Wide)" },
    { val: "35mm", label: "35mm (Classic)" },
    { val: "50mm", label: "50mm (Human Eye)" },
    { val: "85mm", label: "85mm (Portrait)" },
    { val: "135mm", label: "135mm (Telephoto)" },
    { val: "200mm", label: "200mm (Compressed)" },
];

const APERTURES = [
    { val: "f/1.4", label: "f/1.4 (Dreamy/Blurry)" },
    { val: "f/2.8", label: "f/2.8 (Cinematic)" },
    { val: "f/5.6", label: "f/5.6 (Natural)" },
    { val: "f/11", label: "f/11 (Deep Focus)" },
];

const LENS_CHARS = [
    { val: "Modern Sharp", label: "Modern Clean (Sharp)" },
    { val: "Anamorphic", label: "Anamorphic (Oval Bokeh)" },
    { val: "Vintage", label: "Vintage (Soft/Swirly)" },
    { val: "Macro", label: "Macro (Detailed)" },
    { val: "Tilt-Shift", label: "Tilt-Shift (Miniature)" },
    { val: "Probe Lens", label: "Laowa Probe (Bug Eye)" },
];

const RIGS = [
    { val: "Tripod", label: "Static Tripod" },
    { val: "Handheld", label: "Handheld (Organic)" },
    { val: "Steadicam", label: "Steadicam (Smooth)" },
    { val: "Dolly Zoom", label: "Dolly Zoom (Vertigo)" },
    { val: "Drone", label: "Drone / Aerial" },
];

const STOCKS = [
    { val: "Digital", label: "Digital Clean (Arri Alexa)" },
    { val: "Kodak Portra 400", label: "Kodak Portra (Warm)" },
    { val: "Kodak Tri-X", label: "B&W Film Noir" },
    { val: "Fujifilm", label: "Fujifilm (Cool/Green)" },
    { val: "Technicolor", label: "Vintage Technicolor" },
];

const LensNode: React.FC<LensNodeProps> = ({ node, onUpdate, onToggleLock, onPortMouseUp, onPortMouseDown }) => {
  const data = node.data.lensData || {
      focalLength: "35mm",
      aperture: "f/2.8",
      lensCharacter: "Anamorphic",
      cameraRig: "Tripod",
      filmStock: "Digital"
  };

  const updateField = (field: keyof LensNodeData, value: string) => {
      onUpdate(node.id, { lensData: { ...data, [field]: value } });
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Output Port */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'lens', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'lens', false)}
         title="Optics Output"
      >
          <div className="w-5 h-5 rounded-full bg-teal-400 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-teal-300 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Lens Out</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        {/* Header */}
        <div className="bg-teal-900/20 border-b border-teal-900/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing flex-none pl-4 h-12">
            <span className="text-teal-400 font-bold text-sm uppercase tracking-wider select-text flex items-center gap-2">
                🎥 Optics & Rig
            </span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-400'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
        </div>

        <div className="flex-1 flex flex-col bg-black/20 p-3 gap-3 nodrag">
            
            {/* Focal Length */}
            <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-500 uppercase font-bold">Focal Length</label>
                <select 
                    className="w-full bg-black/40 border border-gray-700 text-teal-200 text-xs rounded px-2 py-1.5 focus:border-teal-500 focus:outline-none"
                    value={data.focalLength}
                    onChange={(e) => updateField('focalLength', e.target.value)}
                    disabled={node.locked}
                >
                    {FOCAL_LENGTHS.map(opt => <option key={opt.val} value={opt.val}>{opt.label}</option>)}
                </select>
            </div>

            {/* Aperture */}
            <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-500 uppercase font-bold">Aperture / Depth</label>
                <select 
                    className="w-full bg-black/40 border border-gray-700 text-gray-300 text-xs rounded px-2 py-1.5 focus:border-teal-500 focus:outline-none"
                    value={data.aperture}
                    onChange={(e) => updateField('aperture', e.target.value)}
                    disabled={node.locked}
                >
                    {APERTURES.map(opt => <option key={opt.val} value={opt.val}>{opt.label}</option>)}
                </select>
            </div>

            {/* Lens Character */}
            <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-500 uppercase font-bold">Lens Character</label>
                <select 
                    className="w-full bg-black/40 border border-gray-700 text-gray-300 text-xs rounded px-2 py-1.5 focus:border-teal-500 focus:outline-none"
                    value={data.lensCharacter}
                    onChange={(e) => updateField('lensCharacter', e.target.value)}
                    disabled={node.locked}
                >
                    {LENS_CHARS.map(opt => <option key={opt.val} value={opt.val}>{opt.label}</option>)}
                </select>
            </div>

            <div className="h-px bg-gray-800 my-1"></div>

            {/* Film Stock */}
            <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-500 uppercase font-bold">Look / Stock</label>
                <select 
                    className="w-full bg-black/40 border border-gray-700 text-yellow-200/80 text-xs rounded px-2 py-1.5 focus:border-yellow-500 focus:outline-none"
                    value={data.filmStock}
                    onChange={(e) => updateField('filmStock', e.target.value)}
                    disabled={node.locked}
                >
                    {STOCKS.map(opt => <option key={opt.val} value={opt.val}>{opt.label}</option>)}
                </select>
            </div>

            {/* Camera Rig */}
            <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-500 uppercase font-bold">Camera Movement</label>
                <select 
                    className="w-full bg-black/40 border border-gray-700 text-white text-xs rounded px-2 py-1.5 focus:border-white focus:outline-none font-bold"
                    value={data.cameraRig}
                    onChange={(e) => updateField('cameraRig', e.target.value)}
                    disabled={node.locked}
                >
                    {RIGS.map(opt => <option key={opt.val} value={opt.val}>{opt.label}</option>)}
                </select>
            </div>

        </div>
      </div>
    </div>
  );
};

export default LensNode;
