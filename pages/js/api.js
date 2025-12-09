// API Local - Usa LocalStorage (funciona sem servidor)
const STORAGE_KEY = 'lucros_registros';
const TEMPLATES_KEY = 'lucros_templates';

// Gerar ID único
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

// ==================== REGISTROS ====================

// Buscar todos os registros
function getExpenses() {
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        const expenses = data ? JSON.parse(data) : [];
        // Ordenar por data decrescente (mais recentes primeiro)
        return expenses.sort((a, b) => new Date(b.data) - new Date(a.data));
    } catch (error) {
        console.error('Erro ao buscar registros:', error);
        return [];
    }
}

// Salvar registros
function saveExpenses(expenses) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
        return true;
    } catch (error) {
        console.error('Erro ao salvar registros:', error);
        return false;
    }
}

// Adicionar novo registro
function addExpense(expense) {
    try {
        const expenses = getExpenses();
        
        const newExpense = {
            id: generateId(),
            nome: expense.nome,
            valor: parseFloat(expense.valor),
            data: expense.data,
            afiliado: expense.afiliado,
            cliente: expense.cliente || '',
            tipo: expense.tipo || 'lucro',
            criado_em: new Date().toISOString()
        };

        expenses.push(newExpense);
        saveExpenses(expenses);
        
        return newExpense;
    } catch (error) {
        console.error('Erro ao adicionar:', error);
        throw error;
    }
}

// Adicionar múltiplos registros (lote)
function addExpensesBatch(expensesList) {
    try {
        const expenses = getExpenses();
        const newExpenses = [];
        
        expensesList.forEach(expense => {
            const newExpense = {
                id: generateId(),
                nome: expense.nome,
                valor: parseFloat(expense.valor),
                data: expense.data,
                afiliado: expense.afiliado,
                cliente: expense.cliente || '',
                tipo: expense.tipo || 'lucro',
                criado_em: new Date().toISOString()
            };
            expenses.push(newExpense);
            newExpenses.push(newExpense);
        });
        
        saveExpenses(expenses);
        return newExpenses;
    } catch (error) {
        console.error('Erro ao adicionar em lote:', error);
        throw error;
    }
}

// Atualizar registro existente
function updateExpense(id, expense) {
    try {
        const expenses = getExpenses();
        const index = expenses.findIndex(e => e.id === id);

        if (index === -1) {
            throw new Error('Registro não encontrado');
        }

        expenses[index] = {
            ...expenses[index],
            nome: expense.nome,
            valor: parseFloat(expense.valor),
            data: expense.data,
            afiliado: expense.afiliado,
            cliente: expense.cliente || '',
            atualizado_em: new Date().toISOString()
        };

        saveExpenses(expenses);
        return expenses[index];
    } catch (error) {
        console.error('Erro ao atualizar:', error);
        throw error;
    }
}

// Excluir registro
function deleteExpense(id) {
    try {
        const expenses = getExpenses();
        const filtered = expenses.filter(e => e.id !== id);

        if (expenses.length === filtered.length) {
            throw new Error('Registro não encontrado');
        }

        saveExpenses(filtered);
        return true;
    } catch (error) {
        console.error('Erro ao excluir:', error);
        throw error;
    }
}

// Duplicar registro
function duplicateExpense(id) {
    try {
        const expenses = getExpenses();
        const original = expenses.find(e => e.id === id);
        
        if (!original) {
            throw new Error('Registro não encontrado');
        }

        const duplicate = {
            ...original,
            id: generateId(),
            data: new Date().toISOString().split('T')[0], // Data de hoje
            criado_em: new Date().toISOString()
        };
        delete duplicate.atualizado_em;

        expenses.unshift(duplicate); // Adiciona no início
        saveExpenses(expenses);
        return duplicate;
    } catch (error) {
        console.error('Erro ao duplicar:', error);
        throw error;
    }
}

// ==================== TEMPLATES ====================

// Buscar todos os templates
function getTemplates() {
    try {
        const data = localStorage.getItem(TEMPLATES_KEY);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.error('Erro ao buscar templates:', error);
        return [];
    }
}

// Salvar template
function saveTemplate(template) {
    try {
        const templates = getTemplates();
        const newTemplate = {
            id: generateId(),
            nome: template.nome,
            valor: template.valor || '',
            afiliado: template.afiliado || '',
            cliente: template.cliente || '',
            criado_em: new Date().toISOString()
        };
        templates.push(newTemplate);
        localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
        return newTemplate;
    } catch (error) {
        console.error('Erro ao salvar template:', error);
        throw error;
    }
}

// Excluir template
function deleteTemplate(id) {
    try {
        const templates = getTemplates();
        const filtered = templates.filter(t => t.id !== id);
        localStorage.setItem(TEMPLATES_KEY, JSON.stringify(filtered));
        return true;
    } catch (error) {
        console.error('Erro ao excluir template:', error);
        throw error;
    }
}

// ==================== AUTOCOMPLETE ====================

// Obter lista única de afiliados
function getUniqueAffiliates() {
    const expenses = getExpenses();
    return [...new Set(expenses.map(e => e.afiliado).filter(Boolean))].sort();
}

// Obter lista única de clientes
function getUniqueClients() {
    const expenses = getExpenses();
    return [...new Set(expenses.map(e => e.cliente).filter(Boolean))].sort();
}

// Obter lista única de nomes de produtos/serviços
function getUniqueNames() {
    const expenses = getExpenses();
    return [...new Set(expenses.map(e => e.nome).filter(Boolean))].sort();
}

// Obter valores mais usados
function getFrequentValues() {
    const expenses = getExpenses();
    const valueCounts = {};
    
    expenses.forEach(e => {
        const val = parseFloat(e.valor);
        if (val > 0) {
            valueCounts[val] = (valueCounts[val] || 0) + 1;
        }
    });
    
    return Object.entries(valueCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([valor]) => parseFloat(valor));
}

// ==================== UTILITÁRIOS ====================

// Verificar autenticação (sempre true para uso local)
function checkAuth() {
    return true;
}

// Fazer logout
function logout() {
    sessionStorage.removeItem('logado');
    window.location.href = '../login.html';
}

// Exportar dados para JSON (backup)
function exportToJSON() {
    const expenses = getExpenses();
    const templates = getTemplates();
    const exportData = { expenses, templates };
    
    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-lucros-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    window.URL.revokeObjectURL(url);
}

// Importar dados de JSON
function importFromJSON(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = function(e) {
            try {
                const data = JSON.parse(e.target.result);
                let importedExpenses = [];
                let importedTemplates = [];

                // Suporta formato antigo (array) e novo (objeto)
                if (Array.isArray(data)) {
                    importedExpenses = data;
                } else if (data.expenses) {
                    importedExpenses = data.expenses || [];
                    importedTemplates = data.templates || [];
                }

                const expenses = getExpenses();
                const existingIds = new Set(expenses.map(e => e.id));
                
                let imported = 0;
                let duplicates = 0;

                importedExpenses.forEach((item) => {
                    const newId = item.id || generateId();
                    
                    if (existingIds.has(newId)) {
                        duplicates++;
                        return;
                    }

                    expenses.push({
                        id: newId,
                        nome: item.nome || item.name || 'Sem nome',
                        valor: parseFloat(item.valor || item.value || 0),
                        data: item.data || item.data_lucro || item.data_gasto || new Date().toISOString().split('T')[0],
                        afiliado: item.afiliado || item.affiliate || 'Não informado',
                        cliente: item.cliente || item.client || '',
                        tipo: item.tipo || 'lucro',
                        criado_em: item.criado_em || new Date().toISOString()
                    });
                    
                    existingIds.add(newId);
                    imported++;
                });

                saveExpenses(expenses);

                // Importar templates se existirem
                if (importedTemplates.length > 0) {
                    const templates = getTemplates();
                    importedTemplates.forEach(t => {
                        templates.push({
                            ...t,
                            id: t.id || generateId()
                        });
                    });
                    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
                }

                resolve({ imported, errors: duplicates });
            } catch (error) {
                reject(error);
            }
        };

        reader.onerror = () => reject(new Error('Erro ao ler arquivo'));
        reader.readAsText(file);
    });
}

// Calcular expressão matemática simples
function calculateExpression(expr) {
    try {
        // Limpar a expressão - permitir apenas números e operadores básicos
        const cleaned = expr.replace(/[^0-9+\-*/().]/g, '');
        if (!cleaned) return null;
        
        // Usar Function para avaliar de forma segura
        const result = Function('"use strict"; return (' + cleaned + ')')();
        
        if (typeof result === 'number' && isFinite(result)) {
            return Math.round(result * 100) / 100; // Arredondar para 2 casas
        }
        return null;
    } catch {
        return null;
    }
}