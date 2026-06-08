# Explicação Técnica: Sistema de Criptografia em Camadas

Este documento serve como guia didático para a apresentação do projeto ao professor. Ele detalha o funcionamento de cada camada de criptografia aplicada à senha do usuário e as justificativas de segurança por trás de cada decisão de design de software.

---

## 1. Visão Geral da Arquitetura

O objetivo principal deste projeto é demonstrar como proteger credenciais de usuários contra vazamentos de banco de dados e ataques de força bruta, utilizando múltiplos mecanismos de defesa combinados em camadas.

O fluxo de processamento de uma senha no sistema segue a seguinte sequência:

```
[Senha Original]
       ↓
 1. Normalização Unicode (NFKC)
       ↓
 2. Geração e Concatenação de Salt Único (32 hex)
       ↓
 3. Aplicação do Pepper do Servidor (via HMAC-SHA256)
       ↓
 4. Processamento Final com Bcrypt (Custo 10)
       ↓
[Hash Salvo no Banco]
```

---

## 2. Detalhamento de Cada Camada

### Camada 1: Normalização Unicode (NFKC)
* **O que faz**: Padroniza a representação binária da string de senha.
* **Justificativa**: Em Unicode, alguns caracteres podem ser representados por sequências de bytes diferentes mesmo parecendo idênticos visualmente (por exemplo, a letra "ã" pode ser um único caractere composto ou a junção de "a" + "~"). Se o usuário se cadastrar usando um dispositivo que envia a senha em uma codificação e tentar fazer login em outro com codificação diferente, o login falharia. A normalização garante que a senha digitada resulte sempre na mesma cadeia exata de bytes.

### Camada 2: Geração e Adição de Salt
* **O que faz**: O sistema gera uma string aleatória criptograficamente segura de 16 bytes (representada em 32 caracteres hexadecimais) para cada usuário no momento do cadastro. Este valor é anexado à senha normalizada.
* **Justificativa**: Se dois usuários utilizarem a mesma senha comum (ex: `123456`), e salvássemos o hash puro, os hashes no banco seriam idênticos. Um atacante saberia imediatamente quem compartilha a mesma senha. Além disso, o Salt impede o uso de **Rainbow Tables** (tabelas de hashes pré-computadas), pois o atacante precisaria computar uma tabela inteira separadamente para cada Salt de cada usuário.

### Camada 3: Adição do Pepper via HMAC-SHA256
* **O que faz**: Combina a senha modificada pelo Salt com o **Pepper** (uma chave secreta global guardada apenas no arquivo `.env` do servidor) utilizando a função HMAC-SHA256.
* **Justificativa**: O Salt fica armazenado no banco de dados junto com o usuário, o que significa que se o banco vazar, o Salt se torna público. O Pepper **nunca** é salvo no banco de dados; ele fica isolado no ambiente do servidor. Se um atacante roubar o banco de dados, ele ainda precisará invadir o servidor para obter o Pepper para conseguir tentar quebrar os hashes de senha.

> [!IMPORTANT]
> **O Segredo Técnico: Resolvendo o Limite do Bcrypt**
> O algoritmo **Bcrypt** possui uma limitação de design importante: ele aceita entradas de no máximo **72 bytes**. Qualquer caractere após o 72º byte é simplesmente ignorado pelo Bcrypt.
> Se concatenássemos a senha do usuário com o Salt e o Pepper brutos, a string resultante passaria facilmente de 72 caracteres, fazendo com que o final da senha (ou o Pepper inteiro) fosse descartado silenciosamente.
> Ao aplicarmos o **HMAC-SHA256** com o Pepper como chave na Camada 3, geramos uma saída com tamanho fixo e controlado de **64 caracteres hexadecimais** (exatamente 64 bytes). Esse resultado representa com segurança todas as informações anteriores e entra com folga nos limites do Bcrypt.

### Camada 4: Algoritmo Bcrypt (Derivação de Chave)
* **O que faz**: Aplica o algoritmo de hash Bcrypt com fator de custo computacional ajustado para 10.
* **Justificativa**: Ao contrário de algoritmos rápidos como MD5 ou SHA-256 (que são projetados para processar gigabytes por segundo), o Bcrypt é intencionalmente lento e consome CPU. Com o fator de custo 10, cada hash demora cerca de 50 a 100 milissegundos para ser computado. Isso não afeta a experiência de um único usuário fazendo login, mas torna ataques de dicionário ou força bruta em massa inviáveis para cibercriminosos, pois testar bilhões de senhas por segundo demandaria supercomputadores.

---

## 3. Fluxo de Cadastro vs. Fluxo de Login

### No Cadastro
1. O usuário envia `username` e `password`.
2. O servidor gera um `Salt` aleatório exclusivo para este usuário.
3. O servidor processa a senha através de todas as camadas utilizando o `Salt` gerado e o `Pepper` interno.
4. O servidor persiste no `database.json`: `username`, `Salt` (público do banco) e o `Hash Final` (Bcrypt).

### No Login
1. O usuário envia `username` e `password` para autenticação.
2. O servidor busca o usuário no banco e recupera o `Salt` registrado para ele.
3. O servidor repete exatamente o mesmo pipeline: normaliza a senha enviada, anexa o `Salt` recuperado, aplica o `Pepper` interno via HMAC-SHA256 e gera a string intermediária de 64 bytes.
4. O servidor utiliza a função interna do Bcrypt para comparar esta string intermediária com o `Hash Final` persistido.
5. Se as chaves baterem, o login é autorizado.
