#!/usr/bin/env python3
"""
Claude Code hook script for intercepting permission requests
Place this in your Claude hooks configuration
"""

import json
import sys
import os
import requests
from datetime import datetime

# Configuration
API_URL = os.environ.get('CLAUDE_APPROVER_API', 'http://localhost:3000')
TIMEOUT = 30  # seconds

def main():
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
    
    # Only intercept specific tools that need approval
    tools_requiring_approval = [
        'Bash',
        'Write',
        'Edit',
        'MultiEdit',
        'Delete',
        'git',  # Any git operations
    ]
    
    should_intercept = any(tool in tool_name for tool in tools_requiring_approval)
    
    if not should_intercept:
        # Allow the operation to proceed
        print(json.dumps({"allow": True}))
        sys.exit(0)
    
    # Prepare the request for approval
    approval_request = {
        "tool": tool_name,
        "parameters": parameters,
        "context": {
            "timestamp": datetime.now().isoformat(),
            "hook_type": hook_type,
            "working_directory": os.getcwd()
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
                print(json.dumps({"allow": True}))
            else:
                print(json.dumps({
                    "allow": False,
                    "message": "Permission denied by mobile approver"
                }))
        else:
            # If approval times out or fails, deny by default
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