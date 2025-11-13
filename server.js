const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

// Store usernames for each socket
const users = new Map();

// Serve static files from the current directory
app.use(express.static(__dirname));

// Serve the index.html file
app.get('/', (req, res) => {
        res.sendFile(__dirname + '/index.html');
});

// Socket.IO connection handling
io.on('connection', (socket) => {
	console.log('A user connected:', socket.id);

	// Listen for username setup
	socket.on('set-username', (username) => {
		users.set(socket.id, username);
		console.log(`User ${socket.id} set username to: ${username}`);
		
		// Broadcast updated user list to all clients
		const userList = Array.from(users.entries()).map(([id, name]) => ({ id, name }));
		io.emit('user-list', userList);
	});

	// Listen for chat messages
	socket.on('chat message', (msg) => {
		const username = users.get(socket.id) || 'Anonymous';
		console.log('Message received from', username, ':', msg);
		// Broadcast the message to all connected clients with metadata
		io.emit('chat message', {
			username: username,
			text: msg,
			timestamp: new Date().toISOString()
		});
	});

	// WebRTC Signaling
	socket.on('call-user', ({ to, offer }) => {
		const callerName = users.get(socket.id) || 'Anonymous';
		console.log(`${callerName} calling user ${to}`);
		io.to(to).emit('incoming-call', {
			from: socket.id,
			callerName: callerName,
			offer: offer
		});
	});

	socket.on('answer-call', ({ to, answer }) => {
		console.log(`Answer sent from ${socket.id} to ${to}`);
		io.to(to).emit('call-answered', {
			from: socket.id,
			answer: answer
		});
	});

	socket.on('ice-candidate', ({ to, candidate }) => {
		io.to(to).emit('ice-candidate', {
			from: socket.id,
			candidate: candidate
		});
	});

	socket.on('end-call', ({ to }) => {
		if (to) {
			io.to(to).emit('call-ended');
		}
	});

        // Handle errors
        socket.on('error', (error) => {
                console.error('Socket error for', socket.id, ':', error);
        });

	// Handle disconnection
	socket.on('disconnect', () => {
		const username = users.get(socket.id) || 'Anonymous';
		console.log('User disconnected:', username, '(' + socket.id + ')');
		users.delete(socket.id);
		
		// Broadcast updated user list
		const userList = Array.from(users.entries()).map(([id, name]) => ({ id, name }));
		io.emit('user-list', userList);
	});
});const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, '0.0.0.0', () => {
	console.log(`✅ Server running on port ${PORT}`);
	console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
});
