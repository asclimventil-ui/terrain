/* Notifications AS CLIMVENTIL Terrain : reçues même quand l'appli est fermée */
importScripts('https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: 'AIzaSyCebKtCh2H1MCJZDP07YeK42jdep4kokUE',
  authDomain: 'as-climventil-terrain.firebaseapp.com',
  projectId: 'as-climventil-terrain',
  storageBucket: 'as-climventil-terrain.firebasestorage.app',
  messagingSenderId: '1004440953567',
  appId: '1:1004440953567:web:1f4af3cd9c540c7a5fff6a',
});
firebase.messaging();
