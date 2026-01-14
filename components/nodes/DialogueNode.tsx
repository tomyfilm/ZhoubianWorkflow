import React from 'react';
import { Node, DialogueItem } from '../../types';

interface DialogueNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseUp: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onTranslate: (id: string) => void;
  onTranslateLine?: (id: string, index: number) => void;
}

const LANGUAGES = [
  { code: 'English', label: '🇺🇸 English' },
  { code: 'Chinese (Simplified)', label: '🇨🇳 Chinese (口语)' },
  { code: 'Japanese', label: '🇯🇵 Japanese' },
  { code: 'Korean', label: '🇰🇷 Korean' },
  { code: 'Spanish', label: '🇪🇸 Spanish' },
  { code: 'French', label: '🇫🇷 French' },
  { code: 'German', label: '🇩🇪 German' },
  { code: 'Russian', label: '🇷🇺 Russian' },
];

const DialogueNode: React.FC<DialogueNodeProps> = ({ node, onUpdate, onToggleLock, onPortMouseUp, onPortMouseDown, onTranslate, onTranslateLine }) => {
  const items = node.data.dialogueContent || [];

  const handleItemChange = (index: number, field: keyof DialogueItem, value: string) => {
      const newItems = [...items];
      newItems[index] = { ...newItems[index], [field]: value };
      onUpdate(node.id, { dialogueContent: newItems });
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
        <div className="w-5 h-5 rounded-full bg-purple-500 border-2 border-white shadow-md"></div>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
          <div className="bg-purple-900/20 border-b border-purple-900/30 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing h-12 pl-6">
            <span className="text-purple-400 font-bold text-sm uppercase tracking-wider select-text">{node.label}</span>
            <button 
              className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
              onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
            >
              {node.locked ? '🔒' : '🔓'}
            </button>
          </div>
          
          {/* Controls Area */}
          <div className="bg-black/20 p-2 flex flex-col gap-2 border-b border-gray-800 nodrag">
              <div className="flex gap-2">
                 <select 
                    className="flex-1 bg-black/40 border border-gray-700 text-gray-300 text-[10px] rounded px-1 py-1 focus:border-purple-500 focus:outline-none"
                    value={node.data.selectedLanguage || 'Chinese (Simplified)'}
                    onChange={(e) => onUpdate(node.id, { selectedLanguage: e.target.value })}
                    disabled={node.locked}
                 >
                    {LANGUAGES.map(lang => (
                      <option key={lang.code} value={lang.code}>{lang.label}</option>
                    ))}
                 </select>
                 
                 <button
                    className={`px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-colors
                       ${node.data.isLoading 
                         ? 'bg-purple-900/30 text-purple-500 cursor-not-allowed' 
                         : 'bg-purple-600 hover:bg-purple-500 text-white'}`}
                    onClick={() => onTranslate(node.id)}
                    disabled={node.data.isLoading || node.locked || items.length === 0}
                    title="Translate ALL lines"
                 >
                    {node.data.isLoading ? 'Translating...' : 'Translate All'}
                 </button>
              </div>
              {node.data.error && (
                  <div className="text-red-400 text-[10px] bg-red-900/20 px-1 rounded truncate" title={node.data.error}>
                      {node.data.error}
                  </div>
              )}
          </div>

          <div className={`flex-1 overflow-auto p-0 bg-neutral-900 custom-scrollbar nodrag ${node.locked ? 'opacity-50 pointer-events-none' : ''}`}>
             {items.length === 0 ? (
                <div className="text-gray-600 text-center mt-10 italic">Waiting for lines...</div>
            ) : (
                <div className="divide-y divide-neutral-800">
                    {items.map((item, idx) => (
                        <div key={idx} className="p-3 hover:bg-neutral-800/30 flex gap-4 group relative">
                            <div className="w-24 shrink-0 flex flex-col gap-1">
                                <input 
                                    className="w-full bg-transparent text-right font-bold text-purple-300 text-sm uppercase focus:bg-black/40 focus:outline-none rounded px-1 border border-transparent focus:border-purple-500/30 transition-colors placeholder-purple-900/50"
                                    value={item.character}
                                    onChange={(e) => handleItemChange(idx, 'character', e.target.value)}
                                    placeholder="Name"
                                />
                                <input 
                                    className="w-full bg-transparent text-right text-[10px] text-gray-500 italic focus:bg-black/40 focus:outline-none rounded px-1 border border-transparent focus:border-purple-500/30 transition-colors placeholder-gray-700"
                                    value={item.emotion || ''}
                                    onChange={(e) => handleItemChange(idx, 'emotion', e.target.value)}
                                    placeholder="(emotion)"
                                />
                            </div>
                            <div className="flex-1 border-l border-neutral-700 pl-4 relative">
                                <textarea
                                    className="w-full bg-transparent text-gray-300 font-serif leading-relaxed text-sm resize-none focus:bg-black/40 focus:outline-none rounded p-1 border border-transparent focus:border-purple-500/30 transition-colors h-full min-h-[3.5rem] overflow-hidden pr-8"
                                    value={item.line}
                                    onChange={(e) => handleItemChange(idx, 'line', e.target.value)}
                                    placeholder="Dialogue line..."
                                    style={{ resize: 'vertical' }}
                                />
                                {/* Single Line Translate Button */}
                                <button
                                    className="absolute right-0 top-1 text-[10px] text-gray-600 hover:text-purple-400 opacity-0 group-hover:opacity-100 transition-all px-1"
                                    onClick={() => onTranslateLine && onTranslateLine(node.id, idx)}
                                    title="Translate this line only"
                                    disabled={node.data.isLoading}
                                >
                                    文/A
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
          </div>
      </div>
    </div>
  );
};

export default DialogueNode;