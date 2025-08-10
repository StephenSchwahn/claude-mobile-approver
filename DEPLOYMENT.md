# Deployment Guide

This guide covers various deployment options for Claude Mobile Approver.

## Table of Contents
- [Local Development](#local-development)
- [Remote Access with ngrok](#remote-access-with-ngrok)
- [VPS Deployment](#vps-deployment)
- [Cloud Platform Deployment](#cloud-platform-deployment)
- [Docker Deployment](#docker-deployment)
- [Security Best Practices](#security-best-practices)

## Local Development

For local development and testing:

```bash
cd backend
npm install
npm run dev
```

Access at:
- Web App: http://localhost:3000
- Monitor: http://localhost:3000/monitor.html
- WebSocket: ws://localhost:8080

## Remote Access with ngrok

For quick testing with remote access:

```bash
./setup-remote.sh
```

This provides a temporary public URL for testing. Not recommended for production.

## VPS Deployment

### 1. Server Requirements
- Ubuntu 20.04+ or similar
- Node.js 18+
- nginx
- SSL certificate (Let's Encrypt recommended)
- PM2 for process management

### 2. Basic Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install nginx
sudo apt install nginx -y

# Install PM2
sudo npm install -g pm2

# Clone repository
git clone https://github.com/yourusername/claude-mobile-approver.git
cd claude-mobile-approver
```

### 3. Application Setup

```bash
cd backend
npm install --production

# Copy and configure environment
cp .env.example .env
nano .env  # Add your configuration

# Start with PM2
pm2 start index.js --name claude-approver
pm2 save
pm2 startup
```

### 4. Nginx Configuration

Create `/etc/nginx/sites-available/claude-approver`:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL configuration
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Main application
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket
    location /ws {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/claude-approver /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 5. SSL Setup

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

## Cloud Platform Deployment

### Heroku

1. Create `Procfile`:
```
web: node backend/index.js
```

2. Deploy:
```bash
heroku create your-app-name
git push heroku main
heroku config:set NODE_ENV=production
```

### Railway

1. Connect GitHub repository
2. Add environment variables in dashboard
3. Deploy automatically on push

### Google Cloud Run

1. Create `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --production
COPY backend/ .
COPY web/ ./web/
EXPOSE 3000 8080
CMD ["node", "index.js"]
```

2. Deploy:
```bash
gcloud builds submit --tag gcr.io/PROJECT_ID/claude-approver
gcloud run deploy --image gcr.io/PROJECT_ID/claude-approver --platform managed
```

## Docker Deployment

### Development

```bash
docker build -t claude-approver .
docker run -p 3000:3000 -p 8080:8080 --env-file backend/.env claude-approver
```

### Production with Docker Compose

```yaml
version: '3.8'
services:
  app:
    build: .
    restart: unless-stopped
    ports:
      - "3000:3000"
      - "8080:8080"
    environment:
      - NODE_ENV=production
    env_file:
      - ./backend/.env
    volumes:
      - ./backend/.env:/app/.env:ro
    
  nginx:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/conf.d:/etc/nginx/conf.d:ro
      - ./certbot/conf:/etc/letsencrypt:ro
      - ./certbot/www:/var/www/certbot:ro
    depends_on:
      - app
```

## Security Best Practices

### 1. Environment Variables
- Never commit `.env` files
- Use strong, unique values for all keys
- Rotate credentials regularly

### 2. Network Security
- Always use HTTPS in production
- Configure firewall rules
- Use VPN for sensitive operations

### 3. Authentication
Consider adding authentication:
```javascript
// Example middleware
const authenticate = (req, res, next) => {
  const token = req.headers.authorization;
  if (!isValidToken(token)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};
```

### 4. Rate Limiting
Add rate limiting to prevent abuse:
```javascript
const rateLimit = require('express-rate-limit');
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);
```

### 5. Monitoring
- Set up logging with winston or similar
- Monitor server health
- Set up alerts for errors

## Troubleshooting

### WebSocket Connection Issues
- Ensure nginx is properly configured for WebSocket
- Check firewall rules for port 8080
- Verify SSL certificates include WebSocket endpoints

### Push Notification Issues
- Verify credentials in `.env`
- Check device tokens are valid
- Ensure proper certificates for iOS

### Performance Issues
- Enable Node.js clustering
- Use Redis for session storage
- Implement caching strategies

## Updating

To update your deployment:

```bash
cd claude-mobile-approver
git pull
cd backend
npm install
pm2 restart claude-approver
```

For Docker:
```bash
docker-compose pull
docker-compose up -d
```