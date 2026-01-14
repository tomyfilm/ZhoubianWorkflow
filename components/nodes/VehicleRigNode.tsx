import React, { useState } from 'react';
import { Node, VehicleRigNodeData } from '../../types';

interface VehicleRigNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
}

const VEHICLE_DATA = {
    car: {
        camera: [
            { label: "引擎盖视角 (Hood Mount)", text: "Camera mounted on car hood facing windshield, dynamic low angle, showing occupants through glass." },
            { label: "侧窗挂载 (Hostess Tray)", text: "Camera mounted on side door window (Hostess Tray), shooting profile shot of driver/passenger through open or closed window." },
            { label: "仪表盘视角 (Dash Cam)", text: "Interior shot from dashboard looking back at passengers, wide angle, GoPro style." },
            { label: "后排视角 (Back Seat)", text: "Camera in back seat looking forward over driver's shoulder, showing dashboard and road ahead." },
            { label: "跟拍摇臂 (Russian Arm)", text: "Exterior tracking shot from Russian Arm chase car, high speed dynamic motion blur, low to ground." },
            { label: "后视镜视角 (Rearview)", text: "Close-up reflection in the rearview mirror, focusing on driver's eyes." }
        ],
        seating: [
            { label: "驾驶+副驾 (2人)", text: "Two occupants: Subject A driving on the Left (Driver), Subject B sitting on the Right (Passenger/Shotgun). Conversation profile." },
            { label: "单人驾驶 (Solo)", text: "Solo Driver: Subject A driving on the Left side, hands on steering wheel, focused on road." },
            { label: "后排商务 (VIP)", text: "VIP Seating: Subject sitting in the rear right seat (Boss position), Subject B (Driver) visible in front left blurry background." },
            { label: "全家出游 (4人)", text: "Four occupants: Driver and Passenger in front, Two subjects in the back seat visible through gap." }
        ]
    },
    bike: {
        camera: [
            { label: "车把主观 (Handlebar POV)", text: "POV shot from handlebars looking at road, speedometer visible in foreground." },
            { label: "侧面跟拍 (Side Tracking)", text: "Profile tracking shot matching speed of motorcycle, low angle, blurred background." },
            { label: "头盔特写 (Helmet Cam)", text: "Shot mounted on helmet visor looking at face, reflection in visor." },
            { label: "后轮低角 (Low Wheel)", text: "Extreme low angle near rear wheel exhaust, motion blur on asphalt." }
        ],
        seating: [
            { label: "单人骑行 (Solo)", text: "Single Rider: Leaning forward, hands gripping handlebars, focused posture." },
            { label: "双人同乘 (Tandem)", text: "Two Riders: Driver in front, Passenger holding driver's waist from behind (pillion)." }
        ]
    },
    aircraft: {
        camera: [
            { label: "驾驶舱主观 (Cockpit POV)", text: "POV from pilot's seat, complex instrument panel in foreground, sky visible through canopy." },
            { label: "机翼伴飞 (Wingman)", text: "Exterior air-to-air shot, camera floating near wingtip, clouds passing rapidly." },
            { label: "正面特写 (Nose Cam)", text: "Head-on exterior shot showing propeller/intake and pilot in cockpit through glass." }
        ],
        seating: [
            { label: "并排双座 (Side-by-Side)", text: "Two Pilots sitting side-by-side, Pilot Left and Co-Pilot Right." },
            { label: "串列双座 (Tandem)", text: "Tandem Seating: Pilot in front, WSO/Passenger directly behind." }
        ]
    }
};

const VehicleRigNode: React.FC<VehicleRigNodeProps> = ({ 
    node, 
    onUpdate, 
    onToggleLock, 
    onPortMouseUp, 
    onPortMouseDown 
}) => {
  const data = node.data.vehicleData || { vehicleType: 'car' };
  const currentRig = VEHICLE_DATA[data.vehicleType];
  const [copied, setCopied] = useState(false);

  const fullPrompt = `${data.selectedCamPrompt || ''} ${data.selectedSeatPrompt || ''}`.trim();

  const handleCopy = () => {
      if (!fullPrompt) return;
      navigator.clipboard.writeText(fullPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
  };

  const updateType = (type: 'car' | 'bike' | 'aircraft') => {
      onUpdate(node.id, { vehicleData: { ...data, vehicleType: type, selectedCamPrompt: undefined, selectedSeatPrompt: undefined } });
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Output Port */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'control', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'control', false)}
         title="Text Output"
      >
          <div className="w-5 h-5 rounded-full bg-slate-400 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-slate-300 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Prompt Out</span>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        {/* Header */}
        <div className="bg-slate-700/50 border-b border-slate-600 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing flex-none pl-4 h-12">
            <span className="text-slate-200 font-bold text-sm uppercase tracking-wider select-text flex items-center gap-2">
                🚗 Vehicle Rig
            </span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-400'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
        </div>

        <div className="flex-1 flex flex-col bg-[#1a1a1a] min-h-0 overflow-y-auto custom-scrollbar p-3 gap-3 nodrag">
            
            {/* Type Selector */}
            <div className="flex gap-1 bg-black/40 p-1 rounded border border-gray-800">
                {(['car', 'bike', 'aircraft'] as const).map(type => (
                    <button
                        key={type}
                        className={`flex-1 py-1.5 text-[10px] uppercase font-bold rounded transition-colors
                            ${data.vehicleType === type ? 'bg-slate-600 text-white' : 'text-gray-500 hover:text-gray-300'}`}
                        onClick={() => updateType(type)}
                    >
                        {type === 'car' ? 'Car' : type === 'bike' ? 'Bike' : 'Air'}
                    </button>
                ))}
            </div>

            {/* Camera Rigs */}
            <div className="flex flex-col gap-2">
                <label className="text-[10px] text-nuke-accent font-bold uppercase tracking-wider">Camera Angles</label>
                <div className="grid grid-cols-1 gap-1">
                    {currentRig.camera.map((item, idx) => (
                        <button
                            key={idx}
                            className={`text-left px-2 py-1.5 rounded text-[10px] border transition-all flex justify-between items-center group/btn
                                ${data.selectedCamPrompt === item.text 
                                    ? 'bg-nuke-accent/20 border-nuke-accent text-nuke-accent' 
                                    : 'bg-black/20 border-gray-800 text-gray-400 hover:border-gray-600 hover:text-gray-200'}`}
                            onClick={() => onUpdate(node.id, { vehicleData: { ...data, selectedCamPrompt: item.text } })}
                        >
                            <span className="font-bold">{item.label}</span>
                            {data.selectedCamPrompt === item.text && <span className="text-xs">✓</span>}
                        </button>
                    ))}
                </div>
            </div>

            {/* Seating */}
            <div className="flex flex-col gap-2 pt-2 border-t border-gray-800">
                <label className="text-[10px] text-blue-400 font-bold uppercase tracking-wider">Passenger / Seating</label>
                <div className="grid grid-cols-1 gap-1">
                    {currentRig.seating.map((item, idx) => (
                        <button
                            key={idx}
                            className={`text-left px-2 py-1.5 rounded text-[10px] border transition-all flex justify-between items-center
                                ${data.selectedSeatPrompt === item.text 
                                    ? 'bg-blue-900/30 border-blue-500 text-blue-400' 
                                    : 'bg-black/20 border-gray-800 text-gray-400 hover:border-gray-600 hover:text-gray-200'}`}
                            onClick={() => onUpdate(node.id, { vehicleData: { ...data, selectedSeatPrompt: item.text } })}
                        >
                            <span className="font-bold">{item.label}</span>
                            {data.selectedSeatPrompt === item.text && <span className="text-xs">✓</span>}
                        </button>
                    ))}
                </div>
            </div>

            {/* Preview & Copy */}
            <div className="mt-auto pt-3 flex flex-col gap-2">
                <textarea
                    className="w-full h-16 bg-black/40 border border-gray-700 rounded p-2 text-[10px] text-gray-300 resize-none focus:outline-none"
                    value={fullPrompt}
                    readOnly
                    placeholder="Select Camera and Seating options above..."
                />
                <button
                    className={`w-full py-1.5 rounded text-[10px] font-bold uppercase tracking-wider transition-all
                        ${!fullPrompt 
                            ? 'bg-gray-800 text-gray-600 cursor-not-allowed' 
                            : copied 
                                ? 'bg-green-600 text-white' 
                                : 'bg-slate-600 hover:bg-slate-500 text-white'}`}
                    onClick={handleCopy}
                    disabled={!fullPrompt}
                >
                    {copied ? 'Copied to Clipboard!' : 'Copy Full Prompt'}
                </button>
            </div>

        </div>
      </div>
    </div>
  );
};

export default VehicleRigNode;