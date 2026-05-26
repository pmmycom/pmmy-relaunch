'use client';

import { useEffect } from 'react';

export function VisitTracker({ page }: { page: string }) {
  useEffect(() => {
    // Assign a per-session ID so multiple tabs count separately but refreshes don't double-count
    let sid = sessionStorage.getItem('pmmy_sid');
    if (!sid) {
      sid = crypto.randomUUID();
      sessionStorage.setItem('pmmy_sid', sid);
    }
    fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page, session_id: sid }),
    }).catch(() => {});
  }, [page]);

  return null;
}
