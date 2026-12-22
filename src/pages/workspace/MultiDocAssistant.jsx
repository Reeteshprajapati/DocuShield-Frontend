import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Sparkles, Send, ArrowLeft, FileText } from 'lucide-react';
import { documentService } from '../../services';

export const MultiDocAssistant = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const docIds = (searchParams.get('docs') || '').split(',').map((s) => s.trim()).filter(Boolean);

  const [docs, setDocs] = useState([]);
  const [messages, setMessages] = useState([]);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!docIds.length) return;
    Promise.all(docIds.map((id) => documentService.getDocumentById(id).catch(() => null)))
      .then((resList) => {
        const loaded = resList.map((r) => r?.data?.document).filter(Boolean);
        setDocs(loaded);
      });
  }, [searchParams]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || loading || docIds.length === 0) return;
    const q = prompt.trim();
    setMessages((prev) => [...prev, { sender: 'user', text: q }]);
    setPrompt('');
    setLoading(true);
    try {
      const res = await documentService.askMultiDocAssistant(docIds, q);
      if (res.success && res.data) {
        setMessages((prev) => [
          ...prev,
          {
            sender: 'assistant',
            text: res.data.configured ? res.data.response : res.data.message,
            citations: res.data.citations || []
          }
        ]);
      }
    } catch (err) {
      setMessages((prev) => [...prev, { sender: 'assistant', text: 'Error querying Multi-Doc AI Assistant.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/workspace/repository')}
          className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Repository
        </button>
        <span className="text-xs font-mono font-bold text-orange-700 bg-orange-50 px-3 py-1 rounded-full border border-orange-200">
          Comparing {docs.length || docIds.length} Documents
        </span>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <Sparkles className="w-5 h-5 text-orange-600" />
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-white">Multi-Document AI Comparison Assistant</h1>
            <p className="text-xs text-slate-500">Ask cross-document compliance, yield, procedure, or discrepancy questions.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {docs.map((d) => (
            <span
              key={d._id}
              onClick={() => navigate(`/documents/${d._id}`)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 cursor-pointer hover:border-orange-400 border border-transparent"
            >
              <FileText className="w-3 h-3 text-orange-600" />
              {d.documentNumber} ({d.title.slice(0, 28)})
            </span>
          ))}
        </div>

        <div className="h-80 overflow-y-auto space-y-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          {messages.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-16">
              Try asking: "Compare critical parameters across these documents" or "List batch deviations across all selected records".
            </p>
          ) : (
            messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] px-3.5 py-2.5 rounded-xl text-xs whitespace-pre-wrap ${
                  m.sender === 'user'
                    ? 'bg-orange-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                }`}>
                  {m.text}
                </div>
              </div>
            ))
          )}
          {loading && <div className="text-xs italic text-orange-600">Analyzing selected documents...</div>}
        </div>

        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Compare procedures, deviations, parameters, or dates across selected records..."
            className="flex-1 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800"
          />
          <button
            type="submit"
            disabled={loading || !prompt.trim() || docIds.length === 0}
            className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> Ask AI
          </button>
        </form>
      </div>
    </div>
  );
};
