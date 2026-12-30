import { useState } from 'react';
import { api } from '../../../services/api.js';
import { Card } from './ui.jsx';

export default function AiAdvice() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function ask() {
    setBusy(true);
    try { setText((await api.post('/admin/analytics/ai-advice')).text); }
    catch (e) { setText(e.message); }
    setBusy(false);
  }

  return (
    <Card title="AI advice">
      <button disabled={busy} onClick={ask}>{busy ? 'Thinking…' : 'Get advice'}</button>
      <p style={{ whiteSpace: 'pre-wrap' }}>{text}</p>
    </Card>
  );
}