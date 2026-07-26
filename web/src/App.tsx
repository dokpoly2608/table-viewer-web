import { useEffect, useState } from 'react';

export default function App() {
  const [status, setStatus] = useState<string>('checking...');

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setStatus(JSON.stringify(d)))
      .catch((e) => setStatus('error: ' + e.message));
  }, []);

  return (
    <div style={{ padding: 24 }}>
      <h1>Markdown 表格查看器</h1>
      <p>后端连通: {status}</p>
    </div>
  );
}
