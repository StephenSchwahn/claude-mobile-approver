#!/bin/bash

echo "Setting up Claude Mobile Approver for remote access..."

# Check if ngrok is installed
if ! command -v ngrok &> /dev/null; then
    echo "ngrok is required for secure remote access."
    echo "Please install ngrok:"
    echo "  macOS: brew install ngrok"
    echo "  Linux: snap install ngrok"
    echo "  Or download from: https://ngrok.com/download"
    exit 1
fi

# Function to start the backend with ngrok
start_with_ngrok() {
    echo "Starting backend server..."
    cd backend
    npm run dev &
    BACKEND_PID=$!
    
    sleep 3
    
    echo "Starting ngrok tunnel..."
    ngrok http 3000 --log=stdout > ngrok.log &
    NGROK_PID=$!
    
    sleep 5
    
    # Extract ngrok URL
    NGROK_URL=$(curl -s http://localhost:4040/api/tunnels | grep -o '"public_url":"https://[^"]*' | cut -d'"' -f4 | head -1)
    
    if [ -z "$NGROK_URL" ]; then
        echo "Failed to get ngrok URL"
        kill $BACKEND_PID $NGROK_PID
        exit 1
    fi
    
    echo ""
    echo "========================================="
    echo "🚀 Remote Access Enabled!"
    echo "========================================="
    echo ""
    echo "Public URL: $NGROK_URL"
    echo ""
    echo "Access from anywhere:"
    echo "  Web App: $NGROK_URL"
    echo "  Monitor: $NGROK_URL/monitor.html"
    echo ""
    echo "Configure Claude hook with:"
    echo "  export CLAUDE_APPROVER_API=$NGROK_URL"
    echo ""
    echo "Mobile app configuration:"
    echo "  Update API_URL in App.tsx to: $NGROK_URL"
    echo ""
    echo "Press Ctrl+C to stop"
    echo "========================================="
    
    # Create config file with URL
    echo "{
  \"api_url\": \"$NGROK_URL\",
  \"ws_url\": \"${NGROK_URL/https/wss}:8080\"
}" > backend/web/remote-config.json
    
    # Generate QR code for mobile app
    if command -v qrencode &> /dev/null; then
        echo ""
        echo "QR Code for mobile app configuration:"
        qrencode -t UTF8 "{\"api_url\":\"$NGROK_URL\"}"
    fi
    
    # Wait for interrupt
    trap cleanup INT
    wait
}

cleanup() {
    echo "Shutting down..."
    kill $BACKEND_PID $NGROK_PID 2>/dev/null
    rm -f ngrok.log remote-config.json
    exit 0
}

# Check for existing .env file
if [ ! -f backend/.env ]; then
    echo "Creating .env file from template..."
    cp backend/.env.example backend/.env
    echo "Please edit backend/.env with your credentials"
    echo "Then run this script again"
    exit 1
fi

# Install dependencies if needed
if [ ! -d backend/node_modules ]; then
    echo "Installing backend dependencies..."
    cd backend
    npm install
    cd ..
fi

# Start with ngrok
start_with_ngrok