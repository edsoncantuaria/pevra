import { mount } from 'svelte';
import './styles/tokens.css';
import './styles/base.css';
import './styles/controls.css';
import './styles/layout.css';
import './styles/board.css';
import './styles/landing.css';
import App from './App.svelte';

mount(App, { target: document.getElementById('app')! });
