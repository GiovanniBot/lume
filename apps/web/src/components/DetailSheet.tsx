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
}

const CLOSE = '-mt-1.5 -mr-2.5 rounded-full text-muted-foreground hover:not-disabled:bg-card hover:text-foreground';

/**
 * Details of one thing (a concept) over the screen. Phones and tablets: a bottom sheet (drag down, tap
 * outside, Escape or the X). Wide screens: a panel on the right.
 */
export function DetailSheet({ open, title, onClose, children }: DetailSheetProps) {
  const desktop = useIsDesktop();
  const onOpenChange = (next: boolean) => !next && onClose();
  const body = <div className="flex flex-col gap-4 overflow-y-auto overscroll-contain">{children}</div>;
  const closeButton = (
    <Button variant="ghost" size="icon-sm" className={CLOSE} aria-label="Fechar">
      <X size={20} />
    </Button>
  );

  if (desktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right">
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
      <DrawerContent>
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
