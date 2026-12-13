import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.jsx';
import './index.css';
import './styles/animations.css';
import { setupFetchCsrfInterceptor } from './api/csrf.js';

// Setup global fetch interceptor to attach X-CSRF-Token on state-changing requests
setupFetchCsrfInterceptor();

// Restore persisted dark/light theme preference (Tailwind class strategy)
if (typeof document !== 'undefined' && typeof localStorage !== 'undefined') {
  const savedTheme = localStorage.getItem('fh_theme');
  if (savedTheme === 'dark') {
    document.documentElement.classList.add('dark');
  }
}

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
