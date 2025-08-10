import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';

interface Config {
  apiUrl: string;
  wsUrl: string;
}

const ConfigContext = createContext<{
  config: Config;
  updateConfig: (url: string) => Promise<void>;
  resetConfig: () => Promise<void>;
}>({
  config: { apiUrl: '', wsUrl: '' },
  updateConfig: async () => {},
  resetConfig: async () => {},
});

export const useConfig = () => useContext(ConfigContext);

export const ConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<Config>({
    apiUrl: 'http://localhost:3000',
    wsUrl: 'ws://localhost:8080',
  });

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    try {
      const savedUrl = await AsyncStorage.getItem('apiUrl');
      if (savedUrl) {
        setConfig({
          apiUrl: savedUrl,
          wsUrl: savedUrl.replace('http://', 'ws://').replace('https://', 'wss://') + ':8080',
        });
      }
    } catch (error) {
      console.error('Failed to load config:', error);
    }
  };

  const updateConfig = async (url: string) => {
    try {
      // Validate URL
      new URL(url);
      
      // Save to storage
      await AsyncStorage.setItem('apiUrl', url);
      
      // Update state
      setConfig({
        apiUrl: url,
        wsUrl: url.replace('http://', 'ws://').replace('https://', 'wss://') + ':8080',
      });
      
      Alert.alert('Success', 'Server URL updated');
    } catch (error) {
      Alert.alert('Error', 'Invalid URL');
    }
  };

  const resetConfig = async () => {
    await AsyncStorage.removeItem('apiUrl');
    setConfig({
      apiUrl: 'http://localhost:3000',
      wsUrl: 'ws://localhost:8080',
    });
  };

  return (
    <ConfigContext.Provider value={{ config, updateConfig, resetConfig }}>
      {children}
    </ConfigContext.Provider>
  );
};