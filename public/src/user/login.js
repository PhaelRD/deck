// src/user/login.js
import { auth } from '../firebase_config.js';

// Elementos dos botões deslizantes
const loginToggle = document.getElementById('loginToggle');
const registerToggle = document.getElementById('registerToggle');
const sliderButton = document.getElementById('sliderButton');

// Formulários
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');

// Inputs e Botões de Login
const loginEmailInput = document.getElementById('loginEmailInput');
const loginPasswordInput = document.getElementById('loginPasswordInput');
const loginButton = document.getElementById('loginButton');

// Inputs e Botões de Registro
const registerEmailInput = document.getElementById('registerEmailInput');
const registerPasswordInput = document.getElementById('registerPasswordInput');
const confirmPasswordInput = document.getElementById('confirmPasswordInput');
const registerButton = document.getElementById('registerButton');

// Mensagem de erro
const errorMessage = document.getElementById('errorMessage');


// Redireciona se o usuário já estiver logado
auth.onAuthStateChanged(user => {
    if (user) {
        window.location.href = 'index.html';
    }
});

// --- Lógica dos Botões Deslizantes ---
loginToggle.addEventListener('click', () => {
    sliderButton.style.left = '0%';
    loginToggle.classList.add('active');
    registerToggle.classList.remove('active');
    loginForm.style.display = 'flex';
    registerForm.style.display = 'none';
    errorMessage.textContent = "";
});

registerToggle.addEventListener('click', () => {
    sliderButton.style.left = '50%';
    registerToggle.classList.add('active');
    loginToggle.classList.remove('active');
    registerForm.style.display = 'flex';
    loginForm.style.display = 'none';
    errorMessage.textContent = "";
});


// --- Função de Login ---
loginButton.addEventListener('click', () => {
    const email = loginEmailInput.value;
    const password = loginPasswordInput.value;

    auth.signInWithEmailAndPassword(email, password)
        .then((userCredential) => {
            // Login bem-sucedido, será redirecionado pelo onAuthStateChanged
        })
        .catch((error) => {
            errorMessage.textContent = "E-mail ou senha inválidos.";
        });
});


// --- Função de Registro ---
registerButton.addEventListener('click', () => {
    const email = registerEmailInput.value;
    const password = registerPasswordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (password.length < 6) {
        errorMessage.textContent = "A senha deve ter pelo menos 6 caracteres.";
        return;
    }

    if (password !== confirmPassword) {
        errorMessage.textContent = "As senhas não coincidem.";
        return;
    }

    auth.createUserWithEmailAndPassword(email, password)
        .then((userCredential) => {
            // Registro bem-sucedido, será redirecionado
            errorMessage.textContent = "";
        })
        .catch((error) => {
            if (error.code === 'auth/email-already-in-use') {
                errorMessage.textContent = "Este e-mail já está em uso.";
            } else {
                errorMessage.textContent = "Erro ao registrar. Tente novamente.";
            }
        });
});