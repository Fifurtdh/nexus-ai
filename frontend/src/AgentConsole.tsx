import { FormEvent, useEffect, useRef, useState } from 'react';

type AgentEvent = {
  event: string;
  task_id: string;
  step: number;
  description: string;
  status: string;
  evidence?: Record<string, unknown> | null;
  receivedAt: string;
};

type TaskInfo = {
  task_id: string;
  status: string;
  summary: TaskSummaryData | null;
  error: string | null;
};

type TaskSummaryData = {
  task_id: string;
  status: string;
  instruction: string;
  steps: Array<{
    step: number;
    action: { tool: string; target?: { name?: string | null; text?: string | null } | null; value?: string | null };
    result: { success: boolean; message: string; error?: string | null };
  }>;
  final_message: string;
  total_actions: number;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: SpeechErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechResultEventLike = {
  results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>;
};

type SpeechErrorEventLike = { error: string };

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const API_BASE = (import.meta.env.VITE_AGENT_API || 'http://localhost:8000').replace(/\/$/, '');
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const terminalStatuses = new Set(['completed', 'failed', 'stopped']);

function TaskReport({ summary, events }: { summary: TaskSummaryData; events: AgentEvent[] }) {
  const approvalEvents = events.filter((event) => event.event === 'awaiting_approval');
  const approvals = approvalEvents.map((approval) => {
    const outcome = events.find((event) => event.step === approval.step &&
      (event.event === 'action_completed' || event.event === 'action_failed'));
    const decision = outcome?.status === 'rejected' ? 'Declined' : outcome ? 'Approved' : 'Pending';
    return { ...approval, decision };
  });
  const recoveries = events.filter((event) => event.event === 'recovery_started');

  return (
    <div className="readable-report">
      <div className="report-status-row"><span>Status</span><b className={`status-pill status-${summary.status}`}>{summary.status.replaceAll('_', ' ')}</b></div>
      <section className="report-answer"><div className="report-answer-heading"><h3>Final answer</h3><ReadResultButton text={summary.final_message || 'The task ended without a final message.'} /></div><p>{summary.final_message || 'The task ended without a final message.'}</p></section>
      <section className="report-section"><h3>Steps <span>{summary.total_actions}</span></h3>
        {summary.steps.length ? <ol className="report-steps">{summary.steps.map((step) => {
          const label = step.action.target?.name || step.action.target?.text || step.action.value;
          return <li className="report-step" key={step.step}><span className={`report-step-icon ${step.result.success ? 'step-success' : 'step-failure'}`} aria-label={step.result.success ? 'Succeeded' : 'Failed'}>{step.result.success ? '✓' : '×'}</span><div><div className="report-step-title"><b>Step {step.step}</b><span>{step.result.success ? 'Succeeded' : 'Failed'}</span></div><p><strong>{step.action.tool.replaceAll('_', ' ')}</strong>{label ? ` · ${label}` : ''}</p><small>{step.result.error || step.result.message}</small></div></li>;
        })}</ol> : <p className="report-note">No browser actions were completed.</p>}
      </section>
      <section className="report-section"><h3>Approvals <span>{approvals.length}</span></h3>{approvals.length ? <ul className="report-events">{approvals.map((approval, index) => <li key={`${approval.step}-${index}`}><b className={`approval-${approval.decision.toLowerCase()}`}>{approval.decision}</b><span>Step {approval.step} · {approval.description}</span></li>)}</ul> : <p className="report-note">No approval requests.</p>}</section>
      <section className="report-section"><h3>Recoveries <span>{recoveries.length}</span></h3>{recoveries.length ? <ul className="report-events">{recoveries.map((recovery, index) => <li key={`${recovery.step}-${index}`}><b>Step {recovery.step}</b><span>{recovery.description}</span></li>)}</ul> : <p className="report-note">No recovery actions.</p>}</section>
      <details className="raw-summary"><summary>Raw JSON</summary><pre className="summary-json">{JSON.stringify(summary, null, 2)}</pre></details>
    </div>
  );
}

function ReadResultButton({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false);
  const [message, setMessage] = useState('');
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function toggleSpeech() {
    if (!('speechSynthesis' in window)) {
      setMessage('Speech playback is not supported in this browser.');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => {
      setSpeaking(false);
      setMessage('The result could not be read aloud.');
    };
    utteranceRef.current = utterance;
    setMessage('');
    setSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  return <div className="read-aloud-wrap"><button className="read-aloud-button" type="button" onClick={toggleSpeech}>{speaking ? 'Stop reading' : 'Read result aloud'}</button>{message && <span role="status">{message}</span>}</div>;
}

function websocketUrl(taskId: string) {
  const base = new URL(API_BASE);
  base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:';
  base.pathname = `/ws/tasks/${encodeURIComponent(taskId)}`;
  return base.toString();
}

export default function AgentConsole() {
  const [instruction, setInstruction] = useState('');
  const [startUrl, setStartUrl] = useState('http://localhost:5174');
  const [task, setTask] = useState<TaskInfo | null>(null);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState('');
  const [screenshotVersion, setScreenshotVersion] = useState(0);
  const socketRef = useRef<WebSocket | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const instructionBeforeVoiceRef = useRef('');

  useEffect(() => {
    if (window.location.hash !== '#/agent') window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/agent`);
    const onHashChange = () => {
      if (window.location.hash !== '#/agent') window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/agent`);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
      socketRef.current?.close();
    };
  }, []);

  function toggleListening() {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    const SpeechRecognition = (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceMessage('Voice input is not supported in this browser. Try a browser with Web Speech API support.');
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || 'en-US';
      instructionBeforeVoiceRef.current = instruction.trim();
      recognition.onresult = (event) => {
        const transcript = Array.from(event.results).map((result) => result[0].transcript).join(' ').trim()
          .replace(/^\s*hey\s+jarvis\b[\s,.:;!?-]*/i, '').trim();
        const prefix = instructionBeforeVoiceRef.current;
        setInstruction([prefix, transcript].filter(Boolean).join(prefix && transcript ? ' ' : ''));
      };
      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceMessage('Microphone access was denied. Allow microphone access in your browser settings, then try again.');
        } else if (event.error === 'audio-capture') {
          setVoiceMessage('No microphone was found. Connect or enable a microphone, then try again.');
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setVoiceMessage('Voice input could not start. Check your microphone and try again.');
        }
      };
      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };
      recognitionRef.current = recognition;
      setVoiceMessage('');
      setIsListening(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceMessage('Microphone access could not start. Check browser permissions and try again.');
    }
  }

  async function refreshTask(taskId: string) {
    const response = await fetch(`${API_BASE}/api/tasks/${encodeURIComponent(taskId)}`);
    if (!response.ok) return;
    const data = (await response.json()) as TaskInfo;
    setTask(data);
    if (terminalStatuses.has(data.status)) setBusy(false);
  }

  function connectToEvents(taskId: string) {
    socketRef.current?.close();
    const socket = new WebSocket(websocketUrl(taskId));
    socketRef.current = socket;
    socket.onmessage = (message) => {
      const event = JSON.parse(message.data) as Omit<AgentEvent, 'receivedAt'>;
      setEvents((current) => [...current, { ...event, receivedAt: new Date().toLocaleTimeString() }]);
      if (event.evidence?.screenshot_path) setScreenshotVersion((version) => version + 1);
      if (event.event === 'task_started') setTask((current) => current ? { ...current, status: 'running' } : current);
      if (event.event === 'awaiting_approval') setTask((current) => current ? { ...current, status: 'awaiting_approval' } : current);
      if (event.event === 'task_completed' || event.event === 'task_failed' || event.event === 'task_stopped') {
        void refreshTask(taskId);
        setBusy(false);
      }
    };
    socket.onerror = () => setError('The event stream disconnected. Task status remains available.');
    socket.onclose = () => void refreshTask(taskId);
  }

  async function submitTask(event: FormEvent) {
    event.preventDefault();
    setError('');
    setEvents([]);
    setTask(null);
    setBusy(true);
    socketRef.current?.close();
    try {
      if (USE_MOCK) throw new Error('Mock mode is enabled. Set VITE_USE_MOCK=false to use the agent API.');
      const response = await fetch(`${API_BASE}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction, start_url: startUrl }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Could not start the task.');
      const nextTask: TaskInfo = { task_id: data.task_id, status: 'queued', summary: null, error: null };
      setTask(nextTask);
      connectToEvents(data.task_id);
      void refreshTask(data.task_id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not start the task.');
      setBusy(false);
    }
  }

  async function postTaskAction(action: 'approve' | 'stop', approved?: boolean) {
    if (!task) return;
    setError('');
    try {
      const response = await fetch(`${API_BASE}/api/tasks/${encodeURIComponent(task.task_id)}/${action}`, {
        method: 'POST',
        headers: action === 'approve' ? { 'Content-Type': 'application/json' } : undefined,
        body: action === 'approve' ? JSON.stringify({ approved }) : undefined,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || `Could not ${action} the task.`);
      if (action === 'approve') setTask((current) => current ? { ...current, status: 'running' } : current);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Could not ${action} the task.`);
    }
  }

  const isActive = Boolean(task && !terminalStatuses.has(task.status));
  const screenshotUrl = task ? `${API_BASE}/api/tasks/${encodeURIComponent(task.task_id)}/screenshot?v=${screenshotVersion}` : '';

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="#/agent" aria-label="Nexus Agent home"><span className="wordmark-icon">N</span>NEXUS<span className="wordmark-accent">/</span>AGENT</a>
        <div className="connection-state"><span className="connection-dot" /> LIVE AGENT CONSOLE</div>
      </header>

      <section className="intro" id="top">
        <p className="eyebrow">AUTONOMOUS WEB TASK AGENT</p>
        <h1>Give the web a<br /><span>little direction.</span></h1>
        <p className="intro-copy">Describe what you need. Nexus plans each step, works in a real browser, and pauses when an action needs your approval.</p>
      </section>

      <section className="workspace" aria-label="Agent workspace">
        <div className="task-panel panel">
          <div className="panel-heading"><div><p className="eyebrow">NEW SESSION</p><h2>What should I do?</h2></div><span className="panel-index">01 / TASK</span></div>
          <form onSubmit={submitTask}>
            <div className="instruction-label-row"><label htmlFor="instruction">Task instruction</label><button className={`mic-button ${isListening ? 'mic-listening' : ''}`} type="button" onClick={toggleListening} aria-pressed={isListening}><span aria-hidden="true">{isListening ? '■' : '●'}</span>{isListening ? 'Stop listening' : 'Use microphone'}</button></div>
            {isListening && <p className="listening-state" role="status"><span className="listening-pulse" /> Listening — speak your task. Select Stop listening when finished.</p>}
            <textarea id="instruction" required rows={4} placeholder="Example: Find the lowest priced laptop and add it to the cart." value={instruction} onChange={(e) => setInstruction(e.target.value)} disabled={busy || isListening} />
            {voiceMessage && <p className="voice-message" role="status">{voiceMessage}</p>}
            <label htmlFor="start-url">Starting website</label>
            <input id="start-url" type="url" required value={startUrl} onChange={(e) => setStartUrl(e.target.value)} disabled={busy} />
            <button className="button button-primary start-button" type="submit" disabled={busy || !instruction.trim() || !startUrl.trim()}>{busy ? 'Agent is working…' : 'Start task'}<span aria-hidden="true">↗</span></button>
          </form>
          {error && <p className="error-message" role="alert">{error}</p>}
          {task && <div className="task-meta"><span>Task ID</span><code>{task.task_id}</code><span>Status</span><b className={`status-pill status-${task.status}`}>{task.status.replaceAll('_', ' ')}</b></div>}
          {task?.status === 'awaiting_approval' && <div className="approval-box"><p><strong>Approval needed</strong><br />Review the requested action in the timeline before continuing.</p><div className="approval-actions"><button className="button button-primary" onClick={() => void postTaskAction('approve', true)}>Approve action</button><button className="button button-muted" onClick={() => void postTaskAction('approve', false)}>Decline</button></div></div>}
          {isActive && task && task.status !== 'queued' && <button className="stop-button" onClick={() => void postTaskAction('stop')}>Stop task</button>}
        </div>

        <section className="timeline-panel panel" aria-labelledby="timeline-heading">
          <div className="panel-heading"><div><p className="eyebrow">LIVE ACTIVITY</p><h2 id="timeline-heading">Task timeline</h2></div><span className="event-count">{events.length.toString().padStart(2, '0')} EVENTS</span></div>
          {!events.length ? <div className="timeline-empty"><span className="empty-orbit">◎</span><p>Agent activity will appear here.</p><small>Start a task to see each step as it happens.</small></div> : <ol className="event-list">{events.map((event, index) => <li className="event-item" key={`${event.task_id}-${index}`}><span className={`event-marker event-${event.status}`} aria-hidden="true" /><div className="event-copy"><div className="event-topline"><strong>{event.event.replaceAll('_', ' ')}</strong><time>{event.receivedAt}</time></div><p>{event.description}</p>{typeof event.evidence?.tool === 'string' && <small>TOOL · {event.evidence.tool}</small>}</div></li>)}</ol>}
        </section>
      </section>

      {task && <section className="results-grid" aria-label="Task output"><div className="panel result-panel"><div className="panel-heading"><div><p className="eyebrow">BROWSER VIEW</p><h2>Latest screenshot</h2></div><span className="panel-index">LIVE CAPTURE</span></div>{screenshotVersion > 0 ? <img className="screenshot" src={screenshotUrl} alt="Latest screenshot captured by the agent browser" onError={(e) => { e.currentTarget.hidden = true; }} /> : <div className="screenshot-empty">A browser capture will appear after the first action.</div>}</div><div className="panel result-panel"><div className="panel-heading"><div><p className="eyebrow">SESSION RESULT</p><h2>Task report</h2></div></div>{task.summary ? <TaskReport summary={task.summary} events={events} /> : task.error ? <p className="error-message">{task.error}</p> : <div className="screenshot-empty">The task report will appear when the session ends.</div>}</div></section>}

      <footer className="footer"><span>NEXUS / AGENT</span><span>CONTROLLED AUTOMATION · HUMAN APPROVAL REQUIRED</span></footer>
    </main>
  );
}
