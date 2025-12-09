// Utility Functions

// Escapar HTML para prevenir XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}

// Formatar valor como moeda
function formatCurrency(value) {
    const num = parseFloat(value) || 0;
    return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Formatar data de YYYY-MM-DD para DD/MM/YYYY
function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString + 'T00:00:00');
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString('pt-BR');
}

// Formatar data para input (YYYY-MM-DD)
function formatDateInput(dateString) {
    if (!dateString) return '';
    // Se já está no formato correto
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return dateString;
    // Tentar converter de DD/MM/YYYY
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateString)) {
        const [day, month, year] = dateString.split('/');
        return `${year}-${month}-${day}`;
    }
    // Tentar criar data e formatar
    const date = new Date(dateString);
    if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0];
    }
    return '';
}

// Validar dados do registro
function validateExpenseData(expense) {
    if (!expense.nome || expense.nome.trim() === '') return false;
    if (expense.valor === undefined || expense.valor === null || expense.valor === '') return false;
    if (!expense.data) return false;
    if (!expense.afiliado || expense.afiliado.trim() === '') return false;
    
    const valor = parseFloat(expense.valor);
    if (isNaN(valor) || valor < 0) return false;
    
    return true;
}

// Mostrar alerta/notificação
function showAlert(message, type = 'success') {
    // Remover alertas existentes
    const existing = document.querySelectorAll('.alert');
    existing.forEach(el => el.remove());

    const alertBox = document.createElement('div');
    alertBox.className = `alert alert-${type}`;
    alertBox.innerHTML = `
        <span>${escapeHtml(message)}</span>
        <button class="alert-close" onclick="this.parentElement.remove()">×</button>
    `;
    document.body.appendChild(alertBox);

    setTimeout(() => {
        if (alertBox.parentElement) {
            alertBox.style.animation = 'slideOut 0.3s ease forwards';
            setTimeout(() => alertBox.remove(), 300);
        }
    }, 4000);
}

// Calcular total dos registros
function calculateTotal(expenses) {
    return expenses.reduce((sum, expense) => sum + (parseFloat(expense.valor) || 0), 0);
}

// Calcular registros do mês atual
function calculateMonthlyExpenses(expenses) {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    return expenses
        .filter(expense => {
            const date = new Date(expense.data);
            return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
        })
        .reduce((sum, expense) => sum + (parseFloat(expense.valor) || 0), 0);
}

// Agrupar por afiliado
function groupByAffiliate(expenses) {
    const grouped = {};
    expenses.forEach(expense => {
        const affiliate = expense.afiliado || 'Não informado';
        if (!grouped[affiliate]) {
            grouped[affiliate] = 0;
        }
        grouped[affiliate] += parseFloat(expense.valor) || 0;
    });
    return grouped;
}

// Obter registros recentes (ordenados por data decrescente)
function getRecentExpenses(expenses, limit = 5) {
    return expenses
        .slice()
        .sort((a, b) => new Date(b.data) - new Date(a.data))
        .slice(0, limit);
}

// Obter data de um item (compatibilidade com diferentes formatos)
function getExpenseDate(item) {
    return item.data || item.data_lucro || item.data_gasto || item.date || null;
}

// Debounce para evitar chamadas excessivas
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}
