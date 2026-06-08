require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const cryptoHelper = require('./cryptoHelper');

const app = express();
const PORT = process.env.PORT || 3000;
const DATABASE_FILE = path.join(__dirname, 'database.json');

app.use(cors());
app.use(express.json());
// Servir arquivos estáticos do frontend da pasta 'public'
app.use(express.static(path.join(__dirname, 'public')));

/**
 * Lê os usuários do arquivo database.json.
 * @returns {Promise<Array>}
 */
async function readUsers() {
  try {
    const data = await fs.readFile(DATABASE_FILE, 'utf8');
    return JSON.parse(data || '[]');
  } catch (error) {
    // Se o arquivo não existir ou falhar, inicializa com array vazio
    return [];
  }
}

/**
 * Salva a lista de usuários no arquivo database.json.
 * @param {Array} users 
 */
async function writeUsers(users) {
  await fs.writeFile(DATABASE_FILE, JSON.stringify(users, null, 2), 'utf8');
}

/**
 * Rota de Cadastro de Usuário
 */
app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Usuário e senha são obrigatórios.' });
    }

    const trimmedUsername = username.trim().toLowerCase();
    if (trimmedUsername.length < 3) {
      return res.status(400).json({ error: 'O nome de usuário deve ter pelo menos 3 caracteres.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
    }

    const users = await readUsers();
    
    // Verifica se usuário já está cadastrado
    const userExists = users.some(u => u.username.toLowerCase() === trimmedUsername);
    if (userExists) {
      return res.status(400).json({ error: 'Este nome de usuário já está cadastrado.' });
    }

    // Pipeline de Criptografia em Camadas:
    // 1. Gera salt único para o usuário
    const salt = cryptoHelper.generateSalt();
    
    // 2. Passa a senha e o salt pelo pipeline em camadas (normalização -> salt + pepper -> bcrypt)
    const hash = await cryptoHelper.hashPassword(password, salt);

    // Salva o usuário no banco de dados simulado
    const newUser = {
      id: Date.now().toString(),
      username: trimmedUsername,
      salt: salt,
      hash: hash,
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    await writeUsers(users);

    return res.status(201).json({ 
      message: 'Usuário cadastrado com sucesso!',
      userId: newUser.id 
    });
  } catch (error) {
    console.error('Erro no cadastro:', error);
    return res.status(500).json({ error: 'Erro interno do servidor ao processar cadastro.' });
  }
});

/**
 * Rota de Login de Usuário
 */
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Usuário e senha são obrigatórios.' });
    }

    const users = await readUsers();
    const user = users.find(u => u.username.toLowerCase() === username.trim().toLowerCase());

    if (!user) {
      // Retorna erro genérico por motivos de segurança (não revelar se usuário existe ou não)
      return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
    }

    // Verifica a senha fornecida utilizando o salt persistido e as mesmas camadas de criptografia
    const isMatch = await cryptoHelper.verifyPassword(password, user.salt, user.hash);

    if (!isMatch) {
      return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
    }

    return res.json({ 
      message: 'Login realizado com sucesso!',
      user: {
        id: user.id,
        username: user.username,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Erro no login:', error);
    return res.status(500).json({ error: 'Erro interno do servidor ao autenticar.' });
  }
});

/**
 * Rota para Listar Usuários Cadastrados (Demonstração técnica)
 * Retorna os salts e hashes públicos de demonstração para exibição na tabela.
 */
app.get('/api/users', async (req, res) => {
  try {
    const users = await readUsers();
    const safeUsers = users.map(u => ({
      username: u.username,
      salt: u.salt,
      hash: u.hash,
      createdAt: u.createdAt
    }));
    return res.json(safeUsers);
  } catch (error) {
    console.error('Erro ao listar usuários:', error);
    return res.status(500).json({ error: 'Erro ao listar usuários.' });
  }
});

/**
 * Rota de Debug Criptográfico
 * Permite ao frontend depurar o pipeline passo a passo em tempo real para fins didáticos.
 */
app.post('/api/debug', async (req, res) => {
  try {
    const { password, salt } = req.body;
    
    if (!password) {
      return res.status(400).json({ error: 'Senha é obrigatória para depuração.' });
    }

    // Se o salt não for fornecido, cria um novo dinamicamente
    const activeSalt = salt || cryptoHelper.generateSalt();
    
    // Recupera os detalhes do pipeline passo a passo
    const pipelineDetails = cryptoHelper.getEncryptionPipelineDetails(password, activeSalt);
    
    // Gera também o hash final simulado
    const finalHash = await cryptoHelper.hashPassword(password, activeSalt);

    return res.json({
      ...pipelineDetails,
      finalHash: finalHash
    });
  } catch (error) {
    console.error('Erro na rota de debug:', error);
    return res.status(500).json({ error: 'Erro ao processar depuração de criptografia.' });
  }
});

// Inicialização do Servidor
app.listen(PORT, () => {
  console.log(`========================================================`);
  console.log(`Servidor de Criptografia ativo em http://localhost:${PORT}`);
  console.log(`Modo: Produção local com Pepper ativo.`);
  console.log(`========================================================`);
});
