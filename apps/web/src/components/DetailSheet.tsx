import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useIsDesktop } from '../lib/useMediaQuery';

interface DetailSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** `false` when closing moves the reader elsewhere (e.g. to a chapter), so focus is not sent back to the trigger. */
  restoreFocus?: boolean;
}

const CLOSE = '-mt-2 -mr-3 size-11 rounded-full text-muted-foreground hover:not-disabled:bg-card hover:text-foreground';

/**
 * Details of one thing (a concept) over the screen. Phones and tablets: a bottom sheet (drag down, tap
 * outside, Escape or the X). Wide screens: a panel on the right.
 */
export function DetailSheet({ open, title, onClose, children, restoreFocus = true }: DetailSheetProps) {
  const desktop = useIsDesktop();
  const onOpenChange = (next: boolean) => !next && onClose();
  const onCloseAutoFocus = restoreFocus ? undefined : (event: Event) => event.preventDefault();
  const body = <div className="flex flex-col gap-4 overflow-y-auto overscroll-contain">{children}</div>;
  const closeButton = (
    <Button variant="ghost" size="icon-sm" className={CLOSE} aria-label="Fechar">
      <X size={20} />
    </Button>
  );

  if (desktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" onCloseAutoFocus={onCloseAutoFocus}>
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            <SheetClose asChild>{closeButton}</SheetClose>
          </SheetHeader>
          <SheetDescription className="sr-only">Detalhes de {title}</SheetDescription>
          {body}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent onCloseAutoFocus={onCloseAutoFocus}>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerClose asChild>{closeButton}</DrawerClose>
        </DrawerHeader>
        <DrawerDescription className="sr-only">Detalhes de {title}</DrawerDescription>
        {body}
      </DrawerContent>
    </Drawer>
  );
}
