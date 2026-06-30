'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface MessageInputProps {
  bookingId: string;
  onSend: (body: string) => Promise<void>;
  disabled?: boolean;
}

export function MessageInput({ bookingId, disabled, onSend }: MessageInputProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setText('');
    await onSend(body);
    setSending(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex items-end gap-2 border-t border-slate-200 bg-white p-4">
      <Textarea
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Type a message..."
        disabled={disabled || sending}
        className="resize-none min-h-[44px] max-h-32"
      />
      <Button
        size="sm"
        onClick={handleSend}
        disabled={!text.trim() || sending}
        className="shrink-0 bg-brand-500 hover:bg-brand-600 h-11 w-11 p-0"
      >
        <Send size={16} />
      </Button>
    </div>
  );
}