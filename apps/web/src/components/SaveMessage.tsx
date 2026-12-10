import { useEffect, useRef } from 'react';

/** Result of a save action, shown to the user. */
export interface SaveResult {
  text: string;
  error: boolean;
}

/** Shows the result of a save right where the user clicked and scrolls it into view. */
export function SaveMessage({ result }: { result: SaveResult | null }) {
  const messageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messageRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [result]);

  if (result === null) {
    return null;
  }
  return (
    <div
      ref={messageRef}
      role={result.error ? 'alert' : 'status'}
      className={`message ${result.error ? 'message-error' : 'message-success'}`}
      style={{ marginTop: '0.75rem', marginBottom: 0 }}
    >
      {result.text}
    </div>
  );
}
