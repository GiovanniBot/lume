import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';

interface DetailSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Details of one thing (a concept), over the screen. Close by dragging down, tapping outside, Escape or the X. */
export function DetailSheet({ open, title, onClose, children }: DetailSheetProps) {
  return (
    <Drawer open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon-sm" className="-mt-1.5 -mr-2.5 rounded-full text-muted-foreground hover:not-disabled:bg-card hover:text-foreground" aria-label="Fechar">
              <X size={20} />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <DrawerDescription className="sr-only">Detalhes de {title}</DrawerDescription>
        <div className="flex flex-col gap-4 overflow-y-auto overscroll-contain">{children}</div>
      </DrawerContent>
    </Drawer>
  );
}
