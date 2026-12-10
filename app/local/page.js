'use client';

import { useEffect, useState } from 'react';

const field = 'w-full rounded-lg bg-white/5 border border-white/15 px-3 py-2 text-white';

export default function LocalStudio() {
  const [models, setModels] = useState([]);
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [modelId, setModelId] = useState('wan2gp:wan21-t2v-1.3b');
  const [prompt, setPrompt] = useState('');
  const [negative, setNegative] = useState('');
  const [aspect, setAspect] = useState('16:9');
  const [image, setImage] = useState(null);
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const model = models.find(m => m.id === modelId);

  async function check() {
    try {
      const data = await (await fetch('/api/local', { cache: 'no-store' })).json();
      setModels(data.models || []); setConnected(data.connected); setConnectionError(data.error || '');
    } catch (e) { setConnected(false); setConnectionError(e.message); }
  }
  useEffect(() => {
    check();
    try { setHistory(JSON.parse(localStorage.getItem('wan2gp_history') || '[]')); } catch { /* ignore invalid history */ }
  }, []);
  useEffect(() => {
    if (!job || ['done', 'error', 'cancelled'].includes(job.status)) return;
    const timer = setInterval(async () => {
      try {
        const response = await fetch(`/api/local/jobs/${job.id}`, { cache: 'no-store' });
        const current = await response.json();
        if (!response.ok) throw new Error(current.error);
        setJob(current);
        if (current.status === 'done') {
          setHistory(previous => {
            const next = [current, ...previous.filter(item => item.id !== current.id)].slice(0, 50);
            localStorage.setItem('wan2gp_history', JSON.stringify(next));
            return next;
          });
        }
      } catch (e) { setError(e.message); setJob(current => ({ ...current, status: 'error', error: e.message })); clearInterval(timer); }
    }, 2000);
    return () => clearInterval(timer);
  }, [job?.id, job?.status]);

  async function generate(event) {
    event.preventDefault(); setError('');
    const form = new FormData();
    form.set('model', modelId); form.set('prompt', prompt); form.set('negative_prompt', negative); form.set('aspect_ratio', aspect);
    if (image) form.set('image', image);
    try {
      const response = await fetch('/api/local', { method: 'POST', body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setJob(result);
    } catch (e) { setError(e.message); }
  }
  const busy = job && !['done', 'error', 'cancelled'].includes(job.status);
  const result = job?.status === 'done' ? job : history[0];
  return <main className="min-h-screen bg-[#080b10] text-white p-5 md:p-10">
    <div className="max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-2xl font-bold">Wan2GP · IA local</h1><p className="text-white/60">Imagens e vídeos processados pela sua GPU.</p></div>
        <a href="/studio" className="text-cyan-300 hover:underline">Abrir estúdio na nuvem →</a>
      </header>
      <div className="text-sm text-white/70">{connected ? '● Servidor Wan2GP conectado' : `● Servidor indisponível: ${connectionError}`} <button onClick={check} className="text-cyan-300 ml-3">Verificar novamente</button></div>
      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={generate} className="space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <label className="block space-y-1"><span>Modelo</span><select className={field} value={modelId} onChange={e => { const next = models.find(item => item.id === e.target.value); setModelId(e.target.value); if (next && !next.aspectRatios.includes(aspect)) setAspect(next.aspectRatios[0]); setImage(null); }}>
            {models.map(m => <option className="bg-gray-900" key={m.id} value={m.id}>{m.name}</option>)}
          </select></label>
          <p className="text-sm text-white/60">{model?.description}</p>
          <label className="block space-y-1"><span>Prompt</span><textarea className={field} rows={5} value={prompt} onChange={e => setPrompt(e.target.value)} required maxLength={4000} /></label>
          <label className="block space-y-1"><span>Prompt negativo (opcional)</span><input className={field} value={negative} onChange={e => setNegative(e.target.value)} /></label>
          <label className="block space-y-1"><span>Proporção</span><select className={field} value={aspect} onChange={e => setAspect(e.target.value)}>{(model?.aspectRatios || ['16:9']).map(value => <option className="bg-gray-900" key={value}>{value}</option>)}</select></label>
          {model?.needsImage && <label className="block space-y-1"><span>Imagem inicial</span><input className={field} type="file" accept="image/png,image/jpeg,image/webp" required onChange={e => setImage(e.target.files?.[0] || null)} /></label>}
          <div className="flex gap-3"><button disabled={busy || !connected} className="rounded-lg bg-cyan-400 text-black font-bold px-5 py-2 disabled:opacity-40">Gerar localmente</button>
            {busy && <button type="button" className="rounded-lg border border-white/25 px-5 py-2" onClick={() => fetch(`/api/local/jobs/${job.id}`, { method: 'DELETE' })}>Cancelar</button>}</div>
          {job && <p className="text-sm text-white/70">{job.status} {job.progress ? `${Math.round(job.progress * 100)}%` : ''} {job.message || ''}</p>}
          {(error || job?.error) && <p role="alert" className="text-red-300">{error || job.error}</p>}
          <p className="text-xs text-white/50">Na primeira execução o Wan2GP pode baixar vários gigabytes de modelos.</p>
        </form>
        <section className="space-y-3"><h2 className="font-bold">Resultado</h2>{result ? result.mediaType === 'video' ? <video src={result.url} controls className="w-full rounded-xl" /> : <img src={result.url} alt="Resultado gerado" className="w-full rounded-xl" /> : <p className="text-white/50">Seu resultado aparecerá aqui.</p>}
          {result && <a href={result.url} download className="text-cyan-300">Baixar resultado</a>}
          {history.length > 1 && <div className="flex flex-wrap gap-2"><span>Histórico:</span>{history.map((item, i) => <button key={item.id} className="text-cyan-300 underline" onClick={() => setJob(item)}>{i + 1}</button>)}</div>}
        </section>
      </div>
    </div>
  </main>;
}
