import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App'; // App 컴포넌트를 가져옵니다.

// index.html의 'root' 엘리먼트에 React 앱을 마운트(연결)합니다.
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);