const express = require('express');
const path = require('path');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'cadastro_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function validarCpf(cpf) {
  const numeros = cpf.replace(/\D/g, '');
  return numeros.length === 11;
}

function validarEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

app.post('/api/cadastro', async (req, res) => {
  const { nome, email, cpf } = req.body;

  if (!nome || !nome.trim()) {
    return res.status(400).json({ erro: 'Nome é obrigatório.' });
  }

  if (!email || !validarEmail(email)) {
    return res.status(400).json({ erro: 'E-mail inválido.' });
  }

  if (!cpf || !validarCpf(cpf)) {
    return res.status(400).json({ erro: 'CPF inválido. Informe 11 dígitos.' });
  }

  const cpfFormatado = cpf.replace(/\D/g, '');

  try {
    const resultado = await pool.query(
      'INSERT INTO usuarios (nome, email, cpf) VALUES ($1, $2, $3) RETURNING id, nome, email, cpf',
      [nome.trim(), email.trim().toLowerCase(), cpfFormatado]
    );

    res.status(201).json({
      mensagem: 'Cadastro realizado com sucesso!',
      usuario: resultado.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      const campo = err.constraint?.includes('email') ? 'E-mail' : 'CPF';
      return res.status(409).json({ erro: `${campo} já cadastrado.` });
    }

    console.error('Erro ao cadastrar:', err);
    res.status(500).json({ erro: 'Erro interno ao cadastrar.' });
  }
});

async function iniciar() {
  const maxTentativas = 10;

  for (let i = 1; i <= maxTentativas; i++) {
    try {
      await pool.query('SELECT 1');
      console.log('Conectado ao PostgreSQL.');
      break;
    } catch (err) {
      if (i === maxTentativas) {
        console.error('Não foi possível conectar ao PostgreSQL:', err.message);
        process.exit(1);
      }
      console.log(`Aguardando PostgreSQL... tentativa ${i}/${maxTentativas}`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }

  app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
  });
}

iniciar();
