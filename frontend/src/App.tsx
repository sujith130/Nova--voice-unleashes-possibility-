import { useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import './App.css';
import Auth from './components/Auth';
import BrowserCompatibility from './components/BrowserCompatibility';
import ChatBubble from './components/ChatBubble';
import VoiceOrb from './components/VoiceOrb';
import { loadMemory, saveMemory } from './memory';
import { tools } from './tools';
import { AuthUser, ChatMessage } from './types';

const BACKEND = process.env.REACT_APP_BACKEND_URL || 'http://localhost:4000';
const WAKE_WORD = (process.env.REACT_APP_WAKE_WORD || 'hey nova').toLowerCase();

type SpeechRecognitionInstance = {
  continuous: boolean;
  lang: string;
  interimResults: boolean;
  onresult: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    webkitSpeechRecognition?: SpeechRecognitionCtor;
    SpeechRecognition?: SpeechRecognitionCtor;
  }
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>(loadMemory());
  const [chatId, setChatId] = useState<string | null>(null);
  const [chats, setChats] = useState<{ _id: string; title: string }[]>([]);
  const [tasks, setTasks] = useState<{ _id: string; title: string; status: string }[]>([]);
  const [memories, setMemories] = useState<{ _id: string; key: string; value: string }[]>([]);
  const [listening, setListening] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micPermission, setMicPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [continuousMode, setContinuousMode] = useState(false);
  const [language, setLanguage] = useState('en-US');
  const [silenceTimeoutSec, setSilenceTimeoutSec] = useState(5);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [liveActions, setLiveActions] = useState<{ type: string; preview: string; at: string }[]>([]);
  const [notes, setNotes] = useState<string>(() => localStorage.getItem('novaNotes') || '');
  const [calendarDate, setCalendarDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [authToken, setAuthToken] = useState<string | null>(localStorage.getItem('authToken'));
  const [refreshToken, setRefreshToken] = useState<string | null>(localStorage.getItem('refreshToken'));
  const [user, setUser] = useState<AuthUser | null>(() => {
    const raw = localStorage.getItem('user');
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  });

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const silenceTimeoutRef = useRef<number | null>(null);
  const socketRef = useRef<Socket | null>(null);

  const isAuthenticated = !!authToken && !!user;
  const toolDescriptions = useMemo(
    () => Object.entries(tools).map(([name, t]) => `${name}: ${t.description}`).join('\n'),
    []
  );

  useEffect(() => {
    saveMemory(messages);
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('novaNotes', notes);
  }, [notes]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const socket = io(BACKEND, {
      transports: ['websocket'],
      auth: { token: authToken }
    });
    socket.on('action:live', (payload) => {
      setLiveActions((prev) => [payload, ...prev].slice(0, 20));
    });
    socketRef.current = socket;
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated, authToken]);

  useEffect(() => {
    if (!navigator?.permissions?.query) return;
    navigator.permissions
      .query({ name: 'microphone' as PermissionName })
      .then((status) => {
        setMicPermission(status.state === 'granted' ? 'granted' : status.state === 'denied' ? 'denied' : 'unknown');
        status.onchange = () => {
          setMicPermission(
            status.state === 'granted' ? 'granted' : status.state === 'denied' ? 'denied' : 'unknown'
          );
        };
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const loadedVoices = window.speechSynthesis?.getVoices?.() || [];
    setVoices(loadedVoices);
    if (loadedVoices.length && !selectedVoice) setSelectedVoice(loadedVoices[0].name);
    const handleVoicesChanged = () => {
      const changed = window.speechSynthesis.getVoices();
      setVoices(changed);
      if (changed.length && !selectedVoice) setSelectedVoice(changed[0].name);
    };
    window.speechSynthesis?.addEventListener?.('voiceschanged', handleVoicesChanged);
    return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', handleVoicesChanged);
  }, [selectedVoice]);

  useEffect(() => {
    if (!isAuthenticated || !authToken) return;
    const headers = { Authorization: `Bearer ${authToken}` };
    Promise.all([
      fetch(`${BACKEND}/api/chats`, { headers }),
      fetch(`${BACKEND}/api/tasks`, { headers }),
      fetch(`${BACKEND}/api/memory`, { headers })
    ])
      .then(async ([chatRes, taskRes, memoryRes]) => {
        if (chatRes.ok) setChats((await chatRes.json()).chats || []);
        if (taskRes.ok) setTasks((await taskRes.json()).tasks || []);
        if (memoryRes.ok) setMemories((await memoryRes.json()).memories || []);
      })
      .catch(() => undefined);
  }, [isAuthenticated, authToken]);

  useEffect(() => {
    const SpeechRecognitionAPI = (window.SpeechRecognition || window.webkitSpeechRecognition) as
      | SpeechRecognitionCtor
      | undefined;
    if (!SpeechRecognitionAPI) return;
    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.lang = language;
    recognition.interimResults = true;

    recognition.onresult = async (event: any) => {
      const transcript = event.results[event.results.length - 1][0]?.transcript?.trim();
      if (!transcript) return;
      if (transcript.toLowerCase().includes(WAKE_WORD)) {
        setMessages((prev) => [...prev, { role: 'system', content: 'Wake word detected.' }]);
        if (!listening) {
          recognition.start();
          setListening(true);
        }
        return;
      }
      if (silenceTimeoutRef.current) window.clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = window.setTimeout(() => {
        recognition.stop();
        setListening(false);
        setMessages((prev) => [...prev, { role: 'system', content: 'Stopped after silence timeout.' }]);
      }, silenceTimeoutSec * 1000);

      if (event.results[event.results.length - 1].isFinal) {
        await handleUserMessage(transcript);
      }
    };

    recognition.onend = () => {
      if (continuousMode) recognition.start();
      else setListening(false);
    };
    recognitionRef.current = recognition;
    return () => recognition.stop();
  }, [continuousMode, language, listening, silenceTimeoutSec]);

  async function handleUserMessage(userMsg: string) {
    setIsGenerating(true);
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    const history = messages.map((m) => `${m.role}: ${m.content}`).join('\n');
    const prompt = `You are Nova OS Agent.\nUse tools when needed using JSON.\nTools:\n${toolDescriptions}\n${history}\nuser:${userMsg}`;
    const sendRequest = async (token: string | null) =>
      fetch(`${BACKEND}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ prompt, chatId })
      });

    try {
      let res = await sendRequest(authToken);
      if (res.status === 401 && refreshToken) {
        const refresh = await fetch(`${BACKEND}/api/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken })
        });
        if (refresh.ok) {
          const data = await refresh.json();
          setAuthToken(data.token);
          localStorage.setItem('authToken', data.token);
          res = await sendRequest(data.token);
        }
      }
      const payload = await res.json();
      const text = payload.text || 'No response';
      if (payload.chatId) setChatId(payload.chatId);
      let finalText = text;
      try {
        const parsed = JSON.parse(text);
        if (parsed.tool && Object.prototype.hasOwnProperty.call(parsed, 'ok')) {
          if (parsed.ok) {
            finalText = typeof parsed.result === 'string' ? parsed.result : JSON.stringify(parsed.result, null, 2);
          } else {
            finalText = parsed.error || 'Tool action failed';
          }
        } else if (parsed.tool && tools[parsed.tool]) {
          const args = Object.values(parsed.args || {}) as string[];
          finalText = await tools[parsed.tool].fn(...args);
        }
      } catch {
        // regular text response
      }
      // Stop ongoing speech before speaking new response to support interruption.
      window.speechSynthesis?.cancel();
      setMessages((prev) => [...prev, { role: 'assistant', content: finalText }]);
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(finalText);
        utterance.lang = language;
        const voice = voices.find((v) => v.name === selectedVoice);
        if (voice) utterance.voice = voice;
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      }
    } finally {
      setIsGenerating(false);
    }
  }

  const toggleListening = () => {
    const rec = recognitionRef.current;
    if (!rec) return;
    if (listening) {
      rec.stop();
      setListening(false);
      return;
    }
    try {
      rec.start();
      setListening(true);
      if (micPermission !== 'granted') setMicPermission('unknown');
    } catch {
      setMicPermission('denied');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="app-container">
        <BrowserCompatibility />
        <Auth
          onLogin={(nextUser, token, nextRefreshToken) => {
            setUser(nextUser);
            setAuthToken(token);
            setRefreshToken(nextRefreshToken);
          }}
          onRegister={(nextUser, token, nextRefreshToken) => {
            setUser(nextUser);
            setAuthToken(token);
            setRefreshToken(nextRefreshToken);
          }}
        />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <BrowserCompatibility />
      <aside className="left-sidebar">
        <h3>Chats</h3>
        <div className="list-panel">
          {chats.map((chat) => (
            <button
              key={chat._id}
              className={`list-item ${chatId === chat._id ? 'active' : ''}`}
              onClick={async () => {
                if (!authToken) return;
                const res = await fetch(`${BACKEND}/api/chats/${chat._id}`, {
                  headers: { Authorization: `Bearer ${authToken}` }
                });
                if (!res.ok) return;
                const data = await res.json();
                setChatId(chat._id);
                setMessages(data.chat?.messages || []);
              }}
            >
              {chat.title}
            </button>
          ))}
        </div>
        <h3>Tasks</h3>
        <div className="list-panel">
          {tasks.map((task) => (
            <div key={task._id} className="list-item static">{task.title} ({task.status})</div>
          ))}
        </div>
      </aside>
      <main className="center-panel">
        <header className="header">
          <div className="header-left">
            <h1>Nova OS Agent</h1>
            <span className="user-info">Welcome, {user?.name}</span>
          </div>
          <div className="header-right">
            <button onClick={toggleListening} className={`mic-btn ${listening ? 'stop' : 'start'}`}>
              {listening ? 'Stop Listening' : 'Start Listening'}
            </button>
            <button onClick={() => setContinuousMode((v) => !v)} className="logout-btn" disabled={isGenerating}>
              {continuousMode ? 'Continuous: ON' : 'Continuous: OFF'}
            </button>
            <button
              onClick={() => {
                window.speechSynthesis?.cancel();
                setIsSpeaking(false);
              }}
              className="logout-btn"
              disabled={!isSpeaking}
            >
              Interrupt Speech
            </button>
          </div>
        </header>
        <VoiceOrb listening={listening} speaking={isSpeaking} loading={isGenerating} />
        <div className="status-strip">
          <span className={`status-pill ${listening ? 'on' : ''}`}>{listening ? 'Listening' : 'Idle'}</span>
          <span className={`status-pill ${isGenerating ? 'on' : ''}`}>{isGenerating ? 'Thinking' : 'Ready'}</span>
          <span className={`status-pill ${isSpeaking ? 'on' : ''}`}>{isSpeaking ? 'Speaking' : 'Silent'}</span>
          <span className={`status-pill ${micPermission === 'granted' ? 'on' : micPermission === 'denied' ? 'off' : ''}`}>
            Mic: {micPermission}
          </span>
        </div>
        <div className="chat-container">
          {messages.map((m, index) => (
            <ChatBubble key={`${m.role}-${index}`} role={m.role} content={m.content} />
          ))}
          <div ref={messagesEndRef} />
        </div>
      </main>
      <aside className="right-panel">
        <h3>Settings</h3>
        <label className="setting-item">
          Language
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="en-US">English (US)</option>
            <option value="hi-IN">Hindi</option>
            <option value="es-ES">Spanish</option>
          </select>
        </label>
        <label className="setting-item">
          TTS Voice
          <select value={selectedVoice} onChange={(e) => setSelectedVoice(e.target.value)}>
            {voices.map((voice) => (
              <option value={voice.name} key={voice.name}>
                {voice.name}
              </option>
            ))}
          </select>
        </label>
        <label className="setting-item">
          Silence timeout (sec)
          <input
            type="number"
            min={2}
            max={20}
            value={silenceTimeoutSec}
            onChange={(e) => setSilenceTimeoutSec(Number(e.target.value))}
          />
        </label>
        <h3>Memory</h3>
        <div className="list-panel">
          {memories.map((memory) => (
            <div key={memory._id} className="list-item static">
              <strong>{memory.key}</strong>: {memory.value}
            </div>
          ))}
        </div>
        <h3>Calendar</h3>
        <label className="setting-item">
          Focus date
          <input type="date" value={calendarDate} onChange={(e) => setCalendarDate(e.target.value)} />
        </label>
        <h3>Notes</h3>
        <textarea
          className="notes-box"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Write quick notes..."
        />
        <h3>Live Actions</h3>
        <div className="list-panel">
          {liveActions.map((action, idx) => (
            <div key={`${action.at}-${idx}`} className="list-item static">
              <span className="action-badge">{action.type}</span> {new Date(action.at).toLocaleTimeString()} - {action.preview}
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
