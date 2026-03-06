import React, { useState, useEffect, useRef } from 'react';
import { Send, Users, LogOut, MessageSquare } from 'lucide-react';
import './App.css';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  const [groupId, setGroupId] = useState('general');
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('disconnected');

  const socketRef = useRef(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const connectToChat = () => {
    if (!username.trim() || !groupId.trim()) return;

    // Use environment variable for backend URL if provided, otherwise default to local
    // For Render deployment, you would change this to your render URL
    const backendUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:8000';
    const socket = new WebSocket(`${backendUrl}/ws/${groupId}/${username}`);

    socket.onopen = () => {
      setStatus('connected');
      setIsLoggedIn(true);
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setMessages((prev) => [...prev, data]);
    };

    socket.onclose = () => {
      setStatus('disconnected');
    };

    socketRef.current = socket;
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (message.trim() && socketRef.current) {
      socketRef.current.send(message);
      setMessage('');
    }
  };

  const handleLogout = () => {
    if (socketRef.current) {
      socketRef.current.close();
    }
    setIsLoggedIn(false);
    setMessages([]);
  };

  if (!isLoggedIn) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
            <MessageSquare size={48} color="#6366f1" />
          </div>
          <h1>GlintChat</h1>
          <p className="subtitle">Robust real-time group messaging</p>

          <div className="input-group">
            <label>Display Name</label>
            <input
              type="text"
              placeholder="How should others call you?"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && connectToChat()}
            />
          </div>

          <div className="input-group">
            <label>Group ID</label>
            <input
              type="text"
              placeholder="e.g. general, team-a"
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && connectToChat()}
            />
          </div>

          <button className="btn-primary" onClick={connectToChat}>
            Join Chat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <header className="chat-header">
        <div className="chat-info">
          <h2>{groupId.charAt(0).toUpperCase() + groupId.slice(1)}</h2>
          <span className="group-badge">Active</span>
        </div>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <div style={{ textAlign: 'right', display: 'none' }}>
            <small style={{ color: 'var(--text-muted)' }}>Logged in as</small>
            <p>{username}</p>
          </div>
          <button onClick={handleLogout} className="logout-btn" style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            <LogOut size={20} />
          </button>
        </div>
      </header >

      <div className="messages-container">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`message-bubble ${msg.type} ${msg.sender === username ? 'me' : ''}`}
          >
            {msg.type !== 'system' && (
              <div className="sender-name">{msg.sender}</div>
            )}
            <div className="message-content">{msg.content}</div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-area">
        <form className="input-wrapper" onSubmit={handleSend}>
          <input
            type="text"
            placeholder="Type your message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <button type="submit" className="btn-send">
            <Send size={20} />
          </button>
        </form>
      </div>
    </div >
  );
}

export default App;
