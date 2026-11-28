import React from 'react';
import { ChurchProvider } from '../src/lib/church-context';
import { AppProvider } from '../src/lib/AppProvider';
import { AppRoutesEnhanced } from './AppRoutesEnhanced';
import { GlobalLoadingOverlay } from './shared/GlobalLoadingOverlay';
import '../src/styles/app.css';

export default function App() {
  return (
    <ChurchProvider churchId={null}>
      <AppProvider>
        <AppRoutesEnhanced />
        <GlobalLoadingOverlay />
      </AppProvider>
    </ChurchProvider>
  );
}
