import React, { useRef, useState } from 'react';
import { Node } from '../../types';

interface UploadNodeProps {
  node: Node;
  onUpdate: (id: string, data: Partial<Node['data']>) => void;
  onToggleLock: (id: string) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onPortMouseUp?: (e: React.MouseEvent, nodeId: string, portName: string, isInput?: boolean) => void;
  onSendToVisualGen: (nodeId: string, imageBase64: string) => void;
}

interface UploadingFile {
  name: string;
  size: number;
  progress: number;
}

const formatSize = (bytes: number) => {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

const UploadNode: React.FC<UploadNodeProps> = ({ node, onUpdate, onToggleLock, onPortMouseDown, onPortMouseUp, onSendToVisualGen }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const images = node.data.uploadedImages || [];
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files: File[] = Array.from(e.target.files);
      
      // Initialize uploading state
      setUploadingFiles(files.map(f => ({ 
        name: f.name, 
        size: f.size, 
        progress: 0 
      })));

      const filePromises = files.map(file => {
        return new Promise<string>((resolve) => {
          const reader = new FileReader();
          
          reader.onprogress = (ev) => {
            if (ev.lengthComputable) {
              const percent = Math.round((ev.loaded / ev.total) * 100);
              setUploadingFiles(prev => prev.map(u => 
                u.name === file.name ? { ...u, progress: percent } : u
              ));
            }
          };

          reader.onload = (ev) => {
            if (ev.target?.result) {
               resolve(ev.target.result as string);
            } else {
               resolve("");
            }
          };
          
          reader.readAsDataURL(file);
        });
      });

      Promise.all(filePromises).then(results => {
        const validResults = results.filter(r => r !== "");
        // We use the images from props (closure) here. 
        // Ideally we would want the freshest state, but for this interaction it should be fine.
        onUpdate(node.id, { uploadedImages: [...images, ...validResults] });
        setUploadingFiles([]); // Clear uploading state
        
        // Reset file input
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
      });
    }
  };

  const removeImage = (index: number) => {
    const newImages = [...images];
    newImages.splice(index, 1);
    onUpdate(node.id, { uploadedImages: newImages });
  };

  return (
    <div className={`relative flex flex-col h-full rounded-lg transition-shadow duration-200 group
      ${node.selected ? 'ring-2 ring-nuke-accent shadow-[0_0_20px_rgba(247,147,30,0.3)]' : ''}
    `}>
      {/* Input Port */}
      <div 
        className="absolute -left-3 top-3 w-6 h-6 flex items-center justify-center cursor-crosshair hover:scale-125 transition-transform z-20"
        onMouseDown={(e) => onPortMouseDown(e, node.id, 'in', true)}
        onMouseUp={(e) => onPortMouseUp && onPortMouseUp(e, node.id, 'in', true)}
        title="Input"
      >
        <div className="w-5 h-5 rounded-full bg-gray-500 border-2 border-white shadow-md"></div>
      </div>

      <div className="flex flex-col h-full bg-nuke-panel rounded-lg border border-nuke-node overflow-hidden">
        <div className="bg-gray-700/50 border-b border-gray-600 px-3 py-2 flex items-center justify-between cursor-grab active:cursor-grabbing h-12">
           <span className="text-gray-300 font-bold text-sm uppercase tracking-wider select-text">Local Assets</span>
           <button 
            className={`text-xs p-1 rounded hover:bg-black/50 ${node.locked ? 'text-red-400' : 'text-gray-500'}`}
            onClick={(e) => { e.stopPropagation(); onToggleLock(node.id); }}
          >
            {node.locked ? '🔒' : '🔓'}
          </button>
        </div>

        <div className="flex-1 bg-neutral-900 p-2 overflow-auto custom-scrollbar flex flex-col gap-2 nodrag">
          {images.length === 0 && uploadingFiles.length === 0 ? (
            <div 
              className="flex-1 border-2 border-dashed border-gray-700 rounded flex items-center justify-center text-gray-600 text-xs cursor-pointer hover:border-gray-500 hover:text-gray-400 transition-colors p-4 text-center"
              onClick={() => fileInputRef.current?.click()}
            >
              Click to upload Ref Images (Face, Props, Style)
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {images.map((img, idx) => (
                <div key={`img-${idx}`} className="relative group aspect-square bg-black rounded overflow-hidden border border-gray-800">
                  <img src={img} className="w-full h-full object-cover" alt={`upload-${idx}`} />
                  
                  {/* Delete Button */}
                  <button 
                    className="absolute top-1 right-1 bg-red-900/80 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition-opacity z-10"
                    onClick={(e) => { e.stopPropagation(); removeImage(idx); }}
                    title="Remove"
                  >
                    ✕
                  </button>

                  {/* Send to Gen Button */}
                  <button
                    className="absolute bottom-1 right-1 bg-cyan-600/90 hover:bg-cyan-500 text-white rounded w-6 h-6 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-10"
                    onClick={(e) => { e.stopPropagation(); onSendToVisualGen(node.id, img); }}
                    title="Send to Visual Gen Node as Main Image"
                  >
                    🪄
                  </button>
                </div>
              ))}
              
              {/* Uploading Placeholders */}
              {uploadingFiles.map((file, idx) => (
                <div key={`uploading-${idx}`} className="relative aspect-square bg-gray-800 rounded border border-gray-700 flex flex-col items-center justify-center p-2 text-xs text-gray-400 gap-1.5 shadow-inner">
                    <span className="font-bold text-[10px] text-gray-300 font-mono tracking-tight">{formatSize(file.size)}</span>
                    <div className="w-full h-1 bg-gray-900 rounded-full overflow-hidden border border-gray-700">
                        <div 
                            className="h-full bg-nuke-accent transition-all duration-150 ease-linear"
                            style={{ width: `${file.progress}%` }}
                        />
                    </div>
                    <span className="text-[9px] text-nuke-accent font-mono">{file.progress}%</span>
                </div>
              ))}

              <div 
                  className="aspect-square border border-dashed border-gray-700 rounded flex items-center justify-center text-gray-500 text-lg cursor-pointer hover:bg-white/5"
                  onClick={() => fileInputRef.current?.click()}
                  title="Add more"
              >
                  +
              </div>
            </div>
          )}
          <input 
              type="file" 
              multiple 
              accept="image/*" 
              ref={fileInputRef} 
              className="hidden" 
              onChange={handleFileChange}
          />
        </div>
      </div>

      {/* Output Port */}
      <div 
         className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-20 group/port"
         onMouseDown={(e) => onPortMouseDown(e, node.id, 'ref', false)}
         onMouseUp={(e) => onPortMouseUp && onPortMouseUp(e, node.id, 'ref', false)}
         title="Reference Output"
      >
          <div className="w-5 h-5 rounded-full bg-gray-400 border-2 border-white shadow-md"></div>
          <span className="absolute right-7 text-xs font-bold text-gray-300 bg-black/80 px-2 py-0.5 rounded opacity-0 group-hover/port:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">Ref Out</span>
      </div>

    </div>
  );
};

export default UploadNode;