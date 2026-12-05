import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from './utils/api';
import { applyTheme } from './lib/theme';
import App from './App.tsx';
import './index.css';

applyTheme();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Lists refetch whenever a page opens (showing the cached copy meanwhile): several people edit the same records.
      staleTime: 0,
      // A 4xx won't change on retry (and a 401 has already sent the app to the login page); retry only server and network trouble.
      retry: (failures, error) =>
        failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
