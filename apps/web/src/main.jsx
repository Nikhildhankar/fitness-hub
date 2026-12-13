import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.jsx';
import './index.css';
import './styles/animations.css';
import { setupFetchCsrfInterceptor } from './api/csrf.js';
import { initThemeListener } from './lib/theme.js';

// Setup global fetch interceptor to attach X-CSRF-Token on state-changing requests
setupFetchCsrfInterceptor();

// Restore persisted theme preference (light | dark | system default)
initThemeListener();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 60 * 1000
    }
  }
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
);
