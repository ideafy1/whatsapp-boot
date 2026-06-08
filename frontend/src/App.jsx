import { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { Send, Check, CheckCheck, Loader2, Phone, Video, MoreVertical, ArrowLeft } from 'lucide-react';
import './index.css';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';
const socket = io(BACKEND_URL);

function App() {
  const [status, setStatus] = useState('initializing'); // initializing, login, pairing, ready
  const [pairingCode, setPairingCode] = useState('');
  const [myNumber, setMyNumber] = useState('');
  const [targetNumber, setTargetNumber] = useState('');
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  
  const messagesEndRef = useRef(null);
  
  useEffect(() => {
    socket.on('status', (data) => {
      setStatus(data === 'initializing' ? 'login' : data);
    });
    
    socket.on('pairingCode', (code) => {
      setPairingCode(code);
      setStatus('pairing');
    });
    
    socket.on('ready', () => {
      setStatus('ready');
    });
    
    socket.on('error', (err) => {
      setErrorMsg(err);
      setTimeout(() => setErrorMsg(''), 5000);
    });
    
    socket.on('history', (history) => {
      setMessages(history);
      scrollToBottom();
    });
    
    socket.on('message', (msg) => {
      if (activeChat && msg.from.includes(activeChat)) {
        setMessages((prev) => {
          if (prev.find(m => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        scrollToBottom();
      }
    });

    socket.on('message_create', (msg) => {
      if (activeChat && msg.to && msg.to.includes(activeChat)) {
        setMessages((prev) => {
          if (prev.find(m => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        scrollToBottom();
      }
    });

    return () => {
      socket.off('status');
      socket.off('pairingCode');
      socket.off('ready');
      socket.off('error');
      socket.off('history');
      socket.off('message');
      socket.off('message_create');
    };
  }, [activeChat]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleRequestCode = (e) => {
    e.preventDefault();
    if (!myNumber.trim()) return;
    setStatus('requesting');
    socket.emit('requestPairingCode', myNumber);
  };

  const handleStartChat = (e) => {
    e.preventDefault();
    if (!targetNumber.trim()) return;
    setActiveChat(targetNumber);
    setMessages([]);
    socket.emit('fetchChat', targetNumber);
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim() || !activeChat) return;
    socket.emit('sendMessage', { text: input, targetNumber: activeChat });
    setInput('');
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (status === 'initializing') {
    return (
      <div className="app-container center-content">
        <div className="glass-card loading-card">
           <Loader2 className="spinner" size={48} />
           <h2>Connecting to Server...</h2>
        </div>
      </div>
    );
  }

  if (status === 'login' || status === 'requesting') {
    return (
      <div className="app-container center-content">
        <div className="glass-card qr-card" style={{width: '90%', maxWidth: '400px'}}>
          <h2>Login to WhatsApp</h2>
          <p>Enter your phone number (with country code) to get a pairing code.</p>
          <form onSubmit={handleRequestCode} style={{ display: 'flex', flexDirection: 'column', gap: '15px', width: '100%' }}>
            <input 
              type="text" 
              placeholder="e.g. 919429991846" 
              value={myNumber}
              onChange={(e) => setMyNumber(e.target.value)}
              className="styled-input"
            />
            <button type="submit" className="styled-btn" disabled={status === 'requesting'}>
              {status === 'requesting' ? <Loader2 className="spinner" size={20} /> : 'Get Code'}
            </button>
            {errorMsg && <p className="error-text" style={{color: '#ff4c4c'}}>{errorMsg}</p>}
          </form>
        </div>
      </div>
    );
  }

  if (status === 'pairing') {
    return (
      <div className="app-container center-content">
        <div className="glass-card qr-card" style={{width: '90%', maxWidth: '450px'}}>
          <h2>Your Pairing Code</h2>
          <p>Open WhatsApp on your phone -> Linked Devices -> Link with phone number instead</p>
          <div className="pairing-code-display" style={{display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '10px'}}>
            {pairingCode.split('').map((char, i) => (
              <span key={i} className="code-char" style={{
                background: '#111b21', padding: '10px 15px', fontSize: '24px', 
                fontWeight: 'bold', borderRadius: '8px', border: '1px solid #00a884', color: '#00a884'
              }}>
                {char}
              </span>
            ))}
          </div>
          <p style={{fontSize: '13px', marginTop: '20px', color: '#8696a0'}}>Waiting for authentication...</p>
          <Loader2 className="spinner" size={24} style={{marginTop: '5px'}} />
        </div>
      </div>
    );
  }

  if (status === 'authenticated') {
    return (
      <div className="app-container center-content">
        <div className="glass-card loading-card">
           <Loader2 className="spinner" size={48} />
           <h2>Authenticated! Finalizing setup...</h2>
        </div>
      </div>
    );
  }

  if (status === 'ready' && !activeChat) {
    return (
      <div className="app-container center-content">
        <div className="glass-card qr-card" style={{width: '90%', maxWidth: '400px'}}>
          <h2>Start a Chat</h2>
          <p>Enter the number you want to chat with (include country code).</p>
          <form onSubmit={handleStartChat} style={{ display: 'flex', flexDirection: 'column', gap: '15px', width: '100%' }}>
            <input 
              type="text" 
              placeholder="e.g. 919429991846" 
              value={targetNumber}
              onChange={(e) => setTargetNumber(e.target.value)}
              className="styled-input"
            />
            <button type="submit" className="styled-btn">
              Open Chat
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (status === 'ready' && activeChat) {
    return (
      <div className="app-container mobile-view">
        <header className="chat-header">
          <div className="profile-info">
            <button className="back-btn" onClick={() => setActiveChat(null)} style={{background: 'none', border: 'none', color: '#8696a0', cursor: 'pointer', display: 'flex', alignItems: 'center', marginRight: '5px'}}>
              <ArrowLeft size={24} />
            </button>
            <div className="avatar">
              <img src={`https://ui-avatars.com/api/?name=${activeChat}&background=00a884&color=fff`} alt="Avatar" />
            </div>
            <div className="contact-details">
              <h2>+{activeChat}</h2>
              <span className="status">Online</span>
            </div>
          </div>
          <div className="header-actions">
            <button><Video size={20} /></button>
            <button><Phone size={20} /></button>
            <button><MoreVertical size={20} /></button>
          </div>
        </header>

        <main className="chat-body">
          <div className="encryption-notice">
            <p>🔒 Messages and calls are end-to-end encrypted.</p>
          </div>
          
          {messages.map((msg, index) => {
            const isMe = msg.fromMe;
            return (
              <div key={msg.id || index} className={`message-wrapper ${isMe ? 'sent' : 'received'}`}>
                <div className="message-bubble">
                  <span className="message-text">{msg.body}</span>
                  <div className="message-meta">
                    <span className="time">{formatTime(msg.timestamp)}</span>
                    {isMe && <CheckCheck size={14} className="ack-icon" />}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </main>

        <footer className="chat-footer">
          <form onSubmit={handleSend} className="input-form">
            <input 
              type="text" 
              placeholder="Type a message" 
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="send-btn" disabled={!input.trim()}>
              <Send size={20} />
            </button>
          </form>
        </footer>
      </div>
    );
  }

  return null;
}

export default App;
