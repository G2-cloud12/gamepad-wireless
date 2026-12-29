import React, { useRef } from 'react';
import type { ElementOffset } from '../types/controller';

interface DraggableWrapperProps {
  id: string;
  offset: ElementOffset;
  editMode: boolean;
  onOffsetChange: (id: string, offset: ElementOffset) => void;
  children: React.ReactNode;
  className?: string;
}

export const DraggableWrapper: React.FC<DraggableWrapperProps> = ({
  id,
  offset,
  editMode,
  onOffsetChange,
  children,
  className = '',
}) => {
  const dragStart = useRef<{ pointerId: number; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editMode) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editMode || !dragStart.current || dragStart.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragStart.current.startX;
    const dy = e.clientY - dragStart.current.startY;
    onOffsetChange(id, {
      x: Math.round(Math.max(-80, Math.min(80, dragStart.current.origX + dx))),
      y: Math.round(Math.max(-60, Math.min(60, dragStart.current.origY + dy))),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStart.current?.pointerId === e.pointerId) {
      dragStart.current = null;
    }
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        transform: `translate(${offset.x}px, ${offset.y}px)`,
      }}
      className={`relative transition-shadow ${
        editMode
          ? 'ring-2 ring-dashed ring-emerald-400/80 rounded-3xl p-1 bg-emerald-500/10 cursor-move z-30'
          : ''
      } ${className}`}
    >
      {editMode && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-emerald-500 text-black rounded">
          Drag
        </span>
      )}
      {children}
    </div>
  );
};
