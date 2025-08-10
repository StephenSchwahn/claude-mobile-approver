// Dynamic configuration for remote access
let CONFIG = {
    API_URL: '',
    WS_URL: ''
};

// Try to load remote config
async function loadConfig() {
    try {
        const response = await fetch('/remote-config.json');
        if (response.ok) {
            const remoteConfig = await response.json();
            CONFIG.API_URL = remoteConfig.api_url;
            CONFIG.WS_URL = remoteConfig.ws_url;
            console.log('Loaded remote configuration');
        }
    } catch (error) {
        // Fallback to auto-detection
    }
    
    // If no remote config, auto-detect
    if (!CONFIG.API_URL) {
        const isLocalhost = window.location.hostname === 'localhost' || 
                          window.location.hostname === '127.0.0.1';
        
        if (isLocalhost) {
            CONFIG.API_URL = 'http://localhost:3000';
            CONFIG.WS_URL = 'ws://localhost:8080';
        } else {
            // Use same host as the page
            const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
            const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            
            CONFIG.API_URL = `${protocol}//${window.location.host}`;
            CONFIG.WS_URL = `${wsProtocol}//${window.location.hostname}:8080`;
        }
    }
    
    return CONFIG;
}

// Export for use in other scripts
window.AppConfig = { loadConfig };