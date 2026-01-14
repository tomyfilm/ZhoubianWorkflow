
import React, { useState } from 'react';
import { Node } from '../../types';

interface PromptLibraryNodeProps {
  node: Node;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
}

const PROMPTS = [
    { 
        category: "Camera Movement: Fixed (固定机位)",
        items: [
            { label: "锁定镜头 (Locked-Off)", text: "Locked-Off Camera. The camera remains completely static and motionless on a tripod, emphasizing stillness or allowing action to pass through the frame." },
            { label: "摇镜头 (Pan)", text: "Pan Right/Left. The camera rotates horizontally from a fixed position, scanning the scene." },
            { label: "仰俯镜头 (Tilt)", text: "Tilt Up/Down. The camera rotates vertically from a fixed position, revealing height or scale." },
            { label: "变焦推进 (Zoom In)", text: "Slow Zoom In. Smooth focal length change to narrow the field of view without moving the camera." },
            { label: "变焦拉远 (Zoom Out)", text: "Slow Zoom Out. Widening the field of view to reveal context without moving the camera." },
            { label: "快速变焦 (Crash Zoom)", text: "Crash Zoom. Extremely rapid snap zoom into the subject's face for dramatic/comedic effect." }
        ]
    },
    { 
        category: "Camera Movement: Dynamic (移动运镜)",
        items: [
            { label: "推镜头 (Dolly In)", text: "Dolly In / Push In. The camera physically moves forward towards the subject, increasing intimacy." },
            { label: "拉镜头 (Dolly Out)", text: "Dolly Out / Pull Back. The camera physically moves backwards, distancing from subject and revealing environment." },
            { label: "移镜头 (Truck)", text: "Truck Left/Right. The camera moves laterally (sideways) parallel to the scene." },
            { label: "跟镜头 (Tracking)", text: "Tracking Shot. The camera follows the moving subject, matching their speed and keeping them in frame." },
            { label: "环绕镜头 (Arc)", text: "Arc Shot / Orbit. The camera moves in a 360-degree circle around the static subject." },
            { label: "升降运镜 (Boom/Pedestal)", text: "Boom Up/Down / Pedestal Shot. The camera moves vertically straight up or down, changing the perspective height." },
            { label: "希区柯克 (Dolly Zoom)", text: "Cinematic Dolly Zoom / Vertigo Effect. The camera moves forward while zooming out. The subject remains fixed in size, but the background behind them dramatically expands and stretches deep into the distance, creating a dizzying perspective warp." },
            { label: "甩镜头 (Whip Pan)", text: "Whip Pan / Swish Pan. Extremely fast horizontal rotation creating a directional motion blur transition." },
            { label: "手持/抖动 (Handheld)", text: "Handheld Camera. Organic, shaky, unstable motion. Documentary realism style." },
            { label: "荷兰倾 (Rolling)", text: "Dutch Roll. The camera rotates on its Z-axis, causing the horizon to tilt and spin during the shot." },
            { label: "自拍视角 (Selfie)", text: "Selfie Angle / Vlog Style. Camera held at arm's length looking back at the subject's face, moving with them." },
            { label: "第一人称 (FPV)", text: "FPV Drone Shot. High-speed, fluid flight dynamics, banking and diving through the environment." },
            { label: "穿越运镜 (Pass-through)", text: "Pass-through Shot. The camera flies through a narrow gap (like a window or keyhole) to reveal a new space." }
        ]
    },
    { 
        category: "Extreme Angles (极端视角)",
        items: [
            { label: "超级仰视 (Worm's Eye)", text: "Extreme Low Angle, worm's-eye view, looking up from ground level, imposing perspective, epic scale" },
            { label: "上帝视角 (God's Eye)", text: "God's Eye View, top-down 90 degree angle, aerial plan view, straight down, map-like layout" },
            { label: "飞鸟鸟瞰 (Bird's Eye)", text: "Bird's Eye View, high aerial drone shot, establishing shot from above, wide environmental view" },
            { label: "鱼眼镜头 (Fisheye)", text: "Fisheye Lens, 8mm lens, strong barrel distortion, spherical aesthetic, dynamic action, skate video style" },
            { label: "全景 (Panorama)", text: "Panoramic Shot, Ultra Wide Angle, 14mm lens, vast scale, epic environment, IMAX format" },
        ]
    },
    { 
        category: "Cinematic Angles (电影感视角)",
        items: [
            { label: "荷兰角 (Dutch Angle)", text: "Dutch Angle, tilted horizon, unease, dynamic tension, diagonal composition" },
            { label: "过肩镜头 (OTS)", text: "Over-The-Shoulder composition, camera looking past a blurred foreground element, conversational angle" },
            { label: "主观视角 (POV)", text: "First-Person Point of View (POV), handheld camera movement, immersive perspective from eye level" },
            { label: "低角度 (Heroic)", text: "Low Angle Shot, camera positioned low looking upwards, heroic perspective, powerful composition" },
            { label: "高角度 (Vulnerable)", text: "High Angle Shot, camera positioned high looking downwards, diminishing perspective, isolated feel" },
        ]
    },
    { 
        category: "Framing (景别)",
        items: [
            { label: "大特写 (Extreme Close-up)", text: "Extreme Close-Up (ECU), macro detail on focal point, intense emotion, highly detailed texture" },
            { label: "特写 (Close-up)", text: "Close-Up (CU), tight framing on main subject, focus on expression, shallow depth of field, bokeh" },
            { label: "中景 (Medium Shot)", text: "Medium Shot (MS), neutral framing from waist up, standard narrative composition" },
            { label: "远景 (Wide Shot)", text: "Wide Shot (WS), wide framing capturing the subject within the environment, establishing spatial context" },
        ]
    },
    {
        category: "Time & Speed (时间与速度)",
        items: [
            { label: "升格/慢动作 (Slow Motion)", text: "High Speed Camera, Slow Motion, 120fps, fluid liquid motion, suspended particles, dreamlike slowness, detailed physics." },
            { label: "延时摄影 (Time-lapse)", text: "Time-lapse photography, long exposure light trails, speeding clouds, bustling traffic, passage of time, hyperlapse." }
        ]
    }
];

const PromptLibraryNode: React.FC<PromptLibraryNodeProps> = ({ 
    node, 
    onToggleLock,
    onPortMouseUp, 
    onPortMouseDown 
}) => {
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const handleCopy = (text: string) => {
      navigator.clipboard.writeText(text);
      setCopiedText(text);
      setTimeout(() => setCopiedText(null), 1000);
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Output Port (Right) - Optional, allows connecting to Text Control to pass preset directly maybe? */}
      <div 
         className="absolute -right-3 top-12 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'text', false)}
         onMouseUp={(e) => onPortMouseUp(e, node.id, 'text', false)}
         title="Text Output"
      >
          <div className="w-5 h-5 rounded-full bg-gray-400 border-2 border-white shadow-md"></div>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        {/* Header */}
        <div className="bg-gray-800 border-b border-gray-700 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing flex-none pl-4 h-12">
            <span className="text-gray-300 font-bold text-sm uppercase tracking-wider select-text flex items-center gap-2">
                📚 Prompt Book
            </span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-400'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
        </div>

        <div className="flex-1 flex flex-col bg-[#1a1a1a] min-h-0 overflow-y-auto custom-scrollbar p-3 gap-4 nodrag">
            <div className="text-[10px] text-gray-500 italic mb-1">
                Click copy, then paste into <b>Director</b> or <b>Video</b> prompt box.
            </div>

            {PROMPTS.map((cat, i) => (
                <div key={i} className="flex flex-col gap-2">
                    <div className="text-[10px] text-nuke-accent font-bold uppercase tracking-widest border-b border-gray-800 pb-1 sticky top-0 bg-[#1a1a1a] z-10 py-1">
                        {cat.category}
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                        {cat.items.map((item, j) => (
                            <div key={j} className="flex items-center justify-between group/item bg-black/20 hover:bg-black/40 rounded px-2 py-1.5 transition-colors border border-transparent hover:border-gray-700">
                                <div className="flex flex-col overflow-hidden mr-2 min-w-0 flex-1">
                                    <span className="text-xs text-gray-200 font-bold truncate">{item.label}</span>
                                    <span className="text-[9px] text-gray-500 truncate font-mono opacity-70">{item.text}</span>
                                </div>
                                <button
                                    className={`px-2 py-1 rounded text-[10px] font-bold uppercase transition-all flex-none
                                        ${copiedText === item.text 
                                            ? 'bg-green-600 text-white shadow-[0_0_10px_rgba(34,197,94,0.5)]' 
                                            : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'}`}
                                    onClick={() => handleCopy(item.text)}
                                >
                                    {copiedText === item.text ? 'Copied' : 'Copy'}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
      </div>
    </div>
  );
};

export default PromptLibraryNode;
