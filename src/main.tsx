import { render } from 'preact';
import { App } from './app';
import './styles/base.css';

render(<App />, document.getElementById('app')!);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch((error) => console.error('Offline setup failed', error));
}
