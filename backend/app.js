const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
require('./bot/telegramBot');
require('dotenv').config();
require('./scheduler/reminder');

const app = express();
app.use(cors());
app.use(express.json());

// 🔥 buat server
const server = http.createServer(app);

// 🔥 socket
const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

global.io = io;

io.on('connection', (socket) => {
  console.log("Client connected:", socket.id);
});

// routes
const patientRoutes = require('./routes/patientRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

app.use('/api/patients', patientRoutes);
app.use('/api/dashboard', dashboardRoutes);

// 🔥 JANGAN pakai app.listen lagi!
server.listen(process.env.PORT || 3000, () => {
  console.log("Server jalan + Socket.IO 🔥");
});