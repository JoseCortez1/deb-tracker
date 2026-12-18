import { useEffect, useRef } from 'react';
import { Picker } from 'emoji-mart';
import data from '@emoji-mart/data';
import es from '@emoji-mart/data/i18n/es.json';

/**
 * Envoltura mínima del Picker de Emoji Mart (web component).
 * Se carga bajo demanda desde EmojiField para no inflar el bundle inicial.
 */
export default function EmojiMartPicker({ onSelect, autoFocus = false }) {
  const hostRef = useRef(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const picker = new Picker({
      data,
      i18n: es,
      theme: 'dark',
      set: 'native',
      autoFocus,
      previewPosition: 'none',
      skinTonePosition: 'search',
      navPosition: 'top',
      perLine: 8,
      emojiSize: 22,
      emojiButtonSize: 36,
      maxFrequentRows: 2,
      onEmojiSelect: (emoji) => onSelectRef.current?.(emoji.native),
    });
    hostRef.current?.appendChild(picker);
    return () => picker.remove();
  }, [autoFocus]);

  return <div ref={hostRef} className="emoji-mart-host" />;
}
