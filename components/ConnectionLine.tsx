import React from 'react';
import { Connection, Node } from '../types';

interface ConnectionLineProps {
  connection: Connection;
  nodes: Node[];
  onSelect: (id: string, multi: boolean) => void;
}

const ConnectionLine: React.FC<ConnectionLineProps> = ({ connection, nodes, onSelect }) => {
  const fromNode = nodes.find((n) => n.id === connection.fromNodeId);
  const toNode = nodes.find((n) => n.id === connection.toNodeId);

  if (!fromNode || !toNode) return null;

  // --- Calculate Start Position (Source) ---
  // Default: Center of the right edge
  let startX = fromNode.x + fromNode.width; 
  let startY = fromNode.y + (fromNode.height / 2);

  // Expander Node: Has 3 distinct output positions on the right side
  if (fromNode.type === 'expander') {
      if (connection.fromPort === 'script') startY = fromNode.y + 68;     // top-14 (56px) + 12px center
      else if (connection.fromPort === 'storyboard') startY = fromNode.y + 120; // top: 108px + 12px center
      else if (connection.fromPort === 'dialogue') startY = fromNode.y + 170;   // top: 158px + 12px center
  }

  // Script Node: Has 3 distinct output positions on the right side (Updated to match explicit pixels in component)
  if (fromNode.type === 'script') {
      if (connection.fromPort === 'analysis') startY = fromNode.y + 62;     // top: 50px + 12px center
      else if (connection.fromPort === 'storyboard') startY = fromNode.y + 122; // top: 110px + 12px center
      else if (connection.fromPort === 'dialogue') startY = fromNode.y + 182;   // top: 170px + 12px center
  }

  // Storyboard Node: Individual Shot Ports
  if (fromNode.type === 'storyboard') {
      if (connection.fromPort === 'text') {
          // Main port at top right header
          startY = fromNode.y + 24; 
      } else if (connection.fromPort.startsWith('shot-')) {
          // Calculate position based on row index
          // Header (48px) + Thead (32px) = 80px offset
          // Row height = 80px
          const index = parseInt(connection.fromPort.split('-')[1]);
          if (!isNaN(index)) {
              const rowHeight = 80;
              const headerOffset = 80;
              // Center of the row
              startY = fromNode.y + headerOffset + (index * rowHeight) + (rowHeight / 2);
          }
      }
  }

  // --- Calculate End Position (Target) ---
  // Default: Standard Inputs are usually in the Header on the left side
  let endX = toNode.x;
  let endY = toNode.y + 24; // Matches roughly the center of a standard 40px-50px header

  // Special Case: Image Node Control Input (Left side, vertically centered)
  if (toNode.type === 'image' && connection.toPort === 'control') {
      endY = toNode.y + (toNode.height / 2);
  }
  
  // Special Case: Text Control Input (Left side, top area but slightly lower)
  if (toNode.type === 'text-control' && connection.toPort === 'in') {
      endY = toNode.y + 24;
  }

  // Special Case: Video Node Specific Ports
  if (toNode.type === 'video') {
      // Ports spaced out: 35 (lens), 80, 160, 240 + 12px radius center
      if (connection.toPort === 'lens') endY = toNode.y + 35 + 12;
      else if (connection.toPort === 'scene') endY = toNode.y + 80 + 12; 
      else if (connection.toPort === 'main') endY = toNode.y + 160 + 12; 
      else if (connection.toPort === 'support') endY = toNode.y + 240 + 12;
      else endY = toNode.y + 24; // fallback
  }

  // Special Case: Director Node Input
  if (toNode.type === 'director') {
      if (connection.toPort === 'in') endY = toNode.y + 80 + 12; // Start Frame
      else if (connection.toPort === 'end') endY = toNode.y + 160 + 12; // End Frame
      else endY = toNode.y + 24; // fallback
  }

  // Special Case: Analysis Node Input (Center Left)
  if (toNode.type === 'analysis') {
      endY = toNode.y + (toNode.height / 2);
  }

  // Bezier Control Points Logic
  // We want the line to come out straight horizontally before curving
  const dist = Math.abs(endX - startX);
  // Increase curvature slightly for smoother lines into deep ports
  const controlPointOffset = Math.max(dist * 0.6, 60); 

  const cp1x = startX + controlPointOffset;
  const cp1y = startY;
  const cp2x = endX - controlPointOffset;
  const cp2y = endY;

  const pathData = `M ${startX} ${startY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${endX} ${endY}`;

  // Determine color based on port type
  let strokeColor = '#777';
  if (connection.fromPort === 'script') strokeColor = '#3b82f6';
  if (connection.fromPort === 'storyboard' || connection.fromPort === 'text' || connection.fromPort.startsWith('shot-')) strokeColor = '#22c55e';
  if (connection.fromPort === 'dialogue') strokeColor = '#a855f7';
  if (connection.fromPort === 'analysis') strokeColor = '#f97316'; // Orange
  if (connection.fromPort === 'image') strokeColor = '#06b6d4'; // Cyan
  if (connection.fromPort === 'ref') strokeColor = '#9ca3af'; // Gray for ref
  if (connection.fromPort === 'control') strokeColor = '#818cf8'; // Indigo for control
  if (connection.fromPort === 'lens') strokeColor = '#14b8a6'; // Teal for lens

  // Specific Video inputs coloring (when source is Image/Storyboard)
  if (connection.toPort === 'scene') strokeColor = '#ea580c'; // Orange
  if (connection.toPort === 'main') strokeColor = '#ec4899'; // Pink
  if (connection.toPort === 'support') strokeColor = '#a855f7'; // Purple
  if (connection.toPort === 'lens') strokeColor = '#14b8a6'; // Teal
  // text port logic removed

  // Selection Override
  if (connection.selected) {
    strokeColor = '#f7931e'; // Nuke Orange
  }

  return (
    <g 
      onClick={(e) => {
        e.stopPropagation();
        onSelect(connection.id, e.shiftKey);
      }}
      className="cursor-pointer group"
      style={{ pointerEvents: 'all' }}
    >
        {/* Invisible thick line for easier clicking */}
        <path
            d={pathData}
            stroke="transparent"
            strokeWidth="24" 
            fill="none"
        />
        {/* Outline for visibility against dark bg */}
        <path
            d={pathData}
            stroke={connection.selected ? "#f7931e" : "#000"}
            strokeWidth={connection.selected ? 8 : 6}
            fill="none"
            strokeOpacity={0.8}
        />
        {/* Main line */}
        <path
            d={pathData}
            stroke={strokeColor}
            strokeWidth={connection.selected ? 4 : 3} 
            fill="none"
            className="transition-colors duration-200"
        />
    </g>
  );
};

export default ConnectionLine;