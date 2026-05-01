import React from 'react';

export default function ChatBubble({ role, content }) {
  const getRoleLabel = () => {
    switch (role) {
      case 'user': return 'You';
      case 'assistant': return 'Gemini';
      case 'system': return 'System';
      default: return role;
    }
  };

  return (
    <div className={`chat-bubble ${role}`}>
      <div className="bubble-meta">{getRoleLabel()}</div>
      <div className="bubble-content">{content}</div>
    </div>
  );
}
