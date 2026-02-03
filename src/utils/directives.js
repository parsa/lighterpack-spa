import { bus } from '../bus';

export function registerDirectives(app) {
  app.directive('select-on-focus', {
    mounted(el) {
      el.addEventListener('focus', () => {
        if (typeof el.select === 'function') {
          el.select();
        }
      });
    },
  });

  app.directive('focus-on-create', {
    mounted(el, binding) {
      // If used as v-focus-on-create (no binding), focus.
      // If used as v-focus-on-create="someCondition", focus when truthy.
      const shouldFocus = typeof binding.value === 'undefined' ? true : !!binding.value;
      if (shouldFocus) {
        el.focus();
      }
    },
  });

  app.directive('focus-on-bus', {
    mounted(el, binding) {
      const eventName = binding.value;
      if (!eventName) return;

      const handler = () => el.focus();
      el.__lpFocusOnBus = { eventName, handler };
      bus.on(eventName, handler);
    },
    beforeUnmount(el) {
      if (el.__lpFocusOnBus) {
        bus.off(el.__lpFocusOnBus.eventName, el.__lpFocusOnBus.handler);
        delete el.__lpFocusOnBus;
      }
    },
  });

  app.directive('select-on-bus', {
    mounted(el, binding) {
      const eventName = binding.value;
      if (!eventName) return;

      const handler = () => {
        if (typeof el.select === 'function') {
          el.select();
        }
      };
      el.__lpSelectOnBus = { eventName, handler };
      bus.on(eventName, handler);
    },
    beforeUnmount(el) {
      if (el.__lpSelectOnBus) {
        bus.off(el.__lpSelectOnBus.eventName, el.__lpSelectOnBus.handler);
        delete el.__lpSelectOnBus;
      }
    },
  });

  app.directive('empty-if-zero', {
    mounted(el) {
      el.addEventListener('focus', () => {
        if (el.value === '0' || el.value === '0.00') {
          el.dataset.originalValue = el.value;
          el.value = '';
        }
      });

      el.addEventListener('blur', () => {
        if (el.value === '') {
          el.value = el.dataset.originalValue || '0';
        }
      });
    },
  });

  app.directive('click-outside', {
    mounted(el, binding) {
      const handler = (evt) => {
        if (el.contains(evt.target)) {
          return;
        }
        if (binding && typeof binding.value === 'function') {
          binding.value();
        }
      };

      el.__lpClickOutside = handler;
      window.addEventListener('click', handler);
    },
    beforeUnmount(el) {
      if (el.__lpClickOutside) {
        window.removeEventListener('click', el.__lpClickOutside);
        delete el.__lpClickOutside;
      }
    },
  });
}

