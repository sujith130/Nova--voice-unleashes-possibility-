import { ChatRole } from '../types';

interface ChatBubbleProps {
  role: ChatRole;
  content: string;
}

export default function ChatBubble({ role, content }: ChatBubbleProps) {
  const roleLabel = role === 'assistant' ? 'Nova' : role === 'user' ? 'You' : 'System';
  return (
    <div className={`chat-bubble ${role}`}>
      <div className="bubble-meta">{roleLabel}</div>
      <div className="bubble-content">{content}</div>
    </div>
  );
}
