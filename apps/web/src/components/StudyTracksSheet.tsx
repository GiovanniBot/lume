import type { Profile, Track } from '@lume/core';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useStore } from '../data/storeContext';
import { useSubmit } from '../lib/useSubmit';
import { DetailSheet } from './DetailSheet';
import { Notice } from './Status';
import { TrackPicker } from './TrackPicker';
import { TrackPresets } from './TrackPresets';

interface StudyTracksSheetProps {
  open: boolean;
  /** The learner's current choice (`null` = never asked). */
  initial: readonly Track[] | null;
  onClose: () => void;
  /** Called with the saved profile; the sheet closes itself only through `onClose`. */
  onSaved: (profile: Profile) => void;
}

/** "O que estudar": change the chosen tracks from Perfil or the Mapa. */
export function StudyTracksSheet({ open, initial, onClose, onSaved }: StudyTracksSheetProps) {
  const store = useStore();
  const { busy, error, run } = useSubmit();
  const [value, setValue] = useState<Track[]>([...(initial ?? [])]);

  // Start from the current choice every time the sheet opens (React's "derive state from props" pattern).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setValue([...(initial ?? [])]);
  }

  function save() {
    void run(async () => {
      const profile = await store.updateProfile({ studyTracks: value });
      onSaved(profile);
      onClose();
    });
  }

  return (
    <DetailSheet open={open} title="O que estudar" onClose={onClose}>
      <p className="text-muted-foreground">Essas trilhas aparecem primeiro no mapa e guiam o seu agente.</p>
      <TrackPresets value={value} onChange={setValue} layout="list" heading="h3" />
      <TrackPicker value={value} onChange={setValue} layout="list" />
      {error && <Notice tone="error">{error}</Notice>}
      {/* Stays in reach while the list scrolls; the fade keeps the card under it from being cut by a hard line. */}
      <div className="sticky bottom-0 flex flex-col gap-2 bg-linear-to-t from-raised from-70% to-transparent pt-4">
        <Button className="w-full" loading={busy} onClick={save}>
          Salvar
        </Button>
        <Button variant="ghost" className="w-full" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </DetailSheet>
  );
}
