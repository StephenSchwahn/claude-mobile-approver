import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { useConfig } from './RemoteConfig';
import QRCodeScanner from 'react-native-qrcode-scanner';

export default function Settings() {
  const { config, updateConfig, resetConfig } = useConfig();
  const [url, setUrl] = useState(config.apiUrl);
  const [showQRScanner, setShowQRScanner] = useState(false);

  const handleSave = () => {
    updateConfig(url);
  };

  const handleQRScan = (e: any) => {
    setShowQRScanner(false);
    try {
      const data = JSON.parse(e.data);
      if (data.api_url) {
        setUrl(data.api_url);
        updateConfig(data.api_url);
      }
    } catch (error) {
      Alert.alert('Error', 'Invalid QR code');
    }
  };

  if (showQRScanner) {
    return (
      <QRCodeScanner
        onRead={handleQRScan}
        topContent={
          <Text style={styles.centerText}>
            Scan the QR code from your setup script
          </Text>
        }
        bottomContent={
          <TouchableOpacity
            style={styles.buttonTouchable}
            onPress={() => setShowQRScanner(false)}
          >
            <Text style={styles.buttonText}>Cancel</Text>
          </TouchableOpacity>
        }
      />
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Server Configuration</Text>
        
        <Text style={styles.label}>API Server URL</Text>
        <TextInput
          style={styles.input}
          value={url}
          onChangeText={setUrl}
          placeholder="https://your-server.com"
          autoCapitalize="none"
          autoCorrect={false}
        />
        
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={handleSave}
          >
            <Text style={styles.buttonText}>Save</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.button, styles.secondaryButton]}
            onPress={() => setShowQRScanner(true)}
          >
            <Text style={styles.buttonText}>Scan QR</Text>
          </TouchableOpacity>
        </View>
        
        <TouchableOpacity
          style={[styles.button, styles.dangerButton]}
          onPress={() => {
            Alert.alert(
              'Reset Configuration',
              'This will reset to localhost. Continue?',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Reset', onPress: resetConfig, style: 'destructive' },
              ]
            );
          }}
        >
          <Text style={styles.buttonText}>Reset to Default</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Current Configuration</Text>
        <Text style={styles.configText}>API: {config.apiUrl}</Text>
        <Text style={styles.configText}>WebSocket: {config.wsUrl}</Text>
      </View>
      
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Remote Access Setup</Text>
        <Text style={styles.helpText}>
          To access from outside your local network:
        </Text>
        <Text style={styles.helpText}>
          1. Run ./setup-remote.sh on your server
        </Text>
        <Text style={styles.helpText}>
          2. Copy the public URL or scan the QR code
        </Text>
        <Text style={styles.helpText}>
          3. Save the URL in settings above
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  section: {
    backgroundColor: 'white',
    margin: 10,
    padding: 15,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 5,
    padding: 10,
    fontSize: 16,
    marginBottom: 15,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  button: {
    flex: 1,
    padding: 12,
    borderRadius: 5,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#2196F3',
  },
  secondaryButton: {
    backgroundColor: '#FF9800',
  },
  dangerButton: {
    backgroundColor: '#f44336',
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  configText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
    fontFamily: 'monospace',
  },
  helpText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  centerText: {
    flex: 1,
    fontSize: 18,
    padding: 32,
    color: '#777',
  },
  buttonTouchable: {
    padding: 16,
  },
});