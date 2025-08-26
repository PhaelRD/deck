// src/firebase_config.js

// ATENÇÃO: Cole aqui o objeto de configuração que você copiou do site do Firebase!
const firebaseConfig = {
  apiKey: "AIzaSyAkEVDHtmZNOsxdTnFAFRZcbAggDaYbVX0",
  authDomain: "deck-62d18.firebaseapp.com",
  projectId: "deck-62d18",
  storageBucket: "deck-62d18.firebasestorage.app",
  messagingSenderId: "187014102174",
  appId: "1:187014102174:web:e6676e5eae3beef1824f8f",
  measurementId: "G-ZQYJLNDHX9"
};


// Inicializa o Firebase
firebase.initializeApp(firebaseConfig);

// Exporta os serviços que vamos usar em outras partes do código
export const auth = firebase.auth();
export const db = firebase.firestore();