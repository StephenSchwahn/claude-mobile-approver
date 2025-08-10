let API_URL = '';
let WS_URL = '';
let ws = null;
let currentSession = null;
let sessions = new Map();
let actions = new Map();

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    // Load configuration
    const config = await window.AppConfig.loadConfig();
    API_URL = config.API_URL;
    WS_URL = config.WS_URL + '/monitor';
    connectWebSocket();
    fetchActiveSessions();
    
    // Refresh sessions periodically
    setInterval(fetchActiveSessions, 5000);
});

// Connect to WebSocket for monitoring
function connectWebSocket() {
    ws = new WebSocket(WS_URL);
    
    ws.onopen = () => {
        console.log('Monitor WebSocket connected');
        updateConnectionStatus(true);
    };
    
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleMonitorMessage(data);
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        updateConnectionStatus(false);
    };
    
    ws.onclose = () => {
        console.log('WebSocket disconnected');
        updateConnectionStatus(false);
        setTimeout(connectWebSocket, 3000);
    };
}

// Handle monitor messages
function handleMonitorMessage(data) {
    switch (data.type) {
        case 'new_session':
            addSession(data.session);
            break;
        case 'session_ended':
            removeSession(data.sessionId);
            break;
        case 'action':
            if (data.session === currentSession) {
                addAction(data.action);
            }
            break;
        case 'session_state':
            if (data.session === currentSession) {
                displaySessionState(data);
            }
            break;
        case 'interrupted':
            if (data.session === currentSession) {
                showInterruption(data.message);
            }
            updateSessionStatus(data.session, 'interrupted');
            break;
        case 'correction':
            if (data.session === currentSession) {
                showCorrection(data);
            }
            break;
    }
}

// Fetch active sessions
async function fetchActiveSessions() {
    try {
        const response = await fetch(`${API_URL}/api/monitor/sessions`);
        const data = await response.json();
        
        sessions.clear();
        data.forEach(session => {
            sessions.set(session.id, session);
        });
        
        renderSessions();
    } catch (error) {
        console.error('Failed to fetch sessions:', error);
    }
}

// Render session list
function renderSessions() {
    const container = document.getElementById('sessionList');
    
    if (sessions.size === 0) {
        container.innerHTML = '<div class="empty-state"><p>No active sessions</p></div>';
        return;
    }
    
    const sessionsHtml = Array.from(sessions.values())
        .sort((a, b) => new Date(b.startTime) - new Date(a.startTime))
        .map(session => {
            const isActive = session.id === currentSession;
            const classes = ['session-item'];
            if (isActive) classes.push('active');
            if (session.interrupted) classes.push('interrupted');
            
            return `
                <div class="${classes.join(' ')}" onclick="selectSession('${session.id}')">
                    <div class="session-id">${session.id.substring(0, 20)}...</div>
                    <div class="session-info">
                        ${new Date(session.startTime).toLocaleTimeString()}
                        • ${session.actionCount || 0} actions
                        ${session.interrupted ? '• INTERRUPTED' : ''}
                    </div>
                </div>
            `;
        }).join('');
    
    container.innerHTML = sessionsHtml;
}

// Select a session to monitor
async function selectSession(sessionId) {
    currentSession = sessionId;
    renderSessions();
    
    // Show control panel
    document.getElementById('controlPanel').style.display = 'flex';
    
    // Tell WebSocket to watch this session
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
            type: 'watch_session',
            sessionId: sessionId
        }));
    }
    
    // Fetch session details
    try {
        const response = await fetch(`${API_URL}/api/monitor/session/${sessionId}`);
        const data = await response.json();
        displaySessionState(data);
    } catch (error) {
        console.error('Failed to fetch session details:', error);
    }
}

// Display session state
function displaySessionState(data) {
    actions.clear();
    if (data.actions) {
        data.actions.forEach(action => {
            actions.set(action.id, action);
        });
    }
    
    renderActions();
    
    if (data.interrupted) {
        document.getElementById('sessionStatus').innerHTML = 
            `<span style="color: #f44336;">⚠️ Session Interrupted</span>`;
    } else {
        document.getElementById('sessionStatus').innerHTML = 
            `<span style="color: #4CAF50;">● Active</span>`;
    }
}

// Add new action
function addAction(action) {
    actions.set(action.id, action);
    renderActions();
}

// Render actions
function renderActions() {
    const container = document.getElementById('actionStream');
    
    if (actions.size === 0) {
        container.innerHTML = '<div class="empty-state"><p>No actions yet</p></div>';
        return;
    }
    
    const actionsHtml = Array.from(actions.values())
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
        .map(action => {
            const classes = ['action-entry', action.type.replace('_', '-')];
            
            return `
                <div class="${classes.join(' ')}" data-action-id="${action.id}">
                    <div class="action-header">
                        <span class="action-type">${formatActionType(action.type)}</span>
                        <span class="action-time">${formatTime(action.timestamp)}</span>
                    </div>
                    <div class="action-details">
                        ${formatActionDetails(action)}
                    </div>
                    ${action.correction ? formatCorrection(action.correction) : ''}
                </div>
            `;
        }).join('');
    
    container.innerHTML = actionsHtml;
    container.scrollTop = container.scrollHeight;
}

// Format action type
function formatActionType(type) {
    const types = {
        'tool_call': '🔧 Tool Call',
        'approved': '✅ Approved',
        'denied': '❌ Denied',
        'auto_approved': '🟡 Auto-Approved',
        'interrupted': '🛑 Interrupted'
    };
    return types[type] || type;
}

// Format action details
function formatActionDetails(action) {
    if (action.data) {
        if (action.data.tool) {
            return `<strong>Tool:</strong> ${action.data.tool}<br>
                    <strong>Parameters:</strong><br>
                    <pre>${JSON.stringify(action.data.parameters, null, 2)}</pre>`;
        }
        return `<pre>${JSON.stringify(action.data, null, 2)}</pre>`;
    }
    return '';
}

// Format correction
function formatCorrection(correction) {
    return `
        <div style="margin-top: 10px; padding: 10px; background-color: #FF9800; color: black; border-radius: 4px;">
            <strong>Correction Applied:</strong><br>
            ${escapeHtml(correction)}
        </div>
    `;
}

// Format time
function formatTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
}

// Interrupt session
async function interruptSession() {
    if (!currentSession) return;
    
    const message = prompt('Reason for interruption (optional):');
    
    try {
        const response = await fetch(`${API_URL}/api/monitor/session/${currentSession}/interrupt`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message || 'User interrupted session'
            })
        });
        
        if (response.ok) {
            showNotification('Session interrupted');
        }
    } catch (error) {
        console.error('Failed to interrupt session:', error);
        showNotification('Failed to interrupt session', 'error');
    }
}

// Show correction dialog
function showCorrectionDialog() {
    document.getElementById('overlay').style.display = 'block';
    document.getElementById('correctionDialog').style.display = 'block';
    document.getElementById('correctionInput').focus();
}

// Hide correction dialog
function hideCorrectionDialog() {
    document.getElementById('overlay').style.display = 'none';
    document.getElementById('correctionDialog').style.display = 'none';
    document.getElementById('correctionInput').value = '';
}

// Send correction
async function sendCorrection() {
    const correction = document.getElementById('correctionInput').value.trim();
    if (!correction || !currentSession) return;
    
    // Get the last action
    const lastAction = Array.from(actions.values()).pop();
    if (!lastAction) return;
    
    try {
        const response = await fetch(`${API_URL}/api/monitor/action/${lastAction.id}/correct`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                sessionId: currentSession,
                correction: correction,
                feedback: 'User provided correction'
            })
        });
        
        if (response.ok) {
            showNotification('Correction sent');
            hideCorrectionDialog();
        }
    } catch (error) {
        console.error('Failed to send correction:', error);
        showNotification('Failed to send correction', 'error');
    }
}

// Update connection status
function updateConnectionStatus(connected) {
    const dot = document.getElementById('statusDot');
    const text = document.getElementById('statusText');
    
    if (connected) {
        dot.classList.remove('disconnected');
        text.textContent = 'Connected';
    } else {
        dot.classList.add('disconnected');
        text.textContent = 'Disconnected';
    }
}

// Show notification
function showNotification(message, type = 'success') {
    // Simple notification - you can enhance this
    console.log(`${type}: ${message}`);
}

// Utility functions
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Add session to list
function addSession(session) {
    sessions.set(session.id, session);
    renderSessions();
}

// Remove session from list
function removeSession(sessionId) {
    sessions.delete(sessionId);
    if (currentSession === sessionId) {
        currentSession = null;
        document.getElementById('controlPanel').style.display = 'none';
        document.getElementById('actionStream').innerHTML = 
            '<div class="empty-state"><h3>Session ended</h3></div>';
    }
    renderSessions();
}

// Update session status
function updateSessionStatus(sessionId, status) {
    const session = sessions.get(sessionId);
    if (session) {
        session.interrupted = status === 'interrupted';
        renderSessions();
    }
}

// Show interruption message
function showInterruption(message) {
    const stream = document.getElementById('actionStream');
    const interruptHtml = `
        <div class="action-entry denied" style="border-color: #f44336; background-color: #3a1f1f;">
            <div class="action-header">
                <span class="action-type" style="color: #f44336;">🛑 Session Interrupted</span>
                <span class="action-time">${formatTime(new Date())}</span>
            </div>
            <div class="action-details">
                ${escapeHtml(message)}
            </div>
        </div>
    `;
    stream.insertAdjacentHTML('beforeend', interruptHtml);
    stream.scrollTop = stream.scrollHeight;
}

// Show correction
function showCorrection(data) {
    const actionEl = document.querySelector(`[data-action-id="${data.actionId}"]`);
    if (actionEl) {
        const correctionHtml = formatCorrection(data.correction);
        actionEl.insertAdjacentHTML('beforeend', correctionHtml);
    }
}