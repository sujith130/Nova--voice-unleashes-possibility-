import React, { useState } from 'react';

export default function ToolLoader({ onAdd }) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const handleAdd = () => {
    if (!name) return;
    onAdd && onAdd({ name, description: desc });
    setName(''); setDesc('');
  };
  return (
    <div style={{ padding: 8 }}>
      <input placeholder="tool name" value={name} onChange={e => setName(e.target.value)} />
      <input placeholder="description" value={desc} onChange={e => setDesc(e.target.value)} />
      <button onClick={handleAdd}>Add Tool (UI only)</button>
    </div>
  );
}
