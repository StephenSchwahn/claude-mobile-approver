import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import PushNotification from 'react-native-push-notification';

const API_URL = 'http://localhost:3000'; // Change to your server URL
const WS_URL = 'ws://localhost:8080';

interface PermissionRequest {
  id: string;
  tool: string;
  parameters: any;
  context: any;
  timestamp: string;
  status: string;
}

export default function App() {
  const [requests, setRequests] = useState<PermissionRequest[]>([]);
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    // Configure push notifications
    PushNotification.configure({
      onNotification: function (notification) {
        console.log('NOTIFICATION:', notification);
        fetchRequests();
      },
      requestPermissions: true,
    });

    // Connect to WebSocket
    connectWebSocket();

    // Initial fetch
    fetchRequests();

    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, []);

  const connectWebSocket = () => {
    const websocket = new WebSocket(WS_URL);
    
    websocket.onopen = () => {
      console.log('WebSocket connected');
    };
    
    websocket.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.type === 'new_request' || data.type === 'request_updated') {
        fetchRequests();
      }
    };
    
    websocket.onerror = (e) => {
      console.error('WebSocket error:', e);
    };
    
    websocket.onclose = () => {
      console.log('WebSocket disconnected, reconnecting...');
      setTimeout(connectWebSocket, 3000);
    };
    
    setWs(websocket);
  };

  const fetchRequests = async () => {
    try {
      const response = await fetch(`${API_URL}/api/requests`);
      const data = await response.json();
      setRequests(data);
    } catch (error) {
      console.error('Failed to fetch requests:', error);
    }
  };

  const handleResponse = async (requestId: string, approved: boolean) => {
    try {
      const response = await fetch(
        `${API_URL}/api/requests/${requestId}/respond`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            approved,
            reason: approved ? 'Approved via mobile' : 'Denied via mobile',
          }),
        }
      );

      if (response.ok) {
        Alert.alert(
          'Success',
          `Request ${approved ? 'approved' : 'denied'}`
        );
        fetchRequests();
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to send response');
    }
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchRequests().then(() => setRefreshing(false));
  }, []);

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Claude Permission Requests</Text>
      </View>
      
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {requests.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No pending requests</Text>
          </View>
        ) : (
          requests.map((request) => (
            <View key={request.id} style={styles.requestCard}>
              <View style={styles.requestHeader}>
                <Text style={styles.toolName}>{request.tool}</Text>
                <Text style={styles.timestamp}>
                  {formatTimestamp(request.timestamp)}
                </Text>
              </View>
              
              <View style={styles.parametersContainer}>
                <Text style={styles.parametersTitle}>Parameters:</Text>
                <Text style={styles.parameters}>
                  {JSON.stringify(request.parameters, null, 2)}
                </Text>
              </View>
              
              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.button, styles.approveButton]}
                  onPress={() => handleResponse(request.id, true)}
                >
                  <Text style={styles.buttonText}>Approve</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.button, styles.denyButton]}
                  onPress={() => handleResponse(request.id, false)}
                >
                  <Text style={styles.buttonText}>Deny</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#2196F3',
    padding: 20,
    paddingTop: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    textAlign: 'center',
  },
  scrollView: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 50,
  },
  emptyText: {
    fontSize: 18,
    color: '#666',
  },
  requestCard: {
    backgroundColor: 'white',
    margin: 10,
    padding: 15,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  toolName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  timestamp: {
    fontSize: 14,
    color: '#666',
  },
  parametersContainer: {
    marginBottom: 15,
  },
  parametersTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 5,
  },
  parameters: {
    fontSize: 12,
    color: '#444',
    backgroundColor: '#f0f0f0',
    padding: 10,
    borderRadius: 5,
    fontFamily: 'monospace',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  button: {
    flex: 1,
    padding: 12,
    borderRadius: 5,
    marginHorizontal: 5,
  },
  approveButton: {
    backgroundColor: '#4CAF50',
  },
  denyButton: {
    backgroundColor: '#f44336',
  },
  buttonText: {
    color: 'white',
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 16,
  },
});