import React, { useState, useEffect, useRef } from 'react';
import { tools } from './tools';
import { loadMemory, saveMemory } from './memory';
import ChatBubble from './components/ChatBubble';
import BrowserCompatibility from './components/BrowserCompatibility';
import Auth from './components/Auth';
import './App.css';

const BACKEND = process.env.REACT_APP_BACKEND_URL || 'http://localhost:4000';

async function generateResponseFromServer(prompt, token) {
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`${BACKEND}/api/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt })
    });
    
    if (res.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('authToken');
      localStorage.removeItem('user');
      throw new Error('Authentication expired. Please login again.');
    }
    
    const data = await res.json();
    return data;
  } catch (e) {
    return { text: 'Error contacting backend: ' + String(e) };
  }
}

export default function App() {
  const [messages, setMessages] = useState(loadMemory());
  const [listening, setListening] = useState(false);
  const [user, setUser] = useState(null);
  const [authToken, setAuthToken] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  // Check for existing authentication on app load
  useEffect(() => {
    const token = localStorage.getItem('authToken');
    const userData = localStorage.getItem('user');
    
    if (token && userData) {
      try {
        setAuthToken(token);
        setUser(JSON.parse(userData));
        setIsAuthenticated(true);
      } catch (error) {
        console.error('Error parsing user data:', error);
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
      }
    }
  }, []);

  useEffect(() => {
    saveMemory(messages);
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      console.warn('Web Speech API not supported in this browser.');
      setMessages(prev => [...prev, { 
        role: 'system', 
        content: '⚠️ Voice recognition not supported in this browser. Please use Chrome, Edge, or Safari for voice features.' 
      }]);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.maxAlternatives = 1;

    recognition.onresult = async (event) => {
      try {
        const lastResult = event.results[event.results.length - 1][0];
        if (lastResult && lastResult.transcript) {
          await handleUserMessage(lastResult.transcript);
        }
      } catch (error) {
        console.error('Error processing speech result:', error);
        setMessages(prev => [...prev, { 
          role: 'system', 
          content: '❌ Error processing voice input. Please try again.' 
        }]);
      }
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      let errorMessage = 'Voice recognition error: ';
      
      switch (event.error) {
        case 'no-speech':
          errorMessage += 'No speech detected. Please try again.';
          break;
        case 'audio-capture':
          errorMessage += 'Microphone not accessible. Please check permissions.';
          break;
        case 'not-allowed':
          errorMessage += 'Microphone permission denied. Please allow microphone access.';
          break;
        case 'network':
          errorMessage += 'Network error. Please check your connection.';
          break;
        case 'service-not-allowed':
          errorMessage += 'Speech service not allowed. Please try again.';
          break;
        default:
          errorMessage += event.error;
      }
      
      setMessages(prev => [...prev, { role: 'system', content: `❌ ${errorMessage}` }]);
      setListening(false);
    };

    recognition.onstart = () => {
      console.log('Speech recognition started');
    };

    recognition.onend = () => { 
      if (listening) {
        try {
          recognition.start();
        } catch (error) {
          console.error('Error restarting recognition:', error);
          setListening(false);
        }
      }
    };

    recognitionRef.current = recognition;

    return () => {
      try { 
        recognition.stop(); 
      } catch(e) {
        console.warn('Error stopping recognition:', e);
      }
    };
  }, [listening]);

  const toggleListening = () => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      setMessages(prev => [...prev, { 
        role: 'system', 
        content: '❌ Voice recognition not available. Please refresh the page or use a supported browser.' 
      }]);
      return;
    }
    
    try {
      if (!listening) { 
        recognition.start(); 
        setListening(true);
        setMessages(prev => [...prev, { 
          role: 'system', 
          content: '🎤 Listening... Speak now!' 
        }]);
      } else { 
        recognition.stop(); 
        setListening(false);
        setMessages(prev => [...prev, { 
          role: 'system', 
          content: '⏹️ Stopped listening.' 
        }]);
      }
    } catch (error) {
      console.error('Error toggling listening:', error);
      setMessages(prev => [...prev, { 
        role: 'system', 
        content: '❌ Error with voice recognition. Please try again.' 
      }]);
      setListening(false);
    }
  };

  const toolDescriptions = Object.entries(tools)
    .map(([name, { description }]) => `${name}() - ${description}`)
    .join('\n');

  async function handleUserMessage(userMsg) {
    if (!userMsg || userMsg.trim().length === 0) {
      setMessages(prev => [...prev, { 
        role: 'system', 
        content: '❌ Empty message received. Please try again.' 
      }]);
      return;
    }

    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    const context = messages.map(m => `${m.role}: ${m.content}`).join('\n');

    const prompt = `
You are an AI personal assistant. Speak naturally, remember context, and call tools when needed.

Available tools:
${toolDescriptions}

If a tool is needed, reply ONLY in JSON:
{ "tool": "toolName", "args": {...} }

Otherwise, just answer normally.

Conversation so far:
${context}
user: ${userMsg}
    `;

    try {
      const response = await generateResponseFromServer(prompt, authToken);
      const text = response.text?.trim?.() ?? String(response).trim();

      if (!text) {
        setMessages(prev => [...prev, { 
          role: 'assistant', 
          content: 'Sorry, I didn\'t receive a response. Please try again.' 
        }]);
        return;
      }

      // Try parse tool call with validation
      try {
        const parsed = JSON.parse(text);
        if (parsed.tool && typeof parsed.tool === 'string') {
          // Validate tool exists and is safe
          if (tools[parsed.tool]?.fn && typeof tools[parsed.tool].fn === 'function') {
            const args = parsed.args ? Object.values(parsed.args) : [];
            
            // Sanitize arguments (basic validation)
            const sanitizedArgs = args.map(arg => {
              if (typeof arg === 'string') {
                // Remove potentially dangerous characters
                return arg.replace(/[<>\"'&]/g, '');
              }
              return arg;
            });
            
            try {
              const result = await tools[parsed.tool].fn(...sanitizedArgs);
              setMessages(prev => [...prev, { role: 'assistant', content: result }]);
              speak(result);
              return;
            } catch (toolError) {
              console.error('Tool execution error:', toolError);
              setMessages(prev => [...prev, { 
                role: 'assistant', 
                content: `Error executing ${parsed.tool}: ${toolError.message || 'Unknown error'}` 
              }]);
              return;
            }
          } else {
            setMessages(prev => [...prev, { 
              role: 'assistant', 
              content: `Tool "${parsed.tool}" not found or not available.` 
            }]);
            return;
          }
        }
      } catch(parseError) {
        // Not a tool call, treat as regular response
        console.log('Response is not a tool call, treating as regular message');
      }

      setMessages(prev => [...prev, { role: 'assistant', content: text }]);
      speak(text);
    } catch (error) {
      console.error('Error handling user message:', error);
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: 'Sorry, I encountered an error processing your request. Please try again.' 
      }]);
    }
  }

  function speak(text) {
    if (!text || text.trim().length === 0) {
      console.warn('Empty text provided to speak function');
      return;
    }

    try {
      // Check if speech synthesis is supported
      if (!('speechSynthesis' in window)) {
        console.warn('Speech synthesis not supported in this browser');
        return;
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.9;
      utter.pitch = 1;
      utter.volume = 0.8;

      utter.onerror = (event) => {
        console.error('Speech synthesis error:', event.error);
      };

      utter.onend = () => {
        console.log('Speech synthesis completed');
      };

      window.speechSynthesis.speak(utter);
    } catch(e) { 
      console.error('TTS error:', e);
    }
  }

  const handleLogin = (userData, token) => {
    setUser(userData);
    setAuthToken(token);
    setIsAuthenticated(true);
    setMessages(prev => [...prev, { 
      role: 'system', 
      content: `✅ Welcome back, ${userData.name}! You're now logged in.` 
    }]);
  };

  const handleRegister = (userData, token) => {
    setUser(userData);
    setAuthToken(token);
    setIsAuthenticated(true);
    setMessages(prev => [...prev, { 
      role: 'system', 
      content: `🎉 Welcome, ${userData.name}! Your account has been created successfully.` 
    }]);
  };

  const handleLogout = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    setUser(null);
    setAuthToken(null);
    setIsAuthenticated(false);
    setMessages(prev => [...prev, { 
      role: 'system', 
      content: '👋 You have been logged out successfully.' 
    }]);
  };

  // Show authentication form if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="app-container">
        <BrowserCompatibility />
        <Auth onLogin={handleLogin} onRegister={handleRegister} />
      </div>
    );
  }

  return (
    <div className="app-container">
      <BrowserCompatibility />
      <header className="header">
        <div className="header-left">
          <h1>🎤 Voice Gemini Personal AI</h1>
          <span className="user-info">Welcome, {user?.name}</span>
        </div>
        <div className="header-right">
          <button onClick={toggleListening} className={`mic-btn ${listening ? 'stop' : 'start'}`}>
            {listening ? 'Stop Listening' : 'Start Listening'}
          </button>
          <button onClick={handleLogout} className="logout-btn">
            Logout
          </button>
        </div>
      </header>
      <div className="chat-container">
        {messages.map((m, i) => <ChatBubble key={i} role={m.role} content={m.content} />)}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
