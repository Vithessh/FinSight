import { useRef, useState } from 'react';

/** Prevent duplicate submissions, separate committed writes from subsequent refresh failures. */
export function useManagementMutation(refresh) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  async function mutate(write, onSuccess, description) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      await write();
      onSuccess?.();
      try {
        await refresh();
        setMessage({ text: description, error: false });
      } catch {
        setMessage({ text: 'Saved, but the screen could not refresh. Reload before making further changes.', error: true });
      }
    } catch (error) {
      setMessage({ text: error?.message || 'The change could not be saved.', error: true });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, message, setMessage, mutate };
}
