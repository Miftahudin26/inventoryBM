"use client";

import React, { useEffect } from "react";

interface BottomSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export default function BottomSheetModal({
  isOpen,
  onClose,
  title,
  children,
}: BottomSheetModalProps) {
  // Prevent page scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-4 animate-fade-in">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-ink-industrial/60 backdrop-blur-xs"
        onClick={onClose}
      ></div>

      {/* Container: Bottom Sheet on Mobile, Centered Modal on Desktop */}
      <div
        className="relative z-10 w-full mt-auto md:mt-0 md:max-w-lg bg-white border border-[#E2E0D9] shadow-2xl flex flex-col max-h-[90vh] md:max-h-[85vh] animate-drawer-up md:animate-none rounded-t-2xl md:rounded-lg overflow-hidden"
      >
        {/* Mobile Drag/Handle indicator */}
        <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto my-3 md:hidden shrink-0"></div>

        {/* Modal Header */}
        <div className="px-5 pb-4 md:py-4 border-b border-[#E2E0D9] flex items-center justify-between shrink-0">
          <h3 className="font-display font-black text-sm uppercase tracking-wider text-ink-industrial">
            {title}
          </h3>
          <button
            onClick={onClose}
            className="p-1 border border-[#E2E0D9] hover:bg-slate-100 font-mono text-xs font-bold leading-none cursor-pointer flex items-center justify-center"
            style={{ width: "32px", height: "32px" }}
          >
            ✕
          </button>
        </div>

        {/* Modal Body Content */}
        <div className="flex-1 p-5 overflow-y-auto no-scrollbar">
          {children}
        </div>
      </div>
    </div>
  );
}
