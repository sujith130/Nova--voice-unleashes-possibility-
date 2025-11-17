import React, { useState, useEffect, useRef } from 'react';
import { tools } from './tools';
import { loadMemory, saveMemory } from './memory';
import ChatBubble from './components/ChatBubble';
import BrowserCompatibility from './components/BrowserCompatibility';
import Auth from './components/Auth';
import './App.css';

const BACKEND = process.env.REACT_APP_BACKEND_URL || 'http://localhost:4000';

async function generateResponseFromServer(prompt, token, conversationHistory = [], useStreaming = true) {
  if (useStreaming) {
    return generateStreamingResponse(prompt, token, conversationHistory);
  }

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`${BACKEND}/api/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt, conversationHistory })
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

async function generateStreamingResponse(prompt, token, conversationHistory) {
  return new Promise((resolve, reject) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    fetch(`${BACKEND}/api/generate/stream`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt, conversationHistory })
    })
      .then(res => {
        if (res.status === 401) {
          localStorage.removeItem('authToken');
          localStorage.removeItem('user');
          reject(new Error('Authentication expired. Please login again.'));
          return;
        }

        if (!res.ok) {
          reject(new Error(`HTTP error! status: ${res.status}`));
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullResponse = '';

        const readChunk = () => {
          reader.read().then(({ done, value }) => {
            if (done) {
              resolve({ text: fullResponse, streaming: true });
              return;
            }

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                try {
                  const data = JSON.parse(line.slice(6));
                  
                  if (data.type === 'token' && data.content) {
                    fullResponse += data.content;
                    // Emit streaming event
                    window.dispatchEvent(new CustomEvent('streamingToken', { 
                      detail: { content: data.content, full: fullResponse } 
                    }));
                  } else if (data.type === 'error') {
                    // Handle error - emit it as a message and resolve with error text
                    const errorText = data.content || 'I apologize, but I encountered an error. Please try again.';
                    fullResponse = errorText;
                    window.dispatchEvent(new CustomEvent('streamingToken', { 
                      detail: { content: errorText, full: errorText } 
                    }));
                    resolve({ text: errorText, streaming: true, error: true });
                    return;
                  } else if (data.type === 'done') {
                    resolve({ text: fullResponse, streaming: true });
                    return;
                  }
                } catch (e) {
                  console.warn('Failed to parse SSE data:', e);
                }
              }
            }

            readChunk();
          }).catch(reject);
        };

        readChunk();
      })
      .catch(reject);
  });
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

    // Create deterministic ids for messages so streaming updates can target them reliably
    const idBase = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const userMessage = { id: `${idBase}_user`, role: 'user', content: userMsg };
    const assistantMessage = { id: `${idBase}_assistant`, role: 'assistant', content: '' };

    // Build the new messages array and set state once
    const newMessages = [...messages, userMessage, assistantMessage];
    setMessages(newMessages);

    // Format conversation history for backend using the new messages (includes the user's message)
    const conversationHistory = newMessages.map(m => ({
      role: m.role === 'system' ? 'user' : m.role,
      content: m.content
    }));

    const assistantMessageId = assistantMessage.id;

    // Set up streaming listener that updates the assistant message by id
    const streamingHandler = (event) => {
      const { full } = event.detail;
      setMessages(prev => prev.map(m => m.id === assistantMessageId ? { ...m, content: full } : m));
    };

    window.addEventListener('streamingToken', streamingHandler);

    try {
      // Use streaming by default for better UX
      const response = await generateResponseFromServer(
        userMsg, 
        authToken, 
        conversationHistory,
        true // useStreaming = true
      );
      
      const text = response.text?.trim?.() ?? '';

      // Remove streaming listener
      window.removeEventListener('streamingToken', streamingHandler);

      if (!text) {
        setMessages(prev => {
          const updated = [...prev];
          if (updated[assistantMessageIndex]) {
            updated[assistantMessageIndex].content = 'Sorry, I didn\'t receive a response. Please try again.';
          }
          return updated;
        });
        return;
      }

      // Update final message
      setMessages(prev => {
        const updated = [...prev];
        if (updated[assistantMessageIndex]) {
          updated[assistantMessageIndex].content = text;
        }
        return updated;
      });

      // Try parse tool call with validation (for backward compatibility)
      try {
        const parsed = JSON.parse(text);
        if (parsed.tool && typeof parsed.tool === 'string') {
          // Validate tool exists and is safe
          if (tools[parsed.tool]?.fn && typeof tools[parsed.tool].fn === 'function') {
            const args = parsed.args ? Object.values(parsed.args) : [];
            
            // Sanitize arguments (basic validation)
            const sanitizedArgs = args.map(arg => {
              if (typeof arg === 'string') {
                return arg.replace(/[<>\"'&]/g, '');
              }
              return arg;
            });
            
            try {
              const result = await tools[parsed.tool].fn(...sanitizedArgs);
              setMessages(prev => {
                const updated = [...prev];
                if (updated[assistantMessageIndex]) {
                  updated[assistantMessageIndex].content = result;
                }
                return updated;
              });
              speak(result);
              return;
            } catch (toolError) {
              console.error('Tool execution error:', toolError);
              setMessages(prev => {
                const updated = [...prev];
                if (updated[assistantMessageIndex]) {
                  updated[assistantMessageIndex].content = `Error executing ${parsed.tool}: ${toolError.message || 'Unknown error'}`;
                }
                return updated;
              });
              return;
            }
          } else {
            setMessages(prev => {
              const updated = [...prev];
              if (updated[assistantMessageIndex]) {
                updated[assistantMessageIndex].content = `Tool "${parsed.tool}" not found or not available.`;
              }
              return updated;
            });
            return;
          }
        }
      } catch(parseError) {
        // Not a tool call, treat as regular response
        console.log('Response is not a tool call, treating as regular message');
      }

      speak(text);
    } catch (error) {
      // Remove streaming listener on error
      window.removeEventListener('streamingToken', streamingHandler);
      
      console.error('Error handling user message:', error);
      const errorMessage = error.message || 'Sorry, I encountered an error processing your request. Please try again.';
      setMessages(prev => {
        const updated = [...prev];
        if (updated[assistantMessageIndex]) {
          updated[assistantMessageIndex].content = errorMessage;
        } else {
          // If message doesn't exist, add it
          updated.push({ role: 'assistant', content: errorMessage });
        }
        return updated;
      });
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
