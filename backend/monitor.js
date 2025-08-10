const express = require('express');
const router = express.Router();

// Store active sessions and their state
const activeSessions = new Map();
const sessionHistory = new Map();

// Session structure
class MonitorSession {
    constructor(sessionId) {
        this.sessionId = sessionId;
        this.startTime = new Date();
        this.actions = [];
        this.interrupted = false;
        this.interruptMessage = null;
        this.watchers = new Set(); // WebSocket connections watching this session
    }
    
    addAction(action) {
        this.actions.push({
            ...action,
            timestamp: new Date()
        });
        
        // Notify watchers
        this.notifyWatchers({
            type: 'action',
            session: this.sessionId,
            action
        });
    }
    
    interrupt(message) {
        this.interrupted = true;
        this.interruptMessage = message;
        
        this.notifyWatchers({
            type: 'interrupted',
            session: this.sessionId,
            message
        });
    }
    
    notifyWatchers(data) {
        this.watchers.forEach(ws => {
            if (ws.readyState === 1) { // WebSocket.OPEN
                ws.send(JSON.stringify(data));
            }
        });
    }
    
    addWatcher(ws) {
        this.watchers.add(ws);
        
        // Send current state
        ws.send(JSON.stringify({
            type: 'session_state',
            session: this.sessionId,
            actions: this.actions,
            interrupted: this.interrupted,
            startTime: this.startTime
        }));
    }
    
    removeWatcher(ws) {
        this.watchers.delete(ws);
    }
}

// Track an action from Claude
router.post('/action', (req, res) => {
    const { session_id, action_type, data } = req.body;
    
    // Get or create session
    let session = activeSessions.get(session_id);
    if (!session) {
        session = new MonitorSession(session_id);
        activeSessions.set(session_id, session);
        
        // Notify all monitor clients about new session
        broadcastToMonitors({
            type: 'new_session',
            session: {
                id: session_id,
                startTime: session.startTime
            }
        });
    }
    
    // Add action to session
    session.addAction({
        type: action_type,
        data,
        id: data.action_id || `${Date.now()}`
    });
    
    res.json({ success: true });
});

// Get session status (for interruption checks)
router.get('/session/:sessionId/status', (req, res) => {
    const session = activeSessions.get(req.params.sessionId);
    
    if (!session) {
        return res.json({ 
            interrupted: false,
            exists: false 
        });
    }
    
    res.json({
        interrupted: session.interrupted,
        message: session.interruptMessage,
        exists: true
    });
});

// Interrupt a session
router.post('/session/:sessionId/interrupt', (req, res) => {
    const session = activeSessions.get(req.params.sessionId);
    
    if (!session) {
        return res.status(404).json({ error: 'Session not found' });
    }
    
    const { message, correction } = req.body;
    session.interrupt(message || 'Operation cancelled by user');
    
    // If there's a correction, store it for the next action
    if (correction) {
        session.pendingCorrection = correction;
    }
    
    res.json({ success: true });
});

// Get all active sessions
router.get('/sessions', (req, res) => {
    const sessions = Array.from(activeSessions.values()).map(session => ({
        id: session.sessionId,
        startTime: session.startTime,
        actionCount: session.actions.length,
        lastAction: session.actions[session.actions.length - 1],
        interrupted: session.interrupted
    }));
    
    res.json(sessions);
});

// Get detailed session info
router.get('/session/:sessionId', (req, res) => {
    const session = activeSessions.get(req.params.sessionId);
    
    if (!session) {
        // Check history
        const historicalSession = sessionHistory.get(req.params.sessionId);
        if (historicalSession) {
            return res.json(historicalSession);
        }
        return res.status(404).json({ error: 'Session not found' });
    }
    
    res.json({
        id: session.sessionId,
        startTime: session.startTime,
        actions: session.actions,
        interrupted: session.interrupted,
        interruptMessage: session.interruptMessage
    });
});

// Send correction/feedback for a specific action
router.post('/action/:actionId/correct', (req, res) => {
    const { sessionId, correction, feedback } = req.body;
    
    const session = activeSessions.get(sessionId);
    if (!session) {
        return res.status(404).json({ error: 'Session not found' });
    }
    
    // Find the action
    const action = session.actions.find(a => a.id === req.params.actionId);
    if (!action) {
        return res.status(404).json({ error: 'Action not found' });
    }
    
    // Store correction
    action.correction = correction;
    action.feedback = feedback;
    
    // Notify watchers
    session.notifyWatchers({
        type: 'correction',
        session: sessionId,
        actionId: req.params.actionId,
        correction,
        feedback
    });
    
    res.json({ success: true });
});

// Clean up old sessions (move to history)
setInterval(() => {
    const now = Date.now();
    const sessionTimeout = 30 * 60 * 1000; // 30 minutes
    
    activeSessions.forEach((session, sessionId) => {
        const lastActionTime = session.actions.length > 0 
            ? session.actions[session.actions.length - 1].timestamp.getTime()
            : session.startTime.getTime();
        
        if (now - lastActionTime > sessionTimeout) {
            // Move to history
            sessionHistory.set(sessionId, {
                ...session,
                endTime: new Date(),
                watchers: undefined // Don't store WebSocket connections
            });
            
            // Remove from active
            activeSessions.delete(sessionId);
            
            // Notify monitors
            broadcastToMonitors({
                type: 'session_ended',
                sessionId
            });
        }
    });
    
    // Clean up old history (keep last 100)
    if (sessionHistory.size > 100) {
        const sortedHistory = Array.from(sessionHistory.entries())
            .sort((a, b) => b[1].endTime - a[1].endTime);
        
        sessionHistory.clear();
        sortedHistory.slice(0, 100).forEach(([id, session]) => {
            sessionHistory.set(id, session);
        });
    }
}, 60000); // Every minute

// Helper to broadcast to all monitor clients
function broadcastToMonitors(data) {
    // This will be connected to the main WebSocket server
    if (global.monitorClients) {
        global.monitorClients.forEach(ws => {
            if (ws.readyState === 1) {
                ws.send(JSON.stringify(data));
            }
        });
    }
}

module.exports = router;