import { useCallback, useLayoutEffect, useState } from 'react';

export type NavTab = 'training' | 'chat' | 'architecture' | 'dataset' | 'playground' | 'repository';
declare global {
  interface Window { foldBack?: () => boolean }
}

export function useStudioNavigation(online: boolean, returnToLocal: () => void) {
  const [stack, setStack] = useState<NavTab[]>(['chat']);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const activeTab = stack[stack.length - 1];
  const navigate = useCallback((next:NavTab) => {
    setMobileNavOpen(false);
    setStack(path => {
      const found = path.indexOf(next);
      return found < 0 ? [...path, next] : path.slice(0, found + 1);
    });
  }, []);

  const back = useCallback(() => {
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (dialog) {
      if (dialog.dispatchEvent(new Event("cancel", {cancelable:true}))) dialog.close();
      return true;
    }
    if (mobileNavOpen) { setMobileNavOpen(false); return true; }
    if (stack.length > 1) { setStack(stack.slice(0, -1)); return true; }
    if (online) { returnToLocal(); return true; }
    return false;
  }, [stack, mobileNavOpen, online, returnToLocal]);

  useLayoutEffect(() => {
    window.foldBack = back;
    const escape = (e:KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && back()) e.preventDefault();
    };
    window.addEventListener('keydown', escape);
    return () => {
      delete window.foldBack;
      window.removeEventListener('keydown', escape);
    };
  }, [back]);

  return {activeTab, navigate, back, mobileNavOpen, setMobileNavOpen};
}
