import React from 'react';
import ReactDOM from 'react-dom/client';
import ErrorBoundary from './src/lib/ErrorBoundary';
import Root from './src/root/Root';
import './src/styles/fonts.css';
import './src/styles/no-animations.css';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Could not find root element');

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <Root />
    </ErrorBoundary>
  </React.StrictMode>
);
