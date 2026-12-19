const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.redirect('/controller.html');
});

app.get('/api/info', async (req, res) => {
  try {
    const protocol = req.headers['x-forwarded-proto'] || req.protocol;
    const host = req.headers['x-forwarded-host'] || req.get('host');
    const clientURL = `${protocol}://${host}/client.html`;
    const qrDataUrl = await QRCode.toDataURL(clientURL, { width: 260, margin: 1 });
    res.json({ url: clientURL, qr: qrDataUrl, connected: getClientCount() });
  } catch (err) {
    res.status(500).json({ error: 'Gagal membuat QR Code' });
  }
});

let currentState = { type: 'color', value: '#111827', bpm: 120, text: '' };
let clientCounter = 0;

io.on('connection', (socket) => {
  const role = socket.handshake.query.role;

  if (role === 'client') {
    clientCounter++;
    socket.deviceNumber = clientCounter;
    socket.emit('init', { deviceNumber: socket.deviceNumber, state: currentState });
    io.emit('stats', { count: getClientCount() });
  } else {
    socket.emit('stats', { count: getClientCount() });
  }

  socket.on('command', (data) => {
    currentState = { ...data, timestamp: Date.now() };
    io.emit('command', currentState);
  });

  socket.on('disconnect', () => {
    io.emit('stats', { count: getClientCount() });
  });
});

function getClientCount() {
  let count = 0;
  for (const [, s] of io.sockets.sockets) {
    if (s.handshake.query.role === 'client') count++;
  }
  return count;
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server berjalan di port ${PORT}`);
});