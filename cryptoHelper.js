const crypto = require('crypto');
const bcrypt = require('bcryptjs');

// Carrega o pepper do ambiente ou usa um valor padrão seguro de fallback
const PEPPER = process.env.PEPPER || 'pepper_padrao_super_secreto_para_desenvolvimento_123';

/**
 * Normaliza a senha usando a forma de compatibilidade de compatibilidade Unicode (NFKC).
 * Garante que caracteres equivalentes em Unicode tenham a mesma representação de bytes.
 * @param {string} password 
 * @returns {string}
 */
function normalizePassword(password) {
  if (typeof password !== 'string') {
    return '';
  }
  return password.normalize('NFKC');
}

/**
 * Gera um salt criptograficamente seguro com 16 bytes em formato hexadecimal (32 caracteres).
 * @returns {string}
 */
function generateSalt() {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Executa o pipeline passo a passo para depuração visual
 * @param {string} password - Senha original
 * @param {string} salt - Salt gerado para o usuário
 * @returns {Object} Detalhes de cada etapa da criptografia
 */
function getEncryptionPipelineDetails(password, salt) {
  const normalized = normalizePassword(password);
  const withSalt = normalized + salt;
  
  // Usamos HMAC-SHA256 com o Pepper como chave para encapsular o Salt e a Senha.
  // Isso resolve o limite técnico de 72 bytes do bcrypt, garantindo que o input
  // tenha sempre 64 caracteres hexadecimais (64 bytes).
  const withPepper = crypto.createHmac('sha256', PEPPER)
    .update(withSalt)
    .digest('hex');

  return {
    original: password,
    normalized: normalized,
    salt: salt,
    withSalt: withSalt,
    pepper: PEPPER,
    withPepper: withPepper // Representa o input final que vai para o bcrypt
  };
}

/**
 * Cria o hash final da senha aplicando todas as camadas.
 * @param {string} password 
 * @param {string} salt 
 * @returns {Promise<string>} O hash final pronto para salvar no banco
 */
async function hashPassword(password, salt) {
  const pipeline = getEncryptionPipelineDetails(password, salt);
  
  // O bcrypt gera o seu próprio salt interno adicional para o custo computacional,
  // mas o nosso salt customizado e o pepper já estão embutidos no input 'withPepper'.
  // Custo de processamento: 10 (equilíbrio entre segurança e tempo de resposta)
  const finalHash = await bcrypt.hash(pipeline.withPepper, 10);
  return finalHash;
}

/**
 * Verifica se a senha informada corresponde ao hash salvo.
 * @param {string} password 
 * @param {string} salt 
 * @param {string} savedHash 
 * @returns {Promise<boolean>}
 */
async function verifyPassword(password, salt, savedHash) {
  const pipeline = getEncryptionPipelineDetails(password, salt);
  return await bcrypt.compare(pipeline.withPepper, savedHash);
}

module.exports = {
  normalizePassword,
  generateSalt,
  getEncryptionPipelineDetails,
  hashPassword,
  verifyPassword
};
