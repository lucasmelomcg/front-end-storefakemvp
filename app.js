// ============================================================
// CONFIGURAÇÃO
// ============================================================
const BACKEND_URL = 'http://localhost:8000';
const FAKESTORE_URL = 'https://fakestoreapi.com';

// ============================================================
// ESTADO DA APLICAÇÃO
// ============================================================
let cart = JSON.parse(localStorage.getItem('shopmvp_cart') || '[]');
let productCache = {};          // cache de produtos por ID
let currentProducts = [];       // lista atual de produtos (para ordenação)
let currentCategory = null;     // categoria selecionada
let currentOrderId = null;      // pedido sendo editado/excluído

// ============================================================
// INICIALIZAÇÃO
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    updateCartBadge();
    await loadCategories();
    await loadProducts();
});

// ============================================================
// NAVEGAÇÃO ENTRE SEÇÕES
// ============================================================
function showSection(sectionId) {
    ['produtos', 'pedidos', 'estatisticas'].forEach(id => {
        document.getElementById(`section-${id}`).classList.add('d-none');
    });
    document.getElementById(`section-${sectionId}`).classList.remove('d-none');

    document.querySelectorAll('.nav-link[data-section]').forEach(link => {
        link.classList.toggle('active', link.dataset.section === sectionId);
    });

    if (sectionId === 'pedidos') loadOrders(1);
    if (sectionId === 'estatisticas') loadStats();
}

// ============================================================
// FAKESTORE API — COMPONENTE EXTERNO
// ============================================================

async function loadCategories() {
    try {
        const res = await fetch(`${FAKESTORE_URL}/products/categories`);
        if (!res.ok) throw new Error();
        const categories = await res.json();

        const container = document.getElementById('categoryFilters');
        const allBtn = `<button class="btn btn-primary btn-sm category-btn me-2 mb-1" onclick="filterCategory(null, this)">Todos</button>`;
        const btns = categories.map(cat =>
            `<button class="btn btn-outline-primary btn-sm category-btn me-2 mb-1" onclick="filterCategory('${cat}', this)">${capitalize(cat)}</button>`
        ).join('');
        container.innerHTML = allBtn + btns;
    } catch {
        document.getElementById('categoryFilters').innerHTML =
            '<span class="text-danger small">Erro ao carregar categorias</span>';
    }
}

async function loadProducts(category = null) {
    const grid = document.getElementById('productsGrid');
    grid.innerHTML = `
        <div class="col-12 spinner-overlay">
            <div class="spinner-border text-primary mb-2"></div>
            <span>Buscando produtos na FakeStore API...</span>
        </div>`;

    try {
        const url = category
            ? `${FAKESTORE_URL}/products/category/${encodeURIComponent(category)}`
            : `${FAKESTORE_URL}/products`;

        const res = await fetch(url);
        if (!res.ok) throw new Error();
        currentProducts = await res.json();

        // Armazena no cache por ID
        currentProducts.forEach(p => { productCache[p.id] = p; });

        renderProductGrid(currentProducts);
    } catch {
        grid.innerHTML = `
            <div class="col-12">
                <div class="alert alert-danger">
                    <i class="fas fa-exclamation-circle me-2"></i>
                    Não foi possível carregar os produtos da FakeStore API.
                </div>
            </div>`;
    }
}

function renderProductGrid(products) {
    const sortBy = document.getElementById('sortSelect').value;
    let sorted = [...products];

    if (sortBy === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === 'rating') sorted.sort((a, b) => b.rating.rate - a.rating.rate);

    if (sorted.length === 0) {
        document.getElementById('productsGrid').innerHTML =
            '<div class="col-12"><div class="alert alert-info">Nenhum produto encontrado.</div></div>';
        return;
    }

    document.getElementById('productsGrid').innerHTML = sorted.map(renderProductCard).join('');
}

function renderProductCard(product) {
    const stars = renderStars(product.rating.rate);
    return `
        <div class="col-6 col-md-4 col-lg-3">
            <div class="card h-100 product-card shadow-sm">
                <div class="product-img-wrapper">
                    <img src="${product.image}" alt="${escapeHtml(product.title)}"
                        class="product-img" loading="lazy">
                </div>
                <div class="card-body d-flex flex-column p-3">
                    <p class="product-category text-muted mb-1">${product.category}</p>
                    <h6 class="card-title product-title mb-2">${escapeHtml(product.title)}</h6>
                    <div class="mt-auto">
                        <div class="d-flex align-items-center mb-2">
                            <div class="me-1">${stars}</div>
                            <small class="text-muted">(${product.rating.count})</small>
                        </div>
                        <div class="d-flex justify-content-between align-items-center">
                            <span class="product-price fw-bold">$${product.price.toFixed(2)}</span>
                            <button class="btn btn-primary btn-sm px-3"
                                onclick="addToCart(${product.id})"
                                title="Adicionar ao carrinho">
                                <i class="fas fa-cart-plus"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
}

function filterCategory(category, btn) {
    currentCategory = category;
    document.querySelectorAll('.category-btn').forEach(b => {
        b.classList.remove('btn-primary');
        b.classList.add('btn-outline-primary');
    });
    btn.classList.add('btn-primary');
    btn.classList.remove('btn-outline-primary');
    loadProducts(category);
}

function applySort() {
    renderProductGrid(currentProducts);
}

// ============================================================
// CARRINHO
// ============================================================

function addToCart(productId) {
    const product = productCache[productId];
    if (!product) return;

    const existing = cart.find(item => item.id === productId);
    if (existing) {
        existing.quantity++;
    } else {
        cart.push({ id: product.id, title: product.title, price: product.price,
                    image: product.image, quantity: 1 });
    }
    saveCart();
    updateCartBadge();
    showToast(`Produto adicionado ao carrinho!`, 'success');
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    saveCart();
    updateCartBadge();
    renderCartItems();
}

function changeQty(productId, delta) {
    const item = cart.find(i => i.id === productId);
    if (!item) return;
    item.quantity += delta;
    if (item.quantity <= 0) {
        cart = cart.filter(i => i.id !== productId);
    }
    saveCart();
    updateCartBadge();
    renderCartItems();
}

function saveCart() {
    localStorage.setItem('shopmvp_cart', JSON.stringify(cart));
}

function updateCartBadge() {
    const total = cart.reduce((sum, item) => sum + item.quantity, 0);
    const badge = document.getElementById('cartBadge');
    badge.textContent = total;
    badge.style.display = total > 0 ? 'inline' : 'none';
}

function renderCartItems() {
    const container = document.getElementById('cartItems');
    const totalEl = document.getElementById('cartTotal');

    if (cart.length === 0) {
        container.innerHTML = `
            <div class="text-center text-muted py-5">
                <i class="fas fa-shopping-cart fa-3x mb-3 opacity-25"></i>
                <p>Seu carrinho está vazio</p>
            </div>`;
        totalEl.textContent = '$0.00';
        return;
    }

    container.innerHTML = cart.map(item => `
        <div class="d-flex align-items-start gap-2 mb-3 p-2 border rounded bg-white">
            <img src="${item.image}" alt="" class="cart-item-img flex-shrink-0">
            <div class="flex-grow-1 overflow-hidden">
                <p class="cart-item-title mb-1">${escapeHtml(item.title)}</p>
                <p class="mb-1 text-primary fw-bold small">
                    $${(item.price * item.quantity).toFixed(2)}
                    <span class="text-muted fw-normal">($${item.price.toFixed(2)} cada)</span>
                </p>
                <div class="d-flex align-items-center gap-1">
                    <button class="btn btn-outline-secondary btn-sm py-0 px-2 lh-1"
                        onclick="changeQty(${item.id}, -1)">−</button>
                    <span class="px-2 fw-semibold">${item.quantity}</span>
                    <button class="btn btn-outline-secondary btn-sm py-0 px-2 lh-1"
                        onclick="changeQty(${item.id}, 1)">+</button>
                </div>
            </div>
            <button class="btn btn-sm btn-outline-danger flex-shrink-0"
                onclick="removeFromCart(${item.id})">
                <i class="fas fa-trash"></i>
            </button>
        </div>`).join('');

    const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    totalEl.textContent = `$${total.toFixed(2)}`;
}

// ============================================================
// CHECKOUT — POST /pedidos (BACKEND)
// ============================================================

function openCheckout() {
    if (cart.length === 0) {
        showToast('Adicione produtos ao carrinho primeiro!', 'warning');
        return;
    }

    const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

    document.getElementById('checkoutSummary').innerHTML = `
        <div class="d-flex justify-content-between">
            <span><i class="fas fa-box me-1 text-muted"></i>${itemCount} item(s)</span>
            <strong class="text-primary">Total: $${total.toFixed(2)}</strong>
        </div>`;

    new bootstrap.Modal(document.getElementById('checkoutModal')).show();
}

async function handleCheckout() {
    const nome = document.getElementById('clienteNome').value.trim();
    const email = document.getElementById('clienteEmail').value.trim();

    if (!nome || !email) {
        showToast('Preencha nome e e-mail', 'warning');
        return;
    }

    const pedido = {
        cliente_nome: nome,
        cliente_email: email,
        itens: cart.map(item => ({
            produto_id: item.id,
            titulo: item.title,
            preco: item.price,
            quantidade: item.quantity,
            imagem: item.image
        })),
        total: cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
    };

    const btn = document.getElementById('btnConfirmCheckout');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Processando...';

    try {
        const res = await fetch(`${BACKEND_URL}/pedidos/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pedido)
        });

        if (!res.ok) throw new Error(await res.text());

        cart = [];
        saveCart();
        updateCartBadge();

        bootstrap.Modal.getInstance(document.getElementById('checkoutModal')).hide();
        const offcanvas = bootstrap.Offcanvas.getInstance(document.getElementById('cartOffcanvas'));
        if (offcanvas) offcanvas.hide();

        document.getElementById('clienteNome').value = '';
        document.getElementById('clienteEmail').value = '';

        showToast('Pedido realizado com sucesso!', 'success');
        showSection('pedidos');
    } catch {
        showToast('Erro ao criar pedido. O backend está rodando?', 'danger');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-check me-1"></i>Confirmar Pedido';
    }
}

// ============================================================
// PEDIDOS — GET /pedidos (BACKEND)
// ============================================================

async function loadOrders(page = 1) {
    const status = document.getElementById('statusFilter').value;
    const container = document.getElementById('ordersContainer');
    container.innerHTML = `
        <div class="spinner-overlay">
            <div class="spinner-border text-primary mb-2"></div>
            <span>Carregando pedidos...</span>
        </div>`;

    try {
        let url = `${BACKEND_URL}/pedidos/?page=${page}&limit=5`;
        if (status) url += `&status=${status}`;

        const res = await fetch(url);
        if (!res.ok) throw new Error();
        const data = await res.json();

        if (data.data.length === 0) {
            container.innerHTML = `
                <div class="alert alert-info">
                    <i class="fas fa-info-circle me-2"></i>Nenhum pedido encontrado.
                </div>`;
            document.getElementById('paginationContainer').innerHTML = '';
            return;
        }

        container.innerHTML = data.data.map(renderOrderCard).join('');
        renderPagination(data.page, data.pages);
    } catch {
        container.innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-exclamation-circle me-2"></i>
                Erro ao carregar pedidos. Verifique se o backend está rodando em
                <code>${BACKEND_URL}</code>.
            </div>`;
    }
}

function renderOrderCard(order) {
    const statusInfo = getStatusInfo(order.status);
    const date = new Date(order.criado_em).toLocaleString('pt-BR');
    const updated = new Date(order.atualizado_em).toLocaleString('pt-BR');

    const itemsHtml = order.itens.map(item => `
        <div class="d-flex align-items-center gap-2 mb-1">
            <img src="${item.imagem}" alt="" class="order-item-img">
            <small class="text-muted">
                ${escapeHtml(item.titulo.substring(0, 40))}...
                <span class="badge bg-secondary">x${item.quantidade}</span>
            </small>
        </div>`).join('');

    return `
        <div class="card order-card shadow-sm mb-3" id="order-${order.id}">
            <div class="card-header d-flex justify-content-between align-items-center bg-white">
                <div>
                    <strong class="text-dark">Pedido #${order.id}</strong>
                    <small class="text-muted ms-2">
                        <i class="fas fa-calendar me-1"></i>${date}
                    </small>
                </div>
                <span class="badge status-badge ${statusInfo.cls}">
                    ${statusInfo.icon} ${capitalize(order.status)}
                </span>
            </div>
            <div class="card-body">
                <div class="row g-3">
                    <div class="col-md-7">
                        <p class="mb-1">
                            <i class="fas fa-user text-muted me-1"></i>
                            <strong>${escapeHtml(order.cliente_nome)}</strong>
                        </p>
                        <p class="mb-2 text-muted small">
                            <i class="fas fa-envelope me-1"></i>${escapeHtml(order.cliente_email)}
                        </p>
                        <div class="mt-2">${itemsHtml}</div>
                    </div>
                    <div class="col-md-5">
                        <div class="text-md-end">
                            <p class="fs-5 fw-bold text-primary mb-1">
                                $${order.total.toFixed(2)}
                            </p>
                            <small class="text-muted d-block mb-3">
                                Atualizado: ${updated}
                            </small>
                            <div class="d-flex gap-2 justify-content-md-end">
                                <button class="btn btn-outline-primary btn-sm"
                                    onclick="openUpdateModal(${order.id}, '${order.status}')">
                                    <i class="fas fa-edit me-1"></i>Atualizar
                                </button>
                                <button class="btn btn-outline-danger btn-sm"
                                    onclick="confirmDelete(${order.id})">
                                    <i class="fas fa-trash me-1"></i>Excluir
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
}

function renderPagination(current, total) {
    if (total <= 1) {
        document.getElementById('paginationContainer').innerHTML = '';
        return;
    }
    const items = Array.from({ length: total }, (_, i) => i + 1).map(i => `
        <li class="page-item ${i === current ? 'active' : ''}">
            <button class="page-link" onclick="loadOrders(${i})">${i}</button>
        </li>`).join('');

    document.getElementById('paginationContainer').innerHTML = `
        <nav><ul class="pagination justify-content-center">${items}</ul></nav>`;
}

// ============================================================
// ATUALIZAR PEDIDO — PUT /pedidos/{id} (BACKEND)
// ============================================================

function openUpdateModal(orderId, currentStatus) {
    currentOrderId = orderId;
    document.getElementById('newStatus').value = currentStatus;
    new bootstrap.Modal(document.getElementById('updateOrderModal')).show();
}

async function handleUpdateOrder() {
    const newStatus = document.getElementById('newStatus').value;

    try {
        const res = await fetch(`${BACKEND_URL}/pedidos/${currentOrderId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });
        if (!res.ok) throw new Error();

        bootstrap.Modal.getInstance(document.getElementById('updateOrderModal')).hide();
        showToast('Status do pedido atualizado!', 'success');
        loadOrders();
    } catch {
        showToast('Erro ao atualizar pedido', 'danger');
    }
}

// ============================================================
// EXCLUIR PEDIDO — DELETE /pedidos/{id} (BACKEND)
// ============================================================

function confirmDelete(orderId) {
    currentOrderId = orderId;
    document.getElementById('deleteOrderLabel').textContent = `Pedido #${orderId}`;
    new bootstrap.Modal(document.getElementById('deleteConfirmModal')).show();
}

async function deleteOrder() {
    try {
        const res = await fetch(`${BACKEND_URL}/pedidos/${currentOrderId}`, {
            method: 'DELETE'
        });
        if (!res.ok) throw new Error();

        bootstrap.Modal.getInstance(document.getElementById('deleteConfirmModal')).hide();
        showToast('Pedido excluído com sucesso!', 'success');
        loadOrders();
    } catch {
        showToast('Erro ao excluir pedido', 'danger');
    }
}

// ============================================================
// ESTATÍSTICAS — GET /stats (BACKEND)
// ============================================================

async function loadStats() {
    const container = document.getElementById('statsContainer');
    container.innerHTML = `
        <div class="spinner-overlay">
            <div class="spinner-border text-primary mb-2"></div>
            <span>Carregando estatísticas...</span>
        </div>`;

    try {
        const res = await fetch(`${BACKEND_URL}/stats/`);
        if (!res.ok) throw new Error();
        const s = await res.json();

        const statusBadges = Object.entries(s.por_status).length > 0
            ? Object.entries(s.por_status).map(([st, count]) => {
                const info = getStatusInfo(st);
                return `<span class="badge ${info.cls} fs-6 p-2 me-2 mb-2">
                    ${info.icon} ${capitalize(st)}: <strong>${count}</strong>
                </span>`;
            }).join('')
            : '<p class="text-muted mb-0">Nenhum pedido ainda.</p>';

        container.innerHTML = `
            <div class="row g-4 mb-4">
                <div class="col-md-4">
                    <div class="card stat-card shadow text-center p-4"
                        style="background:#212529">
                        <i class="fas fa-shopping-bag fa-2x mb-2 opacity-75"></i>
                        <div class="display-5 fw-bold">${s.total_pedidos}</div>
                        <div class="opacity-75">Total de Pedidos</div>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="card stat-card shadow text-center p-4"
                        style="background:#212529">
                        <i class="fas fa-dollar-sign fa-2x mb-2 opacity-75"></i>
                        <div class="display-5 fw-bold">$${s.total_receita.toFixed(2)}</div>
                        <div class="opacity-75">Receita Total</div>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="card stat-card shadow text-center p-4"
                        style="background:#212529">
                        <i class="fas fa-chart-line fa-2x mb-2 opacity-75"></i>
                        <div class="display-5 fw-bold">$${s.ticket_medio.toFixed(2)}</div>
                        <div class="opacity-75">Ticket Médio</div>
                    </div>
                </div>
            </div>
            <div class="card shadow-sm">
                <div class="card-header bg-white fw-semibold">
                    <i class="fas fa-tags me-2 text-primary"></i>Distribuição por Status
                </div>
                <div class="card-body">${statusBadges}</div>
            </div>`;
    } catch {
        container.innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-exclamation-circle me-2"></i>
                Erro ao carregar estatísticas. Verifique se o backend está em
                <code>${BACKEND_URL}</code>.
            </div>`;
    }
}

// ============================================================
// UTILITÁRIOS
// ============================================================

function showToast(message, type = 'success') {
    const el = document.getElementById('liveToast');
    const body = document.getElementById('toastBody');
    el.className = `toast align-items-center text-bg-${type} border-0`;
    body.textContent = message;
    bootstrap.Toast.getOrCreateInstance(el, { delay: 3000 }).show();
}

function getStatusInfo(status) {
    const map = {
        pendente:     { cls: 'bg-warning text-dark', icon: '' },
        processando:  { cls: 'bg-info text-dark',    icon: '🔄' },
        enviado:      { cls: 'bg-primary',            icon: '🚚' },
        entregue:     { cls: 'bg-success',            icon: '✅' },
        cancelado:    { cls: 'bg-danger',             icon: '❌' }
    };
    return map[status] || { cls: 'bg-secondary', icon: '❓' };
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function renderStars(rating) {
    return Array.from({ length: 5 }, (_, i) => {
        if (i + 1 <= Math.floor(rating))
            return '<i class="fas fa-star text-warning" style="font-size:.7rem"></i>';
        if (i < rating)
            return '<i class="fas fa-star-half-alt text-warning" style="font-size:.7rem"></i>';
        return '<i class="far fa-star text-warning" style="font-size:.7rem"></i>';
    }).join('');
}
