import { sendMessage } from '@/shared/messages';
import type { Settings } from '@/shared/types';
import { createMeaningPopup } from './meaningPopup';
import type { ReplacementRecord } from './wordRenderer';
import { setWordState } from './wordRenderer';

export function startWordClickHandling(
  records: ReplacementRecord[],
  settingsRef: { current: Settings },
) {
  const popup = createMeaningPopup();
  const bySpan = new WeakMap<HTMLElement, ReplacementRecord>();

  function indexRecords() {
    for (const record of records) {
      bySpan.set(record.span, record);
    }
  }
  indexRecords();

  const onClick = (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (!target) return;
    const span = target.closest?.('.vm-word') as HTMLElement | null;
    if (!span) return;

    // Refresh map in case new records were appended
    indexRecords();
    const record = records.find((r) => r.span === span);
    if (!record) return;

    // Ignore modifier clicks except Alt (used inside links)
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (event.detail > 1) return;

    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && selection.toString().length > 0) return;

    const inInteractive = !!span.closest('a, button, [role="button"], summary');
    if (inInteractive && !event.altKey) return;
    if (inInteractive && event.altKey) {
      event.preventDefault();
      event.stopPropagation();
    } else {
      event.preventDefault();
      event.stopPropagation();
    }

    advanceClickState(record, settingsRef.current, records, popup);
  };

  document.addEventListener('click', onClick, true);

  return {
    popup,
    refreshIndex: indexRecords,
    stop: () => document.removeEventListener('click', onClick, true),
  };
}

function advanceClickState(
  record: ReplacementRecord,
  settings: Settings,
  allRecords: ReplacementRecord[],
  popup: ReturnType<typeof createMeaningPopup>,
) {
  if (record.state === 'japanese') {
    setWordState(record, 'english');
    void sendMessage({ type: 'INCREMENT_STATS', field: 'revealed' });
    return;
  }

  if (record.state === 'english') {
    setWordState(record, 'popup');
    popup.open(record, settings, allRecords);
    return;
  }

  // popup → japanese
  popup.close();
  setWordState(record, 'japanese');
}
