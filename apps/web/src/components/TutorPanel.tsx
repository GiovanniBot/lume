import type { ReactNode } from 'react';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';

/**
 * The tutor over a screen (the review, a base): a panel on the right on wide screens, a tall bottom sheet on phones.
 * Escape, the X, a tap outside or dragging the sheet down closes it; the conversation stays (it lives in the screen).
 * `description` names what the conversation is about, for screen readers.
 */
export function TutorPanel({
  open,
  onClose,
  desktop,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  desktop: boolean;
  description: string;
  children: ReactNode;
}) {
  const onOpenChange = (next: boolean) => !next && onClose();
  if (desktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="max-w-[460px] gap-0 p-0">
          <SheetTitle className="sr-only">Tutor</SheetTitle>
          <SheetDescription className="sr-only">{description}</SheetDescription>
          {children}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-[85dvh] px-0 pb-[env(safe-area-inset-bottom)]">
        <DrawerTitle className="sr-only">Tutor</DrawerTitle>
        <DrawerDescription className="sr-only">{description}</DrawerDescription>
        {children}
      </DrawerContent>
    </Drawer>
  );
}
