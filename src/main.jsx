import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { OrgRoleProvider } from './context/OrgRoleContext.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <OrgRoleProvider>
      <App />
    </OrgRoleProvider>
  </React.StrictMode>
);
