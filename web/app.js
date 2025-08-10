let API_URL = '';
let WS_URL = '';
let ws = null;
let requests = new Map();

// Initialize app
document.addEventListener('DOMContentLoaded', async () => {
    // Load configuration
    const config = await window.AppConfig.loadConfig();
    API_URL = config.API_URL;
    WS_URL = config.WS_URL;
    checkNotificationSupport();
    connectWebSocket();
    fetchRequests();
    
    // Register service worker for push notifications
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').then(registration => {
            console.log('Service Worker registered:', registration);
        }).catch(error => {
            console.error('Service Worker registration failed:', error);
        });
    }
});

// Check if notifications are supported and permission status
function checkNotificationSupport() {
    if (!('Notification' in window)) {
        console.log('This browser does not support notifications');
        return;
    }
    
    if (Notification.permission === 'default') {
        document.getElementById('notificationBanner').style.display = 'flex';
    }
}

// Enable notifications
async function enableNotifications() {
    try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
            document.getElementById('notificationBanner').style.display = 'none';
            showToast('Notifications enabled!');
            
            // Subscribe to push notifications
            if ('serviceWorker' in navigator && 'PushManager' in window) {
                const registration = await navigator.serviceWorker.ready;
                const subscription = await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array('YOUR_VAPID_PUBLIC_KEY')
                });
                
                // Send subscription to server
                await fetch(`${API_URL}/api/subscribe`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(subscription)
                });
            }
        }
    } catch (error) {
        console.error('Failed to enable notifications:', error);
        showToast('Failed to enable notifications');
    }
}

// Connect to WebSocket
function connectWebSocket() {
    ws = new WebSocket(WS_URL);
    
    ws.onopen = () => {
        console.log('WebSocket connected');
        updateStatus(true);
    };
    
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        
        switch (data.type) {
            case 'connected':
                console.log('Connected with ID:', data.connectionId);
                break;
            case 'new_request':
                handleNewRequest(data.request);
                break;
            case 'request_updated':
                handleRequestUpdate(data.request);
                break;
        }
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        updateStatus(false);
    };
    
    ws.onclose = () => {
        console.log('WebSocket disconnected');
        updateStatus(false);
        // Reconnect after 3 seconds
        setTimeout(connectWebSocket, 3000);
    };
}

// Update connection status
function updateStatus(connected) {
    const indicator = document.getElementById('statusIndicator');
    const text = document.getElementById('statusText');
    
    if (connected) {
        indicator.className = 'status-indicator status-connected';
        text.textContent = 'Connected';
    } else {
        indicator.className = 'status-indicator status-disconnected';
        text.textContent = 'Disconnected';
    }
}

// Fetch existing requests
async function fetchRequests() {
    try {
        const response = await fetch(`${API_URL}/api/requests`);
        const data = await response.json();
        
        requests.clear();
        data.forEach(request => {
            requests.set(request.id, request);
        });
        
        renderRequests();
    } catch (error) {
        console.error('Failed to fetch requests:', error);
        showToast('Failed to fetch requests');
    }
}

// Handle new request
function handleNewRequest(request) {
    requests.set(request.id, request);
    renderRequests();
    
    // Show notification
    if (Notification.permission === 'granted') {
        new Notification('Claude Permission Request', {
            body: `Tool: ${request.tool}`,
            icon: '/icon-192.png',
            tag: request.id,
            requireInteraction: true
        });
    }
    
    // Play sound
    playNotificationSound();
}

// Handle request update
function handleRequestUpdate(request) {
    if (request.status !== 'pending') {
        requests.delete(request.id);
    } else {
        requests.set(request.id, request);
    }
    renderRequests();
}

// Render requests
function renderRequests() {
    const container = document.getElementById('requestList');
    
    if (requests.size === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>No pending requests</h3>
                <p>Permission requests from Claude will appear here</p>
            </div>
        `;
        return;
    }
    
    const requestsHtml = Array.from(requests.values())
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .map(request => `
            <div class="request-card" id="request-${request.id}">
                <div class="request-header">
                    <span class="tool-name">${escapeHtml(request.tool)}</span>
                    <span class="timestamp">${formatTimestamp(request.timestamp)}</span>
                </div>
                <div class="parameters">
                    <strong>Parameters:</strong><br>
                    ${escapeHtml(JSON.stringify(request.parameters, null, 2))}
                </div>
                <div class="actions">
                    <button class="btn btn-approve" onclick="respondToRequest('${request.id}', true)">
                        Approve
                    </button>
                    <button class="btn btn-deny" onclick="respondToRequest('${request.id}', false)">
                        Deny
                    </button>
                </div>
            </div>
        `).join('');
    
    container.innerHTML = requestsHtml;
}

// Respond to request
async function respondToRequest(requestId, approved) {
    try {
        const response = await fetch(`${API_URL}/api/requests/${requestId}/respond`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                approved,
                reason: approved ? 'Approved via web' : 'Denied via web'
            })
        });
        
        if (response.ok) {
            showToast(`Request ${approved ? 'approved' : 'denied'}`);
            requests.delete(requestId);
            renderRequests();
        } else {
            showToast('Failed to send response');
        }
    } catch (error) {
        console.error('Failed to respond:', error);
        showToast('Failed to send response');
    }
}

// Utility functions
function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function playNotificationSound() {
    // Simple beep using Web Audio API
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 800;
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.2);
}

function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
        .replace(/\-/g, '+')
        .replace(/_/g, '/');
    
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}