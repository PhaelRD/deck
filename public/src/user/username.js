// src/user/username.js
import { auth } from '../firebase_config.js';
import { PlayerData } from './player_data.js';

const usernameInput = document.getElementById('usernameInput');
const saveUsernameButton = document.getElementById('saveUsernameButton');
const errorMessage = document.getElementById('errorMessage');

auth.onAuthStateChanged(async (user) => {
    if (!user) {
        // Se não estiver logado, volta para a tela de login
        window.location.href = 'login.html';
    }
});

saveUsernameButton.addEventListener('click', async () => {
    const username = usernameInput.value.trim();
    
    // Validações básicas
    if (username.length < 3 || username.length > 15) {
        errorMessage.textContent = "O nome deve ter entre 3 e 15 caracteres.";
        return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        errorMessage.textContent = "Use apenas letras, números e underline (_).";
        return;
    }

    // Verifica se o nome de usuário já existe
    const exists = await PlayerData.usernameExists(username);
    if (exists) {
        errorMessage.textContent = "Este nome de usuário já está em uso.";
        return;
    }

    // Salva o nome de usuário
    const playerData = new PlayerData();
    await playerData.load();
    playerData.username = username;
    await playerData.save();
    
    // Redireciona para o menu principal
    window.location.href = 'index.html';
});