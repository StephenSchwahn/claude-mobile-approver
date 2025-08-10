#!/usr/bin/env python3
"""
Enhanced Claude Code hook script with monitoring and control capabilities
"""

import json
import sys
import os
import requests
import threading
import time
from datetime import datetime
from queue import Queue

# Configuration
API_URL = os.environ.get('CLAUDE_APPROVER_API', 'http://localhost:3000')
TIMEOUT = 30  # seconds
MONITOR_MODE = os.environ.get('CLAUDE_MONITOR_MODE', 'true').lower() == 'true'

# Global state for monitoring
action_queue = Queue()
current_action_id = None

class ClaudeMonitor:
    def __init__(self):
        self.session_id = self.generate_session_id()
        self.is_cancelled = False
        
    def generate_session_id(self):
        """Generate a unique session ID for this Claude instance"""
        return f"claude_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{os.getpid()}"
    
    def send_action(self, action_type, data):
        """Send an action to the monitoring API"""
        try:
            requests.post(
                f"{API_URL}/api/monitor/action",
                json={
                    "session_id": self.session_id,
                    "action_type": action_type,
                    "data": data,
                    "timestamp": datetime.now().isoformat()
                },
                timeout=2  # Quick timeout for monitoring
            )
        except:
            pass  # Don't block on monitoring failures
    
    def check_for_interruption(self):
        """Check if there's an interruption command from the user"""
        try:
            response = requests.get(
                f"{API_URL}/api/monitor/session/{self.session_id}/status",
                timeout=1
            )
            if response.status_code == 200:
                data = response.json()
                if data.get('interrupted'):
                    self.is_cancelled = True
                    return data.get('message', 'Operation cancelled by user')
        except:
            pass
        return None

monitor = ClaudeMonitor()

def main():
    global current_action_id
    
    # Read the hook input from stdin
    try:
        hook_data = json.load(sys.stdin)
    except json.JSONDecodeError:
        print("Error: Invalid JSON input", file=sys.stderr)
        sys.exit(1)
    
    # Extract relevant information
    hook_type = hook_data.get('type', '')
    tool_name = hook_data.get('tool', {}).get('name', '')
    parameters = hook_data.get('tool', {}).get('parameters', {})
    
    # Generate action ID
    current_action_id = f"{monitor.session_id}_{int(time.time() * 1000)}"
    
    # Send monitoring update
    if MONITOR_MODE:
        monitor.send_action('tool_call', {
            'action_id': current_action_id,
            'tool': tool_name,
            'parameters': parameters,
            'hook_type': hook_type
        })
    
    # Check for interruption
    interruption = monitor.check_for_interruption()
    if interruption:
        print(json.dumps({
            "allow": False,
            "message": interruption
        }))
        sys.exit(0)
    
    # Tools that always require approval
    tools_requiring_approval = [
        'Bash',
        'Write',
        'Edit',
        'MultiEdit',
        'Delete',
        'git',
    ]
    
    # Tools to monitor but not block
    tools_to_monitor = [
        'Read',
        'Grep',
        'Search',
        'WebFetch'
    ]
    
    should_request_approval = any(tool in tool_name for tool in tools_requiring_approval)
    should_monitor = any(tool in tool_name for tool in tools_to_monitor)
    
    # If just monitoring, allow but track
    if should_monitor and not should_request_approval:
        if MONITOR_MODE:
            monitor.send_action('auto_approved', {
                'action_id': current_action_id,
                'tool': tool_name
            })
        print(json.dumps({"allow": True}))
        sys.exit(0)
    
    if not should_request_approval:
        print(json.dumps({"allow": True}))
        sys.exit(0)
    
    # Prepare the request for approval
    approval_request = {
        "action_id": current_action_id,
        "session_id": monitor.session_id,
        "tool": tool_name,
        "parameters": parameters,
        "context": {
            "timestamp": datetime.now().isoformat(),
            "hook_type": hook_type,
            "working_directory": os.getcwd(),
            "monitor_mode": MONITOR_MODE
        }
    }
    
    try:
        # Send request to approval API
        response = requests.post(
            f"{API_URL}/api/permission-request",
            json=approval_request,
            timeout=TIMEOUT
        )
        
        if response.status_code == 200:
            result = response.json()
            if result.get('approved'):
                # Check for corrections
                corrections = result.get('corrections')
                if corrections:
                    # Apply corrections by modifying the response
                    print(json.dumps({
                        "allow": True,
                        "corrections": corrections,
                        "message": "Approved with corrections"
                    }))
                else:
                    print(json.dumps({"allow": True}))
            else:
                reason = result.get('reason', 'Permission denied')
                alternative = result.get('alternative')
                
                message = reason
                if alternative:
                    message += f"\nSuggested alternative: {alternative}"
                
                print(json.dumps({
                    "allow": False,
                    "message": message
                }))
        else:
            print(json.dumps({
                "allow": False,
                "message": f"Approval request failed: {response.status_code}"
            }))
            
    except requests.exceptions.Timeout:
        print(json.dumps({
            "allow": False,
            "message": "Approval request timed out"
        }))
    except Exception as e:
        print(json.dumps({
            "allow": False,
            "message": f"Error: {str(e)}"
        }))
    
    sys.exit(0)

if __name__ == "__main__":
    main()