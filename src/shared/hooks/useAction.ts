import { useRef, useState } from 'react';
import { userMessage } from '@/core/errors';

export function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  async function run<T>(
    action: () => Promise<T>,
    success = 'Alteração salva.',
  ): Promise<T | undefined> {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    setFailed(false);
    try {
      const result = await action();
      setMessage(success);
      return result;
    } catch (error) {
      setFailed(true);
      setMessage(userMessage(error));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, message, failed, run, clear: () => setMessage('') };
}
