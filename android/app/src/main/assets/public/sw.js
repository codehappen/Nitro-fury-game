/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "33fce8f5db0609852a33bb3923b5a485"
  }, {
    "url": "pwa-512x512.png",
    "revision": "decba5bfe16f002af05e79e1a07d8c34"
  }, {
    "url": "pwa-192x192.png",
    "revision": "23453fdecd6795b178e2c79f892f8108"
  }, {
    "url": "index.html",
    "revision": "a4024db64b7ae527a5e66a79e8fab75e"
  }, {
    "url": "icon.svg",
    "revision": "1b92d3bfef4d148f19db51185b7afe89"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "9ec52e17a64462a8f5b1923e3362605f"
  }, {
    "url": "src/assets/images/menu_hero_banner_1796196379728.jpg",
    "revision": "5d8de4c3a367660bcb0ad936e1b1551e"
  }, {
    "url": "src/assets/images/garage_showroom_bg_1796196379412.jpg",
    "revision": "14ed9fb7f9e45a298d048ef775417fcc"
  }, {
    "url": "src/assets/images/car_class_super_1796196380387.jpg",
    "revision": "69b9c0f092efe9c0820b73811b755a17"
  }, {
    "url": "src/assets/images/car_class_muscle_1796196381102.jpg",
    "revision": "1754691a1529942899f4b33beb4d66ab"
  }, {
    "url": "assets/index-C0EQgUH4.css",
    "revision": null
  }, {
    "url": "assets/index-BU6bAqdm.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "9ec52e17a64462a8f5b1923e3362605f"
  }, {
    "url": "icon.svg",
    "revision": "1b92d3bfef4d148f19db51185b7afe89"
  }, {
    "url": "pwa-192x192.png",
    "revision": "23453fdecd6795b178e2c79f892f8108"
  }, {
    "url": "pwa-512x512.png",
    "revision": "decba5bfe16f002af05e79e1a07d8c34"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "33fce8f5db0609852a33bb3923b5a485"
  }, {
    "url": "manifest.webmanifest",
    "revision": "41edb5c60a1faec3efbcddcf5aec8f22"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
