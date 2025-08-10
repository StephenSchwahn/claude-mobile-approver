#!/bin/bash

echo "Setting up Claude Mobile Approver..."

# Install backend dependencies
echo "Installing backend dependencies..."
cd backend
npm install
cd ..

# Setup React Native project
echo "Setting up React Native mobile app..."
cd mobile
npx react-native init ClaudeApprover --template react-native-template-typescript --skip-install
cp ../App.tsx ./ClaudeApprover/App.tsx
cp ../package.json ./ClaudeApprover/package.json
cd ClaudeApprover
npm install

# iOS specific setup
if [[ "$OSTYPE" == "darwin"* ]]; then
    echo "Setting up iOS dependencies..."
    cd ios
    pod install
    cd ..
fi

echo "Setup complete!"
echo ""
echo "Next steps:"
echo "1. Configure push notifications in your Apple/Google developer accounts"
echo "2. Copy backend/.env.example to backend/.env and fill in your credentials"
echo "3. Update API_URL in mobile/ClaudeApprover/App.tsx to your server URL"
echo "4. Configure Claude Code hooks to use claude-hook.py"
echo ""
echo "To run:"
echo "- Backend: cd backend && npm run dev"
echo "- Mobile: cd mobile/ClaudeApprover && npm run ios (or android)"