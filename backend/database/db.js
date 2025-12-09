const sqlite3 = require('sqlite3').verbose();
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');

class Database {
    constructor(dbPath) {
        this.dbPath = dbPath;
        this.db = null;
    }

    init() {
        const path = require('path');
        const dir = path.dirname(this.dbPath);

        try {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
                console.log(`✅ Diretório criado: ${dir}`);
            }
        } catch (err) {
            console.error('Erro ao criar diretório do banco de dados:', err);
            return Promise.reject(err);
        }

        return new Promise((resolve, reject) => {
            this.db = new sqlite3.Database(this.dbPath, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
                if (err) {
                    console.error('Erro ao conectar ao banco de dados:', err);
                    reject(err);
                } else {
                    console.log('✅ Conectado ao banco de dados SQLite:', this.dbPath);
                    this.createTables()
                        .then(() => this.seedData())
                        .then(() => {
                            console.log('✅ Banco de dados inicializado com sucesso');
                            resolve();
                        })
                        .catch(err => {
                            console.error('Erro ao inicializar banco:', err);
                            reject(err);
                        });
                }
            });
        });
    }

    createTables() {
        return new Promise((resolve, reject) => {
            const sql = `
                CREATE TABLE IF NOT EXISTS registros (
                    id TEXT PRIMARY KEY,
                    nome TEXT NOT NULL,
                    valor REAL NOT NULL,
                    data DATE NOT NULL,
                    afiliado TEXT NOT NULL,
                    cliente TEXT DEFAULT '',
                    tipo TEXT DEFAULT 'lucro',
                    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );

                CREATE INDEX IF NOT EXISTS idx_afiliado ON registros (afiliado);
                CREATE INDEX IF NOT EXISTS idx_data ON registros (data);
                CREATE INDEX IF NOT EXISTS idx_tipo ON registros (tipo);
            `;

            this.db.exec(sql, (err) => {
                if (err) {
                    console.error('Erro ao criar tabelas:', err);
                    reject(err);
                } else {
                    console.log('✅ Tabelas criadas/verificadas com sucesso');
                    resolve();
                }
            });
        });
    }

    seedData() {
        return new Promise((resolve, reject) => {
            const checkSql = 'SELECT COUNT(*) as count FROM registros';
            this.db.get(checkSql, (err, row) => {
                if (err) {
                    reject(err);
                    return;
                }
                
                if (row && row.count === 0) {
                    const seedSql = `
                        INSERT INTO registros (id, nome, valor, data, afiliado, cliente, tipo) VALUES
                        (?, ?, ?, ?, ?, ?, ?),
                        (?, ?, ?, ?, ?, ?, ?),
                        (?, ?, ?, ?, ?, ?, ?)
                    `;

                    const today = new Date();
                    const seedData = [
                        uuidv4(), 'Venda Produto A', 150.00, today.toISOString().split('T')[0], 'João Silva', 'Cliente 1', 'lucro',
                        uuidv4(), 'Comissão Afiliado', 500.00, new Date(today - 86400000).toISOString().split('T')[0], 'Maria Santos', 'Cliente 2', 'lucro',
                        uuidv4(), 'Venda Serviço B', 320.00, new Date(today - 172800000).toISOString().split('T')[0], 'Pedro Costa', 'Cliente 3', 'lucro'
                    ];

                    this.db.run(seedSql, seedData, (err) => {
                        if (err) {
                            console.error('Erro ao inserir dados iniciais:', err);
                            reject(err);
                        } else {
                            console.log('✅ Dados iniciais inseridos');
                            resolve();
                        }
                    });
                } else {
                    console.log('ℹ️ Banco de dados já contém dados');
                    resolve();
                }
            });
        });
    }

    getAllExpenses() {
        const sql = 'SELECT * FROM registros ORDER BY data DESC, criado_em DESC';
        return new Promise((resolve, reject) => {
            this.db.all(sql, (err, rows) => {
                if (err) reject(err);
                else resolve(rows || []);
            });
        });
    }

    getExpenseById(id) {
        const sql = 'SELECT * FROM registros WHERE id = ?';
        return new Promise((resolve, reject) => {
            this.db.get(sql, [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    createExpense(expense) {
        const id = uuidv4();
        const sql = `
            INSERT INTO registros (id, nome, valor, data, afiliado, cliente, tipo)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;

        return new Promise((resolve, reject) => {
            this.db.run(sql, [id, expense.nome, expense.valor, expense.data, expense.afiliado, expense.cliente || '', expense.tipo || 'lucro'], (err) => {
                if (err) {
                    reject(err);
                } else {
                    resolve({
                        id,
                        ...expense,
                        criado_em: new Date().toISOString()
                    });
                }
            });
        });
    }

    updateExpense(id, expense) {
        const sql = `
            UPDATE registros
            SET nome = ?, valor = ?, data = ?, afiliado = ?, cliente = ?, tipo = ?, atualizado_em = CURRENT_TIMESTAMP
            WHERE id = ?
        `;

        return new Promise((resolve, reject) => {
            this.db.run(sql, [expense.nome, expense.valor, expense.data, expense.afiliado, expense.cliente || '', expense.tipo || 'lucro', id], function(err) {
                if (err) {
                    reject(err);
                } else if (this.changes === 0) {
                    resolve(null);
                } else {
                    resolve({ id, ...expense });
                }
            });
        });
    }

    deleteExpense(id) {
        const sql = 'DELETE FROM registros WHERE id = ?';

        return new Promise((resolve, reject) => {
            this.db.run(sql, [id], function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve(this.changes > 0);
                }
            });
        });
    }

    getReportByAffiliate() {
        const sql = `
            SELECT 
                afiliado,
                COUNT(*) as quantidade,
                SUM(valor) as total,
                AVG(valor) as media
            FROM registros
            GROUP BY afiliado
            ORDER BY total DESC
        `;

        return new Promise((resolve, reject) => {
            this.db.all(sql, (err, rows) => {
                if (err) reject(err);
                else resolve(rows || []);
            });
        });
    }

    getStatistics() {
        const sql = `
            SELECT 
                COUNT(*) as total_registros,
                SUM(valor) as total_valor,
                AVG(valor) as valor_medio,
                MIN(valor) as valor_minimo,
                MAX(valor) as valor_maximo,
                COUNT(DISTINCT afiliado) as total_afiliados
            FROM registros
        `;

        return new Promise((resolve, reject) => {
            this.db.get(sql, (err, row) => {
                if (err) reject(err);
                else resolve(row || {});
            });
        });
    }

    close() {
        return new Promise((resolve, reject) => {
            this.db.close((err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    }
}

module.exports = Database;
