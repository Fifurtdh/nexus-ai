import React from 'react';
import ReactDOM from 'react-dom/client';
import AgentConsole from './AgentConsole';
import './report.css';
import './style.css';
import './voice.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AgentConsole />
  </React.StrictMode>,
);
