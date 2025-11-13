const socket = io();
const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const usersListDiv = document.getElementById('usersList');
const callModal = document.getElementById('callModal');
const localVideo = document.getElementById('localVideo');
const remoteVideo = document.getElementById('remoteVideo');
const muteBtn = document.getElementById('muteBtn');
const videoBtn = document.getElementById('videoBtn');
const endCallBtn = document.getElementById('endCallBtn');
const callStatus = document.getElementById('callStatus');

let username = '';
let localStream = null;
let peerConnection = null;
let currentCallPeer = null;
let isMuted = false;
let isVideoOff = false;

// WebRTC configuration with better STUN/TURN servers
const configuration = {
	iceServers: [
		{ urls: 'stun:stun.l.google.com:19302' },
		{ urls: 'stun:stun1.l.google.com:19302' },
		{ urls: 'stun:stun2.l.google.com:19302' },
		{ urls: 'stun:stun3.l.google.com:19302' },
		{ urls: 'stun:stun4.l.google.com:19302' }
	],
	iceCandidatePoolSize: 10 // Better connectivity
};

// Prompt for username on connect
socket.on('connect', () => {
	console.log('Connected to server');
	
	// Prompt for username
	while (!username || username.trim() === '') {
		username = prompt('Please enter your username:');
		if (!username || username.trim() === '') {
			alert('Username cannot be empty!');
		}
	}
	
	username = username.trim();
	socket.emit('set-username', username);
	console.log('Username set to:', username);
});

// Send message function
function sendMessage() {
        const message = messageInput.value.trim();
        if (message) {
                socket.emit('chat message', message);
                messageInput.value = '';
                messageInput.focus();
        }
}

// Send message on button click
sendButton.addEventListener('click', sendMessage);

// Send message on Enter key
messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
                sendMessage();
        }
});

// Listen for incoming messages
socket.on('chat message', (data) => {
	const messageElement = document.createElement('div');
	messageElement.className = 'message';
	
	// Format timestamp
	const time = new Date(data.timestamp).toLocaleTimeString();
	
	messageElement.innerHTML = `
		<strong>${data.username}</strong> <span style="color: #888; font-size: 0.85em;">${time}</span><br>
		${data.text}
	`;
	
	messagesDiv.appendChild(messageElement);
	// Auto-scroll to bottom
	messagesDiv.scrollTop = messagesDiv.scrollHeight;
});socket.on('disconnect', () => {
        console.log('Disconnected from server');
});

// Error handling
socket.on('connect_error', (error) => {
        console.error('Connection error:', error);
        alert('Failed to connect to server. Please refresh the page.');
});

socket.on('error', (error) => {
        console.error('Socket error:', error);
});

// ============ TEST PERMISSIONS BUTTON ============
document.getElementById('testPermissionsBtn').addEventListener('click', async () => {
	console.log('Testing permissions...');
	const testStream = await getLocalStream();
	if (testStream) {
		alert('✅ Success! Camera and microphone are working.\n\nYou can now make calls.');
		// Stop the test stream
		if (localStream) {
			localStream.getTracks().forEach(track => track.stop());
			localStream = null;
			localVideo.srcObject = null;
		}
	}
});

// ============ USER LIST ============
socket.on('user-list', (users) => {
	usersListDiv.innerHTML = '';
	
	users.forEach(user => {
		const userItem = document.createElement('div');
		userItem.className = 'user-item' + (user.id === socket.id ? ' self' : '');
		
		const userName = document.createElement('span');
		userName.className = 'user-name';
		userName.textContent = user.name + (user.id === socket.id ? ' (You)' : '');
		
		userItem.appendChild(userName);
		
		// Add call button for other users
		if (user.id !== socket.id) {
			const callBtn = document.createElement('button');
			callBtn.className = 'call-btn';
			callBtn.textContent = '📞 Call';
			callBtn.onclick = () => startCall(user.id, user.name);
			userItem.appendChild(callBtn);
		}
		
		usersListDiv.appendChild(userItem);
	});
});

// ============ WEBRTC CALL FUNCTIONS ============

async function getLocalStream() {
	try {
		console.log('Requesting camera and microphone access...');
		
		// High-quality video and audio constraints
		const constraints = {
			video: {
				width: { min: 640, ideal: 1280, max: 1920 },
				height: { min: 480, ideal: 720, max: 1080 },
				frameRate: { min: 15, ideal: 30, max: 60 },
				facingMode: 'user', // Front camera on mobile
				aspectRatio: { ideal: 16/9 }
			},
			audio: {
				echoCancellation: true,        // Remove echo
				noiseSuppression: true,        // Remove background noise
				autoGainControl: true,         // Auto-adjust volume
				sampleRate: { ideal: 48000 },  // High quality audio
				channelCount: { ideal: 2 },    // Stereo if available
				latency: { ideal: 0.01 }       // Low latency
			}
		};
		
		localStream = await navigator.mediaDevices.getUserMedia(constraints);
		
		console.log('✓ Access granted! Stream:', localStream);
		localVideo.srcObject = localStream;
		
		// Check if tracks are active
		const videoTrack = localStream.getVideoTracks()[0];
		const audioTrack = localStream.getAudioTracks()[0];
		console.log('Video track enabled:', videoTrack?.enabled);
		console.log('Audio track enabled:', audioTrack?.enabled);
		
		// Log actual settings applied
		if (videoTrack) {
			const settings = videoTrack.getSettings();
			console.log('Video settings:', settings);
		}
		if (audioTrack) {
			const settings = audioTrack.getSettings();
			console.log('Audio settings:', settings);
		}
		
		return true;
		
	} catch (error) {
		console.error('Error accessing media devices:', error);
		console.error('Error name:', error.name);
		console.error('Error message:', error.message);
		
		let msg = 'Cannot access camera/microphone.\n\n';
		
		if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
			msg += '❌ Permission Denied\n\n';
			msg += 'Please:\n';
			msg += '1. Click "Allow" when browser asks for camera/mic\n';
			msg += '2. Check browser address bar for blocked camera icon\n';
			msg += '3. Go to browser Settings → Privacy → Camera/Microphone\n';
			msg += '4. Ensure this site is allowed\n';
			msg += '5. Reload the page and try again';
		} else if (error.name === 'NotFoundError') {
			msg += '❌ No Camera/Microphone Found\n\n';
			msg += 'Please connect a webcam/microphone';
		} else if (error.name === 'NotReadableError') {
			msg += '❌ Device Already in Use\n\n';
			msg += 'Close other apps using camera/mic (Zoom, Teams, etc.)';
		} else {
			msg += 'Error: ' + error.name + '\n' + error.message;
		}
		
		alert(msg);
		return false;
	}
}

function createPeerConnection() {
	peerConnection = new RTCPeerConnection(configuration);
	
	// Add local stream tracks to peer connection with high-quality settings
	localStream.getTracks().forEach(track => {
		const sender = peerConnection.addTrack(track, localStream);
		
		// Set max bitrate for better quality
		if (track.kind === 'video') {
			const parameters = sender.getParameters();
			if (!parameters.encodings) {
				parameters.encodings = [{}];
			}
			// Set high bitrate for HD video
			parameters.encodings[0].maxBitrate = 2500000; // 2.5 Mbps for 720p
			sender.setParameters(parameters).catch(e => console.error('Set parameters error:', e));
		}
	});
	
	// Handle incoming remote stream
	peerConnection.ontrack = (event) => {
		console.log('Received remote track');
		remoteVideo.srcObject = event.streams[0];
		callStatus.textContent = 'Connected';
	};
	
	// Handle ICE candidates
	peerConnection.onicecandidate = (event) => {
		if (event.candidate) {
			socket.emit('ice-candidate', {
				to: currentCallPeer,
				candidate: event.candidate
			});
		}
	};
	
	// Handle connection state changes
	peerConnection.onconnectionstatechange = () => {
		console.log('Connection state:', peerConnection.connectionState);
		
		if (peerConnection.connectionState === 'connected') {
			callStatus.textContent = 'Connected - HD Quality';
			// Monitor connection quality
			monitorConnectionQuality();
		} else if (peerConnection.connectionState === 'connecting') {
			callStatus.textContent = 'Connecting...';
		} else if (peerConnection.connectionState === 'disconnected' || 
		           peerConnection.connectionState === 'failed') {
			endCall();
		}
	};
}

// Monitor connection quality and adjust
function monitorConnectionQuality() {
	if (!peerConnection) return;
	
	const interval = setInterval(async () => {
		if (!peerConnection) {
			clearInterval(interval);
			return;
		}
		
		const stats = await peerConnection.getStats();
		stats.forEach(report => {
			if (report.type === 'inbound-rtp' && report.kind === 'video') {
				// Log video quality stats
				const packetsLost = report.packetsLost || 0;
				const packetsReceived = report.packetsReceived || 1;
				const lossRate = (packetsLost / (packetsLost + packetsReceived)) * 100;
				
				if (lossRate > 5) {
					console.warn('High packet loss:', lossRate.toFixed(2) + '%');
				}
			}
		});
	}, 5000); // Check every 5 seconds
}

async function startCall(userId, userName) {
	if (!await getLocalStream()) return;
	
	currentCallPeer = userId;
	callModal.classList.add('active');
	callStatus.textContent = `Calling ${userName}...`;
	
	createPeerConnection();
	
	// Create and send offer with high quality settings
	try {
		const offer = await peerConnection.createOffer({
			offerToReceiveVideo: true,
			offerToReceiveAudio: true,
			voiceActivityDetection: false // Better audio quality
		});
		await peerConnection.setLocalDescription(offer);
		
		socket.emit('call-user', {
			to: userId,
			offer: offer
		});
	} catch (error) {
		console.error('Error creating offer:', error);
		endCall();
	}
}

async function answerCall(from, callerName, offer) {
	if (!await getLocalStream()) return;
	
	const accept = confirm(`${callerName} is calling you. Accept?`);
	if (!accept) {
		socket.emit('end-call', { to: from });
		return;
	}
	
	currentCallPeer = from;
	callModal.classList.add('active');
	callStatus.textContent = `In call with ${callerName}`;
	
	createPeerConnection();
	
	try {
		await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
		const answer = await peerConnection.createAnswer();
		await peerConnection.setLocalDescription(answer);
		
		socket.emit('answer-call', {
			to: from,
			answer: answer
		});
	} catch (error) {
		console.error('Error answering call:', error);
		endCall();
	}
}

function endCall() {
	if (peerConnection) {
		peerConnection.close();
		peerConnection = null;
	}
	
	if (localStream) {
		localStream.getTracks().forEach(track => track.stop());
		localStream = null;
	}
	
	if (currentCallPeer) {
		socket.emit('end-call', { to: currentCallPeer });
	}
	
	callModal.classList.remove('active');
	localVideo.srcObject = null;
	remoteVideo.srcObject = null;
	currentCallPeer = null;
	isMuted = false;
	isVideoOff = false;
	callStatus.textContent = 'Connecting...';
}

function toggleMute() {
	if (!localStream) return;
	
	const audioTrack = localStream.getAudioTracks()[0];
	if (audioTrack) {
		audioTrack.enabled = !audioTrack.enabled;
		isMuted = !audioTrack.enabled;
		muteBtn.textContent = isMuted ? '🔇' : '🎤';
		muteBtn.style.background = isMuted ? '#f44336' : '#4CAF50';
	}
}

function toggleVideo() {
	if (!localStream) return;
	
	const videoTrack = localStream.getVideoTracks()[0];
	if (videoTrack) {
		videoTrack.enabled = !videoTrack.enabled;
		isVideoOff = !videoTrack.enabled;
		videoBtn.textContent = isVideoOff ? '📷' : '📹';
		videoBtn.style.background = isVideoOff ? '#f44336' : '#2196F3';
	}
}

// Call control buttons
muteBtn.addEventListener('click', toggleMute);
videoBtn.addEventListener('click', toggleVideo);
endCallBtn.addEventListener('click', endCall);

// ============ WEBRTC SIGNALING ============

socket.on('incoming-call', ({ from, callerName, offer }) => {
	console.log('Incoming call from:', callerName);
	answerCall(from, callerName, offer);
});

socket.on('call-answered', async ({ from, answer }) => {
	console.log('Call answered by:', from);
	try {
		await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
	} catch (error) {
		console.error('Error setting remote description:', error);
	}
});

socket.on('ice-candidate', async ({ from, candidate }) => {
	try {
		if (peerConnection) {
			await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
		}
	} catch (error) {
		console.error('Error adding ICE candidate:', error);
	}
});

socket.on('call-ended', () => {
	console.log('Call ended by remote peer');
	endCall();
});

