const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const WebSocket = require('ws');
const PushNotifications = require('node-pushnotifications');
const path = require('path');
const monitorRouter = require('./monitor');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve web app static files
app.use(express.static(path.join(__dirname, '../web')));

// Mount monitor routes
app.use('/api/monitor', monitorRouter);

// In-memory storage (use Redis in production)
const pendingRequests = new Map();
const activeConnections = new Map();

// WebSocket server for real-time updates
const wss = new WebSocket.Server({ port: 8080 });

// Push notification setup (configure with your credentials)
const push = new PushNotifications({
    apn: {
        token: {
            key: process.env.APN_KEY_PATH,
            keyId: process.env.APN_KEY_ID,
            teamId: process.env.APN_TEAM_ID
        },
        production: false
    },
    fcm: {
        id: process.env.FCM_ID
    },
    web: {
        vapidDetails: {
            subject: 'mailto:admin@example.com',
            publicKey: process.env.VAPID_PUBLIC_KEY,
            privateKey: process.env.VAPID_PRIVATE_KEY
        },
        gcmAPIKey: process.env.GCM_API_KEY,
        TTL: 2419200,
        contentEncoding: 'aes128gcm',
        headers: {}
    }
});

// Store web push subscriptions
const webPushSubscriptions = new Map();

// Store monitor clients separately
global.monitorClients = new Set();

// WebSocket connection handling
wss.on('connection', (ws, req) => {
    const connectionId = uuidv4();
    const connectionType = req.url === '/monitor' ? 'monitor' : 'approver';
    
    if (connectionType === 'monitor') {
        global.monitorClients.add(ws);
        ws.connectionType = 'monitor';
    } else {
        activeConnections.set(connectionId, ws);
        ws.connectionType = 'approver';
    }
    
    ws.on('close', () => {
        if (connectionType === 'monitor') {
            global.monitorClients.delete(ws);
        } else {
            activeConnections.delete(connectionId);
        }
    });
    
    // Handle monitor-specific messages
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            if (data.type === 'watch_session' && connectionType === 'monitor') {
                // Add this connection to session watchers
                const monitorModule = require('./monitor');
                const session = monitorModule.activeSessions?.get(data.sessionId);
                if (session) {
                    session.addWatcher(ws);
                }
            }
        } catch (error) {
            console.error('WebSocket message error:', error);
        }
    });
    
    ws.send(JSON.stringify({ type: 'connected', connectionId, connectionType }));
});

// API endpoint for Claude to submit permission requests
app.post('/api/permission-request', async (req, res) => {
    const { tool, parameters, context, action_id, session_id } = req.body;
    const requestId = uuidv4();
    
    const request = {
        id: requestId,
        tool,
        parameters,
        context,
        action_id,
        session_id,
        timestamp: new Date().toISOString(),
        status: 'pending',
        response: null,
        corrections: null
    };
    
    pendingRequests.set(requestId, request);
    
    // Send push notification to all platforms
    const notification = {
        title: 'Claude Permission Request',
        body: `Tool: ${tool}`,
        custom: {
            requestId,
            tool
        }
    };
    
    // Send to mobile devices
    if (process.env.DEVICE_TOKEN) {
        push.send(notification, process.env.DEVICE_TOKEN);
    }
    
    // Send to web push subscribers
    webPushSubscriptions.forEach((subscription, clientId) => {
        push.send(notification, subscription);
    });
    
    // Broadcast to all connected mobile apps
    activeConnections.forEach(ws => {
        ws.send(JSON.stringify({
            type: 'new_request',
            request
        }));
    });
    
    // Wait for response (timeout after 30 seconds)
    const timeout = setTimeout(() => {
        if (pendingRequests.get(requestId)?.status === 'pending') {
            pendingRequests.get(requestId).status = 'timeout';
            res.status(408).json({ error: 'Request timeout' });
        }
    }, 30000);
    
    // Poll for response
    const checkResponse = setInterval(() => {
        const request = pendingRequests.get(requestId);
        if (request && request.status !== 'pending') {
            clearInterval(checkResponse);
            clearTimeout(timeout);
            
            if (request.status === 'approved') {
                res.json({ 
                    approved: true, 
                    requestId,
                    corrections: request.corrections,
                    alternative: request.alternative
                });
            } else {
                res.status(403).json({ 
                    approved: false, 
                    requestId, 
                    reason: request.response,
                    alternative: request.alternative
                });
            }
            
            // Clean up after 5 minutes
            setTimeout(() => pendingRequests.delete(requestId), 300000);
        }
    }, 100);
});

// API endpoint to get all pending requests
app.get('/api/requests', (req, res) => {
    const requests = Array.from(pendingRequests.values())
        .filter(r => r.status === 'pending')
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    res.json(requests);
});

// API endpoint to approve/deny request
app.post('/api/requests/:requestId/respond', (req, res) => {
    const { requestId } = req.params;
    const { approved, reason, corrections, alternative } = req.body;
    
    const request = pendingRequests.get(requestId);
    if (!request) {
        return res.status(404).json({ error: 'Request not found' });
    }
    
    if (request.status !== 'pending') {
        return res.status(400).json({ error: 'Request already processed' });
    }
    
    request.status = approved ? 'approved' : 'denied';
    request.response = reason;
    request.corrections = corrections;
    request.alternative = alternative;
    
    // Notify all connected clients
    activeConnections.forEach(ws => {
        ws.send(JSON.stringify({
            type: 'request_updated',
            request
        }));
    });
    
    res.json({ success: true, request });
});

// API endpoint to subscribe to web push notifications
app.post('/api/subscribe', (req, res) => {
    const subscription = req.body;
    const clientId = uuidv4();
    
    webPushSubscriptions.set(clientId, subscription);
    
    res.json({ success: true, clientId });
});

// Health check
app.get('/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        pendingRequests: pendingRequests.size,
        activeConnections: activeConnections.size,
        webPushSubscriptions: webPushSubscriptions.size
    });
});

app.listen(PORT, () => {
    console.log(`API server running on port ${PORT}`);
    console.log(`WebSocket server running on port 8080`);
    console.log(`Web app available at http://localhost:${PORT}`);
});