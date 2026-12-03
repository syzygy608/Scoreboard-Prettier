import { mount } from 'svelte';
import App from './App.svelte';
import { ui } from './styles';

document.body.classList.add(...ui.body.class.split(' '));
mount(App, { target: document.getElementById('app')! });
