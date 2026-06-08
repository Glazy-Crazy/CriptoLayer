document.addEventListener('DOMContentLoaded', () => {
  // Elementos do DOM - Navegação
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  // Elementos do DOM - Login
  const loginForm = document.getElementById('login-form');
  const loginUsernameInput = document.getElementById('login-username');
  const loginPasswordInput = document.getElementById('login-password');
  const loginFeedback = document.getElementById('login-feedback');

  // Elementos do DOM - Cadastro
  const registerForm = document.getElementById('register-form');
  const registerUsernameInput = document.getElementById('register-username');
  const registerPasswordInput = document.getElementById('register-password');
  const registerFeedback = document.getElementById('register-feedback');
  const passwordStrengthBar = document.getElementById('password-strength-bar');
  const passwordStrengthText = document.getElementById('password-strength-text');

  // Elementos do DOM - Depurador
  const debugPasswordInput = document.getElementById('debug-password');
  const debugSaltInput = document.getElementById('debug-salt');
  const btnRegenerateSalt = document.getElementById('btn-regenerate-salt');
  const valOriginal = document.getElementById('val-original');
  const valNormalized = document.getElementById('val-normalized');
  const valSalt = document.getElementById('val-salt');
  const valPepper = document.getElementById('val-pepper');
  const valFinal = document.getElementById('val-final');

  // Elementos do DOM - Banco Simulado
  const usersCount = document.getElementById('users-count');
  const usersListBody = document.getElementById('users-list-body');

  // Elementos da Tela de Sucesso Pós-Login
  const successScreen = document.getElementById('success-screen');
  const loggedUsername = document.getElementById('logged-username');
  const btnBackToTest = document.getElementById('btn-back-to-test');
  const mainTabs = document.getElementById('main-tabs');
  const contentWrapper = document.querySelector('.content-wrapper');
  const usersSection = document.getElementById('users-section');

  const API_URL = ''; // URL relativa

  // ==========================================================================
  // Gerenciamento de Abas
  // ==========================================================================
  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      const targetTab = button.getAttribute('data-tab');

      tabButtons.forEach(btn => btn.classList.remove('active'));
      tabContents.forEach(content => content.classList.remove('active'));

      button.classList.add('active');
      const targetContentEl = document.getElementById(targetTab);
      if (targetContentEl) {
        targetContentEl.classList.add('active');
      }

      // Se for a aba do depurador, atualiza os dados em tempo real
      if (targetTab === 'debug-section') {
        updateDebugPipeline();
      }
    });
  });

  // ==========================================================================
  // Força da Senha (Cadastro)
  // ==========================================================================
  registerPasswordInput.addEventListener('input', () => {
    const password = registerPasswordInput.value;
    let score = 0;
    
    if (!password) {
      passwordStrengthBar.className = 'strength-bar';
      passwordStrengthText.textContent = 'Força da senha';
      passwordStrengthText.style.color = 'var(--text-muted)';
      return;
    }

    if (password.length >= 6) score++;
    if (password.length >= 10) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    passwordStrengthBar.className = 'strength-bar';
    if (score <= 2) {
      passwordStrengthBar.classList.add('weak');
      passwordStrengthText.textContent = 'Senha Fraca';
      passwordStrengthText.style.color = 'var(--error)';
    } else if (score <= 4) {
      passwordStrengthBar.classList.add('medium');
      passwordStrengthText.textContent = 'Senha Média';
      passwordStrengthText.style.color = '#f59e0b';
    } else {
      passwordStrengthBar.classList.add('strong');
      passwordStrengthText.textContent = 'Senha Forte';
      passwordStrengthText.style.color = 'var(--success)';
    }
  });

  // ==========================================================================
  // Ações da API (Cadastro & Login)
  // ==========================================================================
  
  // Cadastro
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideFeedback(registerFeedback);

    const username = registerUsernameInput.value;
    const password = registerPasswordInput.value;

    try {
      const response = await fetch(`${API_URL}/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (response.ok) {
        showFeedback(registerFeedback, data.message || 'Cadastro realizado!', 'success');
        registerForm.reset();
        passwordStrengthBar.className = 'strength-bar';
        passwordStrengthText.textContent = 'Força da senha';
        passwordStrengthText.style.color = 'var(--text-muted)';
        
        // Atualiza a tabela de usuários salvos
        fetchRegisteredUsers();
      } else {
        showFeedback(registerFeedback, data.error || 'Erro no cadastro.', 'error');
      }
    } catch (error) {
      showFeedback(registerFeedback, 'Não foi possível conectar ao servidor backend.', 'error');
    }
  });

  // Login
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideFeedback(loginFeedback);

    const username = loginUsernameInput.value;
    const password = loginPasswordInput.value;

    try {
      const response = await fetch(`${API_URL}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (response.ok) {
        showFeedback(loginFeedback, data.message || 'Login bem-sucedido!', 'success');
        
        // Exibe o usuário logado
        loggedUsername.textContent = data.user.username;
        
        // Transição sutil para a tela de sucesso
        setTimeout(() => {
          mainTabs.classList.add('hidden');
          contentWrapper.classList.add('hidden');
          usersSection.classList.add('hidden');
          successScreen.classList.remove('hidden');
        }, 800);
      } else {
        showFeedback(loginFeedback, data.error || 'Erro na autenticação.', 'error');
      }
    } catch (error) {
      showFeedback(loginFeedback, 'Não foi possível conectar ao servidor backend.', 'error');
    }
  });

  // Evento do botão Voltar / Novo Teste
  btnBackToTest.addEventListener('click', () => {
    loginForm.reset();
    hideFeedback(loginFeedback);
    
    successScreen.classList.add('hidden');
    mainTabs.classList.remove('hidden');
    contentWrapper.classList.remove('hidden');
    usersSection.classList.remove('hidden');
    
    // Volta programaticamente para a aba de Login
    document.getElementById('btn-tab-login').click();
  });

  // Helper para Feedbacks
  function showFeedback(element, message, type) {
    element.textContent = message;
    element.className = `feedback-message ${type}`;
    element.style.display = 'block';
  }

  function hideFeedback(element) {
    element.style.display = 'none';
    element.textContent = '';
  }

  // ==========================================================================
  // Depurador Criptográfico
  // ==========================================================================
  let currentDebugSalt = '';

  // Função para gerar Salt local temporário
  function generateLocalSalt() {
    const chars = '0123456789abcdef';
    let salt = '';
    for (let i = 0; i < 32; i++) {
      salt += chars[Math.floor(Math.random() * 16)];
    }
    currentDebugSalt = salt;
    debugSaltInput.value = salt;
  }

  // Inicializa o salt do depurador
  generateLocalSalt();

  async function updateDebugPipeline() {
    const password = debugPasswordInput.value;
    if (!password) {
      valOriginal.textContent = 'Aguardando senha...';
      valNormalized.textContent = '-';
      valSalt.textContent = '-';
      valPepper.textContent = '-';
      valFinal.textContent = '-';
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/debug`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, salt: currentDebugSalt })
      });

      if (response.ok) {
        const data = await response.json();
        
        valOriginal.textContent = `"${data.original}"`;
        valNormalized.textContent = `"${data.normalized}"`;
        valSalt.textContent = `"${data.normalized}" + "${data.salt}"`;
        valPepper.textContent = `HMAC_SHA256(Key: Pepper, Message: Senha+Salt) = ${data.withPepper}`;
        valFinal.textContent = data.finalHash;
      } else {
        console.error('Falha ao depurar pipeline no servidor.');
      }
    } catch (error) {
      console.error('Erro de conexão ao rodar depurador:', error);
    }
  }

  debugPasswordInput.addEventListener('input', updateDebugPipeline);
  
  btnRegenerateSalt.addEventListener('click', () => {
    generateLocalSalt();
    updateDebugPipeline();
  });

  // ==========================================================================
  // Visualização de Dados do Banco de Dados
  // ==========================================================================
  async function fetchRegisteredUsers() {
    try {
      const response = await fetch(`${API_URL}/api/users`);
      if (response.ok) {
        const users = await response.json();
        
        // Atualiza contagem
        usersCount.textContent = `${users.length} ${users.length === 1 ? 'usuário' : 'usuários'}`;
        
        // Limpa tabela
        usersListBody.innerHTML = '';
        
        if (users.length === 0) {
          usersListBody.innerHTML = `
            <tr>
              <td colspan="4" class="empty-table">Nenhum usuário cadastrado localmente no momento.</td>
            </tr>
          `;
          return;
        }

        // Renderiza linhas
        users.forEach(user => {
          const row = document.createElement('tr');
          
          const formattedDate = new Date(user.createdAt).toLocaleString('pt-BR');
          
          row.innerHTML = `
            <td class="username-cell">${escapeHtml(user.username)}</td>
            <td class="mono-cell" title="${user.salt}">${user.salt}</td>
            <td class="mono-cell" title="${user.hash}">${user.hash}</td>
            <td>${formattedDate}</td>
          `;
          
          usersListBody.appendChild(row);
        });
      }
    } catch (error) {
      console.error('Erro ao buscar usuários salvos:', error);
    }
  }

  // Utilitário para evitar XSS ao renderizar nomes
  function escapeHtml(str) {
    return str.replace(/[&<>'"]/g, 
      tag => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      }[tag] || tag)
    );
  }

  // Carrega a tabela no início
  fetchRegisteredUsers();
});
