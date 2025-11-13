# Real-Time Chat App with Video Calling

A real-time chat application with video/audio calling built with Node.js, Express, Socket.IO, and WebRTC.

## Features

- 💬 Real-time text messaging
- 📹 Video calling (peer-to-peer)
- 🎤 Audio calling
- 👥 Online users list
- 🔒 Secure HTTPS connection
- 📱 Mobile-friendly

## Technologies Used

- **Backend:** Node.js, Express
- **Real-time Communication:** Socket.IO
- **Video/Audio:** WebRTC
- **Frontend:** HTML, CSS, JavaScript

## Installation

```bash
npm install
```

## Run Locally

```bash
npm start
```

Visit `http://localhost:3000`

## Deployment

Deployed on Render.com with automatic HTTPS.

## How It Works

1. Users connect and set a username
2. See who's online in real-time
3. Send text messages (broadcast to all)
4. Click "Call" to start video/audio call
5. WebRTC creates peer-to-peer connection
6. Server handles signaling only (doesn't process video)

## License

MIT
