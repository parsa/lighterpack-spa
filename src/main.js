import { createApp } from 'vue';

import App from './App.vue';
import router from './router';
import store from './store/store';
import { registerDirectives } from './utils/directives';

import './css/lighterpack.scss';

// Some dependencies (e.g. dragula) expect Node's `global` symbol.
// Provide a safe browser shim.
if (typeof globalThis.global === 'undefined') {
  globalThis.global = globalThis;
}

const app = createApp(App);

registerDirectives(app);

app.use(store);
app.use(router);

store
  .dispatch('init')
  .catch(() => {
    // If localStorage is corrupted or inaccessible, fall back to a fresh library.
    store.commit('resetLocalLibrary');
  })
  .finally(() => {
    router.isReady().then(() => {
      app.mount('#lp');
    });
  });
