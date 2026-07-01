"use client";

import React from 'react';
import * as Icons from 'lucide-react';

interface LucideIconProps {
  name: string;
  className?: string;
  size?: number;
}

export default function LucideIcon({ name, className, size = 18 }: LucideIconProps) {
  // Get icon component dynamically from Lucide exports
  const IconComponent = (Icons as any)[name];

  if (!IconComponent) {
    // Fallback if the icon name is not found or is invalid
    return <Icons.HelpCircle className={className} size={size} />;
  }

  return <IconComponent className={className} size={size} />;
}
