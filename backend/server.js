const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { Client, LocalAuth } = require('whatsapp-web.js');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || '*',
    methods: ['GET', 'POST']
  }
});

const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'whatsapp-web-client-2' }),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

let isClientReady = false;

io.on('connection', (socket) => {
  console.log('Frontend connected:', socket.id);
  
  if (isClientReady) {
    socket.emit('ready');
  } else {
    socket.emit('status', 'initializing');
  }

  socket.on('requestPairingCode', async (phoneNumber) => {
    try {
      console.log('Requesting pairing code for', phoneNumber);
      const cleanNumber = phoneNumber.replace(/[^0-9]/g, '');
      const code = await client.requestPairingCode(cleanNumber);
      console.log('Pairing code generated:', code);
      socket.emit('pairingCode', code);
    } catch (err) {
      console.error('Failed to request pairing code:', err);
      socket.emit('error', 'Failed to generate pairing code. Check if the number is correct.');
    }
  });

  socket.on('fetchChat', async (targetNumber) => {
    if (!isClientReady) return;
    try {
      const formattedNumber = targetNumber.includes('@c.us') ? targetNumber : `${targetNumber}@c.us`;
      const chat = await client.getChatById(formattedNumber);
      const messages = await chat.fetchMessages({ limit: 50 });
      const history = messages.map(msg => ({
        id: msg.id._serialized,
        body: msg.body,
        fromMe: msg.fromMe,
        timestamp: msg.timestamp
      }));
      socket.emit('history', history);
    } catch (err) {
      console.error('Error fetching chat history:', err);
      socket.emit('history', []);
    }
  });

  socket.on('sendMessage', async ({ text, targetNumber }) => {
    if (!isClientReady) return;
    try {
      const formattedNumber = targetNumber.includes('@c.us') ? targetNumber : `${targetNumber}@c.us`;
      await client.sendMessage(formattedNumber, text);
      console.log('Message sent:', text);
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  });
});

client.on('ready', () => {
  console.log('WhatsApp Client is ready!');
  isClientReady = true;
  io.emit('ready');
});

client.on('authenticated', () => {
  console.log('WhatsApp Client Authenticated');
  io.emit('status', 'authenticated');
});

client.on('message', async (message) => {
  console.log(`Received message from ${message.from}:`, message.body);
  const msgData = {
    id: message.id._serialized,
    body: message.body,
    fromMe: message.fromMe,
    timestamp: message.timestamp,
    from: message.from
  };
  io.emit('message', msgData);
});

client.on('message_create', async (message) => {
  if (message.fromMe) {
    const msgData = {
      id: message.id._serialized,
      body: message.body,
      fromMe: true,
      timestamp: message.timestamp,
      to: message.to
    };
    io.emit('message_create', msgData);
  }
});

console.log('Initializing WhatsApp Client...');
client.initialize();

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Backend listening on port ${PORT}`);
});
