'use client';

import React from 'react';
import type { BoardTemplate } from '@/lib/templates';
import TemplateLibrary from '@/components/TemplateLibrary';
import { ScreenShell } from '@/components/screens/techUi';

interface TemplatesScreenProps {
  onUseTemplate: (template: BoardTemplate) => void;
  isDarkMode: boolean;
}

/** The Templates Library as a screen: using a template creates a new board from it. */
export default function TemplatesScreen({ onUseTemplate, isDarkMode }: TemplatesScreenProps) {
  return (
    <ScreenShell isDarkMode={isDarkMode}>
      <TemplateLibrary isDarkMode={isDarkMode} onUse={onUseTemplate} variant="page" />
    </ScreenShell>
  );
}
