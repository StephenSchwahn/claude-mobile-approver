# Claude Mobile Approver

A real-time permission approval and monitoring system for Claude Code. Get instant notifications on your phone or browser when Claude requests permissions, monitor its actions live, and even interrupt or correct operations on the fly.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)
![Platform](https://img.shields.io/badge/platform-iOS%20%7C%20Android%20%7C%20Web-lightgrey)

## Features

- 🔔 **Real-time Notifications** - Get instant push notifications on mobile and desktop
- 📱 **Multi-Platform** - Native iOS/Android apps + Progressive Web App
- 👀 **Live Monitoring** - Watch Claude's actions in real-time
- 🛑 **Interrupt Control** - Stop Claude mid-operation if something goes wrong
- ✏️ **Correction System** - Send corrections and alternative approaches on the fly
- 🔒 **Secure** - All communications encrypted, no data stored permanently
- 🌐 **Remote Access** - Works from anywhere, not just localhost

## Quick Start

### Prerequisites

- Node.js 18+
- npm or yarn
- (Optional) React Native development environment for mobile apps

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/claude-mobile-approver.git
cd claude-mobile-approver
```

2. Install backend dependencies:
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your push notification credentials (optional)
```

3. Start the server:
```bash
npm run dev
```

4. Access the web interface:
- Approver: `http://localhost:3000`
- Monitor: `http://localhost:3000/monitor.html`

### Claude Code Configuration

Add the hook script to your Claude Code configuration:

```bash
# Set the API URL
export CLAUDE_APPROVER_API=http://localhost:3000

# Use the monitoring hook
python /path/to/claude-mobile-approver/claude-hook-monitor.py
```

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Claude    │────▶│   Backend   │◀────│   Mobile    │
│    Code     │     │   Server    │     │  /Web App   │
└─────────────┘     └─────────────┘     └─────────────┘
       │                    │                    │
       │                    ▼                    │
       │            ┌─────────────┐              │
       └───────────▶│   Monitor   │◀─────────────┘
                    │  Dashboard  │
                    └─────────────┘
```

## Components

### Backend Server (`/backend`)
- Express.js API server
- WebSocket for real-time updates
- Push notification support for all platforms
- Session management and monitoring

### Web Interface (`/web`)
- Progressive Web App
- Real-time approval interface
- Live monitoring dashboard
- Browser push notifications

### Mobile Apps (`/mobile`)
- React Native cross-platform app
- Native push notifications
- QR code configuration
- Background notification handling

### Claude Hook (`/claude-hook-monitor.py`)
- Intercepts Claude's tool calls
- Sends approval requests
- Handles interruptions and corrections
- Tracks session activity

## Remote Access

### Option 1: ngrok (Quick Testing)

```bash
./setup-remote.sh
```

This will:
- Start the backend server
- Create a secure tunnel with ngrok
- Display a public URL and QR code
- Auto-configure the web app

### Option 2: Deploy to Your Server

1. **Basic VPS Setup**:
```bash
# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Clone and setup
git clone https://github.com/yourusername/claude-mobile-approver.git
cd claude-mobile-approver/backend
npm install

# Use PM2 for process management
npm install -g pm2
pm2 start index.js --name claude-approver
```

2. **Nginx Configuration**:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
    }

    location /ws {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

3. **SSL with Let's Encrypt**:
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### Option 3: Cloud Platforms

The app can be deployed to various cloud platforms:

- **Heroku**: Add a `Procfile` with `web: node backend/index.js`
- **Railway**: Connect GitHub repo, auto-deploys
- **Render**: Similar to Railway with free tier
- **Google Cloud Run**: Containerize with Dockerfile
- **AWS**: Use Elastic Beanstalk, ECS, or EC2

## Push Notifications Setup

### iOS (Apple Push Notifications)
1. Create an Apple Developer account
2. Generate an APNs Auth Key
3. Add to `.env`:
   ```
   APN_KEY_PATH=./AuthKey.p8
   APN_KEY_ID=your_key_id
   APN_TEAM_ID=your_team_id
   ```

### Android (Firebase Cloud Messaging)
1. Create a Firebase project
2. Get your FCM credentials
3. Add to `.env`:
   ```
   FCM_ID=your_project_id
   ```

### Web Push
1. Generate VAPID keys:
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Add to `.env`:
   ```
   VAPID_PUBLIC_KEY=your_public_key
   VAPID_PRIVATE_KEY=your_private_key
   ```

## Security Considerations

- **Authentication**: Consider adding authentication for production use
- **HTTPS**: Always use HTTPS in production
- **API Keys**: Keep your push notification credentials secure
- **Network**: Use VPN or secure tunnels for sensitive operations

## Contributing

Contributions are welcome! Please read our [Contributing Guide](CONTRIBUTING.md) for details.

### Development Setup

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Built for use with [Claude Code](https://claude.ai/code)
- Inspired by the need for better control over AI agent operations
- Thanks to all contributors and testers

## Support

- Create an issue for bug reports or feature requests
- Join our discussions for questions and ideas
- Check the wiki for additional documentation