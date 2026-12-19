// LeanCallEntry — Call-First Static Entry Shell for GitHub Pages
// Loads D4N1A immediately as a lightweight chunk; lazy-loads the full multi-mode
// Virginia Sylva / Paper Sky / Pascal3D workspace only when the user requests it.

import React, { Suspense, lazy, useState } from 'react';
import { D4n1aEditionStudio } from './D4n1aEditionStudio';

const LazyFullWorkspace = lazy(() => import('../App'));

const GARAMOND_STYLE = { fontFamily: '"EB Garamond", Georgia, serif' };

function shouldStartInWorkspace(): boolean {
  if (typeof window === 'undefined') return false;
  const raw = (window.location.hash || '').slice(1).toLowerCase();
  return raw === 'workspace' || raw.startsWith('workspace~');
}

export const LeanCallEntry: React.FC = () => {
  const [showWorkspace, setShowWorkspace] = useState<boolean>(shouldStartInWorkspace);

  if (!showWorkspace) {
    return (
      <D4n1aEditionStudio
        open={true}
        onClose={() => setShowWorkspace(true)}
        exitLabel="Full Workspace"
      />
    );
  }

  return (
    <Suspense
      fallback={
        <div
          className="fixed inset-0 flex items-center justify-center bg-[#FAF9F5] text-[#183A8A]"
          style={GARAMOND_STYLE}
        >
          <div className="border border-[#183A8A]/22 bg-[#FFFFFF] px-6 py-4 flex flex-col gap-1.5 max-w-sm w-full">
            <div className="text-[20px] font-medium tracking-[0.04em]">Loading Full Workspace</div>
            <p className="text-[14.5px] text-[#4A63A3]">
              Mounting Virginia Sylva, Paper Sky, and Pascal3D studio chunks on demand…
            </p>
          </div>
        </div>
      }
    >
      <LazyFullWorkspace />
    </Suspense>
  );
};
