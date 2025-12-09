// App Controller - UI e Interação
let currentEditId = null;
let allExpenses = [];

// Referências do DOM
const tbody = () => document.getElementById('expenses-list');
const filterSearch = () => document.getElementById('filter-search');
const filterAffiliate = () => document.getElementById('filter-affiliate');
const filterStart = () => document.getElementById('filter-start');
const filterEnd = () => document.getElementById('filter-end');
const totalValueEl = () => document.getElementById('total-value');

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    setupKeyboardShortcuts();
    setupAutocomplete();
    reload();
});

function setupEventListeners() {
    // Botões principais
    const btnNew = document.getElementById('btn-new-expense');
    const btnCancel = document.getElementById('btn-cancel');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const btnBackup = document.getElementById('btn-backup');
    const btnRestore = document.getElementById('btn-restore');
    const btnClearFilters = document.getElementById('btn-clear-filters');
    const btnBatch = document.getElementById('btn-batch');
    const btnTemplates = document.getElementById('btn-templates');
    const importFile = document.getElementById('import-file');
    const form = document.getElementById('expense-form');

    if (btnNew) btnNew.addEventListener('click', openModal);
    if (btnCancel) btnCancel.addEventListener('click', closeModal);
    if (btnCloseModal) btnCloseModal.addEventListener('click', closeModal);
    if (btnBackup) btnBackup.addEventListener('click', () => {
        exportToJSON();
        showAlert('Backup criado com sucesso!', 'success');
    });
    if (btnRestore) btnRestore.addEventListener('click', () => importFile?.click());
    if (btnClearFilters) btnClearFilters.addEventListener('click', clearFilters);
    if (btnBatch) btnBatch.addEventListener('click', openBatchModal);
    if (btnTemplates) btnTemplates.addEventListener('click', openTemplatesModal);
    if (form) form.addEventListener('submit', onFormSubmit);

    // Import file
    if (importFile) {
        importFile.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            
            importFromJSON(file)
                .then(result => {
                    showAlert(`${result.imported} registros importados!`, 'success');
                    reload();
                })
                .catch(err => {
                    showAlert('Erro ao importar arquivo', 'error');
                    console.error(err);
                });
            
            e.target.value = '';
        });
    }

    // Filtros com debounce
    const searchEl = filterSearch();
    const affiliateEl = filterAffiliate();
    const startEl = filterStart();
    const endEl = filterEnd();

    if (searchEl) searchEl.addEventListener('input', debounce(applyAllFilters, 300));
    if (affiliateEl) affiliateEl.addEventListener('change', applyAllFilters);
    if (startEl) startEl.addEventListener('change', applyAllFilters);
    if (endEl) endEl.addEventListener('change', applyAllFilters);

    // Fechar modais ao clicar fora
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    });

    // Logout
    const btnLogout = document.getElementById('btn-logout');
    if (btnLogout) btnLogout.addEventListener('click', (e) => {
        e.preventDefault();
        logout();
    });

    // Calculadora no campo de valor
    const valueInput = document.getElementById('expense-value');
    if (valueInput) {
        valueInput.addEventListener('blur', (e) => {
            const result = calculateExpression(e.target.value);
            if (result !== null) {
                e.target.value = result;
            }
        });
        valueInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const result = calculateExpression(e.target.value);
                if (result !== null) {
                    e.target.value = result;
                }
            }
        });
    }

    // Botões de data rápida
    document.querySelectorAll('.quick-date-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const dateInput = document.getElementById('expense-date');
            if (!dateInput) return;
            
            const days = parseInt(btn.dataset.days) || 0;
            const date = new Date();
            date.setDate(date.getDate() + days);
            dateInput.value = date.toISOString().split('T')[0];
        });
    });

    // Botões de valor rápido
    setupQuickValues();

    // Salvar como template
    const btnSaveTemplate = document.getElementById('btn-save-template');
    if (btnSaveTemplate) {
        btnSaveTemplate.addEventListener('click', saveCurrentAsTemplate);
    }
}

// ==================== ATALHOS DE TECLADO ====================

function setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        // Ctrl+N ou Cmd+N - Novo registro
        if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
            e.preventDefault();
            openModal();
        }
        
        // Ctrl+S ou Cmd+S - Salvar (se modal aberto)
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            const modal = document.getElementById('expense-modal');
            if (modal && modal.classList.contains('active')) {
                e.preventDefault();
                document.getElementById('expense-form')?.requestSubmit();
            }
        }
        
        // Escape - Fechar modal
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal.active').forEach(modal => {
                modal.classList.remove('active');
            });
        }
        
        // Ctrl+B - Backup
        if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
            e.preventDefault();
            exportToJSON();
            showAlert('Backup criado!', 'success');
        }
        
        // Ctrl+F - Focar no campo de busca
        if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
            const searchEl = filterSearch();
            if (searchEl) {
                e.preventDefault();
                searchEl.focus();
            }
        }
    });
}

// ==================== AUTOCOMPLETE ====================

function setupAutocomplete() {
    setupAutocompleteField('expense-affiliate', getUniqueAffiliates);
    setupAutocompleteField('expense-client', getUniqueClients);
    setupAutocompleteField('expense-name', getUniqueNames);
}

function setupAutocompleteField(inputId, getSuggestionsFn) {
    const input = document.getElementById(inputId);
    if (!input) return;

    // Criar container de sugestões
    let suggestionsContainer = input.parentElement.querySelector('.autocomplete-suggestions');
    if (!suggestionsContainer) {
        suggestionsContainer = document.createElement('div');
        suggestionsContainer.className = 'autocomplete-suggestions';
        input.parentElement.style.position = 'relative';
        input.parentElement.appendChild(suggestionsContainer);
    }

    input.addEventListener('input', () => {
        const value = input.value.toLowerCase().trim();
        if (value.length < 1) {
            suggestionsContainer.innerHTML = '';
            suggestionsContainer.style.display = 'none';
            return;
        }

        const suggestions = getSuggestionsFn()
            .filter(s => s.toLowerCase().includes(value))
            .slice(0, 5);

        if (suggestions.length === 0) {
            suggestionsContainer.style.display = 'none';
            return;
        }

        suggestionsContainer.innerHTML = suggestions
            .map(s => `<div class="autocomplete-item">${escapeHtml(s)}</div>`)
            .join('');
        suggestionsContainer.style.display = 'block';

        suggestionsContainer.querySelectorAll('.autocomplete-item').forEach(item => {
            item.addEventListener('click', () => {
                input.value = item.textContent;
                suggestionsContainer.style.display = 'none';
            });
        });
    });

    input.addEventListener('blur', () => {
        setTimeout(() => {
            suggestionsContainer.style.display = 'none';
        }, 200);
    });
}

// ==================== VALORES RÁPIDOS ====================

function setupQuickValues() {
    const container = document.getElementById('quick-values');
    if (!container) return;

    const frequentValues = getFrequentValues();
    if (frequentValues.length === 0) {
        container.style.display = 'none';
        return;
    }

    container.innerHTML = `
        <label class="form-label">Valores frequentes:</label>
        <div class="quick-values-btns">
            ${frequentValues.map(v => `
                <button type="button" class="btn btn-sm btn-outline quick-value-btn" data-value="${v}">
                    R$ ${formatCurrency(v)}
                </button>
            `).join('')}
        </div>
    `;

    container.querySelectorAll('.quick-value-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const valueInput = document.getElementById('expense-value');
            if (valueInput) {
                valueInput.value = btn.dataset.value;
            }
        });
    });
}

// ==================== TEMPLATES ====================

function openTemplatesModal() {
    const modal = document.getElementById('templates-modal');
    if (!modal) return;

    const templates = getTemplates();
    const container = document.getElementById('templates-list');
    
    if (templates.length === 0) {
        container.innerHTML = '<p class="empty-state">Nenhum template salvo. Crie um registro e clique em "Salvar como Template".</p>';
    } else {
        container.innerHTML = templates.map(t => `
            <div class="template-item">
                <div class="template-info">
                    <strong>${escapeHtml(t.nome)}</strong>
                    ${t.valor ? `<span>R$ ${formatCurrency(t.valor)}</span>` : ''}
                    ${t.afiliado ? `<span>• ${escapeHtml(t.afiliado)}</span>` : ''}
                </div>
                <div class="template-actions">
                    <button class="btn btn-sm" onclick="useTemplate('${t.id}')">Usar</button>
                    <button class="btn btn-sm btn-danger" onclick="removeTemplate('${t.id}')">🗑️</button>
                </div>
            </div>
        `).join('');
    }

    modal.classList.add('active');
}

function useTemplate(id) {
    const templates = getTemplates();
    const template = templates.find(t => t.id === id);
    if (!template) return;

    // Fechar modal de templates
    document.getElementById('templates-modal')?.classList.remove('active');

    // Abrir modal de registro com dados do template
    openModal();
    
    setTimeout(() => {
        if (template.nome) document.getElementById('expense-name').value = template.nome;
        if (template.valor) document.getElementById('expense-value').value = template.valor;
        if (template.afiliado) document.getElementById('expense-affiliate').value = template.afiliado;
        if (template.cliente) document.getElementById('expense-client').value = template.cliente;
    }, 100);
}

function removeTemplate(id) {
    if (!confirm('Excluir este template?')) return;
    deleteTemplate(id);
    openTemplatesModal(); // Recarregar lista
    showAlert('Template excluído!', 'success');
}

function saveCurrentAsTemplate() {
    const nome = document.getElementById('expense-name')?.value.trim();
    const valor = document.getElementById('expense-value')?.value;
    const afiliado = document.getElementById('expense-affiliate')?.value.trim();
    const cliente = document.getElementById('expense-client')?.value.trim();

    if (!nome) {
        showAlert('Preencha o nome para salvar como template', 'error');
        return;
    }

    saveTemplate({ nome, valor, afiliado, cliente });
    showAlert('Template salvo com sucesso!', 'success');
}

// ==================== REGISTRO EM LOTE ====================

function openBatchModal() {
    const modal = document.getElementById('batch-modal');
    if (!modal) return;

    // Limpar textarea
    const textarea = document.getElementById('batch-data');
    if (textarea) {
        textarea.value = '';
        textarea.placeholder = `Cole aqui os registros (um por linha):
Nome; Valor; Data; Afiliado; Cliente

Exemplo:
Venda Produto A; 150.00; 2024-01-15; João Silva; Cliente 1
Comissão; 500; 2024-01-20; Maria Santos;`;
    }

    modal.classList.add('active');

    // Setup do botão de processar
    const btnProcess = document.getElementById('btn-process-batch');
    if (btnProcess) {
        btnProcess.onclick = processBatch;
    }
}

function processBatch() {
    const textarea = document.getElementById('batch-data');
    if (!textarea) return;

    const lines = textarea.value.trim().split('\n').filter(l => l.trim());
    if (lines.length === 0) {
        showAlert('Nenhum dado para processar', 'error');
        return;
    }

    const expenses = [];
    const errors = [];

    lines.forEach((line, index) => {
        const parts = line.split(';').map(p => p.trim());
        
        if (parts.length < 4) {
            errors.push(`Linha ${index + 1}: formato inválido`);
            return;
        }

        const [nome, valor, data, afiliado, cliente] = parts;
        
        if (!nome || !valor || !data || !afiliado) {
            errors.push(`Linha ${index + 1}: campos obrigatórios faltando`);
            return;
        }

        const valorNum = parseFloat(valor.replace(',', '.'));
        if (isNaN(valorNum)) {
            errors.push(`Linha ${index + 1}: valor inválido`);
            return;
        }

        expenses.push({
            nome,
            valor: valorNum,
            data: formatDateInput(data) || data,
            afiliado,
            cliente: cliente || ''
        });
    });

    if (expenses.length === 0) {
        showAlert('Nenhum registro válido encontrado', 'error');
        return;
    }

    try {
        addExpensesBatch(expenses);
        showAlert(`${expenses.length} registros adicionados!${errors.length > 0 ? ` (${errors.length} erros)` : ''}`, 'success');
        
        document.getElementById('batch-modal')?.classList.remove('active');
        reload();
    } catch (err) {
        showAlert('Erro ao processar lote', 'error');
    }
}

// ==================== FUNÇÕES PRINCIPAIS ====================

function reload() {
    allExpenses = getExpenses();
    populateAffiliateFilter();
    applyAllFilters();
    setupQuickValues(); // Atualizar valores frequentes
}

function populateAffiliateFilter() {
    const select = filterAffiliate();
    if (!select) return;

    const affiliates = [...new Set(allExpenses.map(e => e.afiliado).filter(Boolean))].sort();
    
    select.innerHTML = '<option value="all">Todos os afiliados</option>';
    affiliates.forEach(a => {
        const opt = document.createElement('option');
        opt.value = a;
        opt.textContent = a;
        select.appendChild(opt);
    });
}

function applyAllFilters() {
    const searchEl = filterSearch();
    const affiliateEl = filterAffiliate();
    const startEl = filterStart();
    const endEl = filterEnd();

    const search = searchEl?.value.trim().toLowerCase() || '';
    const affiliate = affiliateEl?.value || 'all';
    const start = startEl?.value ? new Date(startEl.value + 'T00:00:00') : null;
    const end = endEl?.value ? new Date(endEl.value + 'T23:59:59') : null;

    let filtered = allExpenses.slice();

    if (affiliate && affiliate !== 'all') {
        filtered = filtered.filter(e => e.afiliado === affiliate);
    }

    if (start) {
        filtered = filtered.filter(e => {
            const d = new Date(e.data + 'T00:00:00');
            return d >= start;
        });
    }
    if (end) {
        filtered = filtered.filter(e => {
            const d = new Date(e.data + 'T23:59:59');
            return d <= end;
        });
    }

    if (search) {
        filtered = filtered.filter(e =>
            (e.nome || '').toLowerCase().includes(search) ||
            (e.afiliado || '').toLowerCase().includes(search) ||
            (e.cliente || '').toLowerCase().includes(search) ||
            String(e.valor).includes(search)
        );
    }

    filtered.sort((a, b) => new Date(b.data) - new Date(a.data));

    renderTable(filtered);
    updateTotal(filtered);
}

function renderTable(list) {
    const t = tbody();
    if (!t) return;

    if (!list || list.length === 0) {
        t.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <div class="empty-icon">📊</div>
                    <p>Nenhum registro encontrado</p>
                    <p class="text-muted">Clique em "Novo Registro" ou pressione Ctrl+N</p>
                </td>
            </tr>
        `;
        return;
    }

    t.innerHTML = list.map(item => `
        <tr>
            <td class="id-cell" title="${escapeHtml(item.id)}">${escapeHtml((item.id || '').substring(0, 8))}...</td>
            <td>${escapeHtml(item.nome)}</td>
            <td class="value-cell">R$ ${formatCurrency(item.valor)}</td>
            <td>${formatDate(item.data)}</td>
            <td>${escapeHtml(item.afiliado)}</td>
            <td>${escapeHtml(item.cliente || '-')}</td>
            <td class="actions-cell">
                <button class="btn btn-sm btn-outline" onclick="onDuplicate('${item.id}')" title="Duplicar">
                    📋
                </button>
                <button class="btn btn-sm btn-edit" onclick="onEdit('${item.id}')" title="Editar">
                    ✏️
                </button>
                <button class="btn btn-sm btn-danger" onclick="onDelete('${item.id}')" title="Excluir">
                    🗑️
                </button>
            </td>
        </tr>
    `).join('');
}

function updateTotal(list = null) {
    const arr = list || allExpenses;
    const total = calculateTotal(arr);
    const el = totalValueEl();
    if (el) {
        el.innerHTML = `
            <span class="total-label">Total:</span> 
            <span class="total-amount">R$ ${formatCurrency(total)}</span>
            <span class="total-count">(${arr.length} registros)</span>
        `;
    }
}

function clearFilters() {
    const searchEl = filterSearch();
    const affiliateEl = filterAffiliate();
    const startEl = filterStart();
    const endEl = filterEnd();

    if (searchEl) searchEl.value = '';
    if (affiliateEl) affiliateEl.value = 'all';
    if (startEl) startEl.value = '';
    if (endEl) endEl.value = '';
    
    applyAllFilters();
}

// ==================== MODAL ====================

function openModal() {
    currentEditId = null;
    const modalTitle = document.getElementById('modal-title');
    const form = document.getElementById('expense-form');
    const dateInput = document.getElementById('expense-date');

    if (modalTitle) modalTitle.textContent = 'Novo Registro';
    if (form) form.reset();
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

    const modal = document.getElementById('expense-modal');
    if (modal) modal.classList.add('active');

    // Focar no primeiro campo
    setTimeout(() => {
        document.getElementById('expense-name')?.focus();
    }, 100);
}

function closeModal() {
    const modal = document.getElementById('expense-modal');
    if (modal) modal.classList.remove('active');
    currentEditId = null;
}

function onFormSubmit(e) {
    e.preventDefault();

    const id = document.getElementById('expense-id')?.value;
    const data = {
        nome: document.getElementById('expense-name')?.value.trim(),
        valor: document.getElementById('expense-value')?.value,
        data: document.getElementById('expense-date')?.value,
        afiliado: document.getElementById('expense-affiliate')?.value.trim(),
        cliente: document.getElementById('expense-client')?.value.trim()
    };

    if (!validateExpenseData(data)) {
        showAlert('Por favor, preencha todos os campos obrigatórios', 'error');
        return;
    }

    try {
        if (id) {
            updateExpense(id, data);
            showAlert('Registro atualizado!', 'success');
        } else {
            addExpense(data);
            showAlert('Registro adicionado!', 'success');
        }
        closeModal();
        reload();
    } catch (err) {
        showAlert(err.message || 'Erro ao salvar registro', 'error');
    }
}

function onEdit(id) {
    const expenses = getExpenses();
    const exp = expenses.find(x => x.id === id);
    
    if (!exp) {
        showAlert('Registro não encontrado', 'error');
        return;
    }

    currentEditId = id;
    
    const modalTitle = document.getElementById('modal-title');
    const expenseId = document.getElementById('expense-id');
    const expenseName = document.getElementById('expense-name');
    const expenseValue = document.getElementById('expense-value');
    const expenseDate = document.getElementById('expense-date');
    const expenseAffiliate = document.getElementById('expense-affiliate');
    const expenseClient = document.getElementById('expense-client');

    if (modalTitle) modalTitle.textContent = 'Editar Registro';
    if (expenseId) expenseId.value = exp.id;
    if (expenseName) expenseName.value = exp.nome;
    if (expenseValue) expenseValue.value = exp.valor;
    if (expenseDate) expenseDate.value = formatDateInput(exp.data);
    if (expenseAffiliate) expenseAffiliate.value = exp.afiliado;
    if (expenseClient) expenseClient.value = exp.cliente || '';

    const modal = document.getElementById('expense-modal');
    if (modal) modal.classList.add('active');
}

function onDelete(id) {
    if (!confirm('Tem certeza que deseja excluir este registro?')) return;
    
    try {
        deleteExpense(id);
        showAlert('Registro excluído!', 'success');
        reload();
    } catch (err) {
        showAlert('Erro ao excluir registro', 'error');
    }
}

function onDuplicate(id) {
    try {
        duplicateExpense(id);
        showAlert('Registro duplicado!', 'success');
        reload();
    } catch (err) {
        showAlert('Erro ao duplicar registro', 'error');
    }
}
