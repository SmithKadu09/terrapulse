'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/services/api';

const EXAMPLES = [
  'Why was the flood risk high in Dibrugarh in July 2020?',
  'Was 2021 a drought year in Assam?',
  'How accurate is the flood model?',
  'Which districts were driest in July 2021?',
  'What does a negative SPI mean?',
];

export default function AssistantPage() {
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const [facts, setFacts] = useState(null);
  const [answer, setAnswer] = useState(null);
  const [phase, setPhase] = useState('idle'); // idle | facts | writing | done
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const timer = useRef(null);
  const runId = useRef(0);

  useEffect(
    () => () => {
      clearInterval(timer.current);
      runId.current += 1;
    },
    []
  );

  async function submit(q) {
    const text = (q ?? question).trim();
    if (text.length < 3) return;
    clearInterval(timer.current);
    const id = ++runId.current;
    setQuestion(text);
    setAsked(text);
    setFacts(null);
    setAnswer(null);
    setError('');
    setElapsed(0);
    setPhase('facts');

    try {
      const f = await api.assistantFacts(text);
      if (id !== runId.current) return;
      setFacts(f);
      setPhase('writing');

      const { jobId } = await api.assistantAsk(text);
      if (id !== runId.current) return;

      timer.current = setInterval(async () => {
        try {
          const j = await api.assistantJob(jobId);
          if (id !== runId.current) return clearInterval(timer.current);
          setElapsed(j.elapsedSeconds);
          if (j.status === 'done') {
            clearInterval(timer.current);
            setAnswer(j.result);
            setPhase('done');
          } else if (j.status === 'failed') {
            clearInterval(timer.current);
            setError(j.error || 'The explanation could not be written.');
            setPhase('done');
          }
        } catch (e) {
          clearInterval(timer.current);
          setError(e.message);
          setPhase('done');
        }
      }, 2000);
    } catch (e) {
      if (id === runId.current) {
        setError(e.message);
        setPhase('done');
      }
    }
  }

  const busy = phase === 'facts' || phase === 'writing';
  const dataFacts = facts?.sources.filter((s) => s.label.startsWith('F')) ?? [];
  const docs = facts?.sources.filter((s) => s.label.startsWith('K')) ?? [];
  const caveats = answer?.caveats?.length ? answer.caveats : facts?.caveats ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold">Analyst</h1>
      <p className="mb-4 text-sm text-slate-500">
        Ask about flood and drought conditions in Assam. Facts come straight from the data. A local AI model then
        writes an explanation, which takes about 30 to 50 seconds on a laptop.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="rounded-xl bg-white p-4 shadow"
      >
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          rows={2}
          maxLength={500}
          placeholder="For example: Why was the flood risk high in Dibrugarh in July 2020?"
          className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-emerald-600 focus:outline-none"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                disabled={busy}
                onClick={() => submit(ex)}
                className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                {ex}
              </button>
            ))}
          </div>
          <button
            disabled={busy || question.trim().length < 3}
            className="rounded-md bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {busy ? 'Working...' : 'Ask'}
          </button>
        </div>
      </form>

      {phase !== 'idle' && (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-slate-500">Question: {asked}</p>

          <section className="rounded-xl bg-white p-5 shadow">
            <h2 className="mb-2 font-semibold">What the data says</h2>
            {phase === 'facts' && <p className="text-sm text-slate-500">Looking up the data...</p>}
            {facts && dataFacts.length === 0 && (
              <p className="text-sm text-slate-600">
                No specific district or period was recognised in your question. Try naming a district, month and
                year, for example Dibrugarh, July 2020.
              </p>
            )}
            <ul className="space-y-2 text-sm">
              {dataFacts.map((s) => (
                <li key={s.label}>
                  <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{s.label}</span>
                  {s.text}
                </li>
              ))}
            </ul>
          </section>

          {facts && (
            <section className="rounded-xl bg-white p-5 shadow">
              <h2 className="font-semibold">AI-written explanation</h2>
              <p className="mb-3 text-xs text-slate-500">
                Written by a small local model ({facts.model}) from the facts and notes on this page. It can make
                mistakes, so rely on the facts above.
              </p>
              {phase === 'writing' && (
                <p className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  Writing... {elapsed}s. A local model takes about 30 to 50 seconds.
                </p>
              )}
              {answer && <p className="whitespace-pre-line text-sm leading-relaxed">{answer.answer}</p>}
              {answer?.unsupportedNumbers?.length > 0 && (
                <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  This explanation uses numbers that were not found in the sources:{' '}
                  {answer.unsupportedNumbers.join(', ')}. Check them against the facts above.
                </p>
              )}
              {answer?.stats && (
                <p className="mt-2 text-xs text-slate-400">
                  {answer.seconds}s total, {answer.stats.answer_tokens} words-pieces written
                </p>
              )}
            </section>
          )}

          {error && <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

          {caveats.length > 0 && (
            <section className="rounded-xl bg-sky-50 p-4">
              <h2 className="mb-1 text-sm font-semibold text-sky-900">Keep in mind</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm text-sky-900">
                {caveats.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </section>
          )}

          {docs.length > 0 && (
            <details className="rounded-xl bg-white p-4 shadow">
              <summary className="cursor-pointer text-sm font-medium">Notes the analyst used ({docs.length})</summary>
              <div className="mt-3 space-y-3">
                {docs.map((s) => (
                  <div key={s.label} className="text-sm">
                    <p className="font-medium">
                      <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{s.label}</span>
                      {s.title}
                    </p>
                    <p className="mt-1 text-slate-600">{s.text}</p>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}