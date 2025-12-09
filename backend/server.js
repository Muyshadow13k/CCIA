const express = require('express');
const cors = require('cors');
const path = require('path');
const session = require('express-session');
const Database = require('./database/db.js');
const fs = require('fs').promises;
const bcrypt = require('bcryptjs');

const USERS_FILE = path.join(__dirname, 'users.json');

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware
app.use(cors({
    origin: true,
    credentials: true
}));
app.use(express.json());

// Sessão
app.use(session({
    secret: process.env.SESSION_SECRET || 'chave-secreta-mudar-em-producao',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 horas
    }
}));

// Inicializar banco de dados
const db = new Database(path.join(__dirname, '../database/lucros.db'));

// Middleware de autenticação
function requireAuth(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.status(401).json({ error: 'Não autenticado' });
    }
    next();
}

// ===== ROTAS DE AUTENTICAÇÃO =====

// POST - Login
app.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: 'Usuário e senha são obrigatórios' });
        }

        let users = [];
        try {
            const content = await fs.readFile(USERS_FILE, 'utf8');
            users = JSON.parse(content || '[]');
        } catch (e) {
            users = [];
        }

        const user = users.find(u => u.username === username);
        if (!user) {
            return res.status(401).json({ error: 'Credenciais inválidas' });
        }

        const stored = user.password || '';
        
        // Verificar se já está em bcrypt
        if (stored.startsWith('$2a$') || stored.startsWith('$2b$') || stored.startsWith('$2y$')) {
            const ok = await bcrypt.compare(password, stored);
            if (!ok) {
                return res.status(401).json({ error: 'Credenciais inválidas' });
            }
        } else {
            // Fallback: senha em texto simples - migrar para hash
            if (password !== stored) {
                return res.status(401).json({ error: 'Credenciais inválidas' });
            }
            // Migrar para bcrypt
            try {
                user.password = await bcrypt.hash(stored, 10);
                await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
                console.log('Senha do usuário', username, 'convertida para bcrypt');
            } catch (e) {
                console.warn('Não foi possível migrar senha para hash:', e.message);
            }
        }

        // Criar sessão
        req.session.user = { username: user.username };
        res.json({ success: true, message: 'Login realizado com sucesso' });
    } catch (err) {
        console.error('Erro no /login:', err);
        res.status(500).json({ error: 'Erro interno' });
    }
});

// POST - Logout
app.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao fazer logout' });
        }
        res.json({ success: true, message: 'Logout realizado' });
    });
});

// GET - Verificar autenticação
app.get('/api/check-auth', (req, res) => {
    if (req.session && req.session.user) {
        res.json({ authenticated: true, user: req.session.user.username });
    } else {
        res.status(401).json({ authenticated: false });
    }
});

// ===== ROTAS DA API (PROTEGIDAS) =====

// GET - Obter todos os registros
app.get('/api/expenses', requireAuth, async (req, res) => {
    try {
        const expenses = await db.getAllExpenses();
        res.json(expenses);
    } catch (error) {
        console.error('Erro ao buscar registros:', error);
        res.status(500).json({ error: error.message });
    }
});

// GET - Obter registro por ID
app.get('/api/expenses/:id', requireAuth, async (req, res) => {
    try {
        const expense = await db.getExpenseById(req.params.id);
        if (!expense) {
            return res.status(404).json({ error: 'Registro não encontrado' });
        }
        res.json(expense);
    } catch (error) {
        console.error('Erro ao buscar registro:', error);
        res.status(500).json({ error: error.message });
    }
});

// POST - Criar novo registro
app.post('/api/expenses', requireAuth, async (req, res) => {
    try {
        const { nome, valor, data, afiliado, cliente, tipo } = req.body;

        // Validação
        if (!nome || valor === undefined || !data || !afiliado) {
            return res.status(400).json({ error: 'Campos obrigatórios faltando' });
        }

        const valorNum = parseFloat(valor);
        if (!Number.isFinite(valorNum) || valorNum < 0) {
            return res.status(400).json({ error: 'Valor inválido' });
        }

        const expense = await db.createExpense({
            nome,
            valor: valorNum,
            data,
            afiliado,
            cliente: cliente || '',
            tipo: tipo || 'lucro'
        });

        res.status(201).json(expense);
    } catch (error) {
        console.error('Erro ao criar registro:', error);
        res.status(500).json({ error: error.message });
    }
});

// PUT - Atualizar registro
app.put('/api/expenses/:id', requireAuth, async (req, res) => {
    try {
        const { nome, valor, data, afiliado, cliente, tipo } = req.body;

        if (!nome || valor === undefined || !data || !afiliado) {
            return res.status(400).json({ error: 'Campos obrigatórios faltando' });
        }

        const valorNum = parseFloat(valor);
        if (!Number.isFinite(valorNum) || valorNum < 0) {
            return res.status(400).json({ error: 'Valor inválido' });
        }

        const updatedExpense = await db.updateExpense(req.params.id, {
            nome,
            valor: valorNum,
            data,
            afiliado,
            cliente: cliente || '',
            tipo: tipo || 'lucro'
        });

        if (!updatedExpense) {
            return res.status(404).json({ error: 'Registro não encontrado' });
        }

        res.json(updatedExpense);
    } catch (error) {
        console.error('Erro ao atualizar registro:', error);
        res.status(500).json({ error: error.message });
    }
});

// DELETE - Deletar registro
app.delete('/api/expenses/:id', requireAuth, async (req, res) => {
    try {
        const success = await db.deleteExpense(req.params.id);
        if (!success) {
            return res.status(404).json({ error: 'Registro não encontrado' });
        }
        res.json({ message: 'Registro deletado com sucesso' });
    } catch (error) {
        console.error('Erro ao deletar registro:', error);
        res.status(500).json({ error: error.message });
    }
});

// GET - Relatório por afiliado
app.get('/api/reports/by-affiliate', requireAuth, async (req, res) => {
    try {
        const report = await db.getReportByAffiliate();
        res.json(report);
    } catch (error) {
        console.error('Erro ao gerar relatório:', error);
        res.status(500).json({ error: error.message });
    }
});

// GET - Estatísticas gerais
app.get('/api/reports/statistics', requireAuth, async (req, res) => {
    try {
        const stats = await db.getStatistics();
        res.json(stats);
    } catch (error) {
        console.error('Erro ao obter estatísticas:', error);
        res.status(500).json({ error: error.message });
    }
});

// Servir arquivos estáticos
app.use(express.static(path.join(__dirname, '..')));

// Rota principal - login
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../index.html'));
});

// Páginas protegidas
app.get('/pages/*', (req, res, next) => {
    if (!req.session || !req.session.user) {
        return res.redirect('/');
    }
    next();
});

// Iniciar servidor
async function startServer() {
    try {
        await db.init();
        app.listen(PORT, () => {
            console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
            console.log(`📱 Frontend: http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('❌ Erro ao iniciar servidor:', error);
        process.exit(1);
    }
}

startServer();

module.exports = app;
