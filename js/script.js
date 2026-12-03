document.addEventListener("DOMContentLoaded", () => {
    const isAdminPage = Boolean(document.getElementById("add-product-form"));
    const apiPrefix = isAdminPage ? "../api" : "api";

    let products = [];
    let cart = JSON.parse(localStorage.getItem("techstore_cart") || "[]");
    let selectedCategory = "Semua";
    let searchQuery = "";

    const formatRupiah = (amount) => "Rp " + Number(amount || 0).toLocaleString("id-ID");

    const formatStars = (rating) => {
        const rounded = Math.round(Number(rating || 0));
        return "★".repeat(Math.max(0, Math.min(5, rounded))) + "☆".repeat(Math.max(0, 5 - rounded));
    };

    const showToast = (message) => {
        const toast = document.getElementById("toast");
        if (!toast) {
            alert(message);
            return;
        }
        toast.textContent = message;
        toast.classList.remove("hidden");
        clearTimeout(showToast.timer);
        showToast.timer = setTimeout(() => toast.classList.add("hidden"), 3000);
    };

    const saveCart = () => {
        localStorage.setItem("techstore_cart", JSON.stringify(cart));
        updateCartUI();
    };

    const getProductById = (id) => products.find((p) => Number(p.id) === Number(id));

    const escapeHtml = (str) => {
        const div = document.createElement("div");
        div.textContent = String(str ?? "");
        return div.innerHTML;
    };

    const addToCart = (productId) => {
        const product = getProductById(productId);
        if (!product) return;

        if (product.stok <= 0) {
            showToast("Stok produk sedang habis.");
            return;
        }

        const existing = cart.find((item) => Number(item.id) === Number(productId));
        const currentQty = existing ? existing.qty : 0;

        if (currentQty + 1 > product.stok) {
            showToast(`Maksimal pembelian ${product.stok} unit sesuai stok.`);
            return;
        }

        if (existing) {
            existing.qty += 1;
        } else {
            cart.push({
                id: product.id,
                name: product.nama_produk,
                price: product.harga,
                qty: 1
            });
        }

        saveCart();
        showToast(`"${product.nama_produk}" ditambahkan ke keranjang.`);
    };

    const changeCartQty = (index, delta) => {
        const item = cart[index];
        if (!item) return;

        const product = getProductById(item.id);
        const nextQty = item.qty + delta;

        if (nextQty <= 0) {
            cart.splice(index, 1);
        } else if (product && nextQty > product.stok) {
            showToast(`Stok tersedia hanya ${product.stok} unit.`);
            return;
        } else {
            item.qty = nextQty;
        }

        saveCart();
    };

    const removeCartItem = (index) => {
        cart.splice(index, 1);
        saveCart();
    };

    const updateCartUI = () => {
        const cartCount = document.getElementById("cart-count");
        const cartItemsEl = document.getElementById("cart-items");
        const cartTotalEl = document.getElementById("cart-total");

        const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
        const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

        if (cartCount) cartCount.textContent = totalQty;
        if (cartTotalEl) cartTotalEl.textContent = formatRupiah(totalPrice);
        if (!cartItemsEl) return;

        if (cart.length === 0) {
            cartItemsEl.innerHTML = `<li class="muted-text">Keranjang belanja masih kosong.</li>`;
            return;
        }

        cartItemsEl.innerHTML = "";
        cart.forEach((item, idx) => {
            const li = document.createElement("li");
            li.className = "cart-item";
            li.innerHTML = `
                <div>
                    <div><strong>${escapeHtml(item.name)}</strong></div>
                    <div class="muted-text">${formatRupiah(item.price)} × ${item.qty} = <strong>${formatRupiah(item.price * item.qty)}</strong></div>
                </div>
                <div class="qty-controls">
                    <button type="button" class="qty-btn dec-btn" data-index="${idx}">-</button>
                    <span>${item.qty}</span>
                    <button type="button" class="qty-btn inc-btn" data-index="${idx}">+</button>
                    <button type="button" class="remove-btn del-btn" data-index="${idx}">Hapus</button>
                </div>
            `;
            cartItemsEl.appendChild(li);
        });

        cartItemsEl.querySelectorAll(".dec-btn").forEach((btn) => {
            btn.addEventListener("click", () => changeCartQty(Number(btn.dataset.index), -1));
        });
        cartItemsEl.querySelectorAll(".inc-btn").forEach((btn) => {
            btn.addEventListener("click", () => changeCartQty(Number(btn.dataset.index), 1));
        });
        cartItemsEl.querySelectorAll(".del-btn").forEach((btn) => {
            btn.addEventListener("click", () => removeCartItem(Number(btn.dataset.index)));
        });
    };

    const setSelectedCategory = (category) => {
        selectedCategory = category;
        const selectEl = document.getElementById("category-select");
        if (selectEl) selectEl.value = category;
        renderCategoryButtons();
        renderProducts();
    };

    const renderCategoryButtons = () => {
        const container = document.getElementById("category-filters");
        const selectEl = document.getElementById("category-select");
        if (!container && !selectEl) return;

        const categories = ["Semua", ...new Set(products.map((p) => p.kategori).filter(Boolean))];

        if (container) {
            container.innerHTML = "";
            categories.forEach((cat) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = `filter-btn ${cat === selectedCategory ? "active" : ""}`;
                btn.textContent = cat;
                btn.addEventListener("click", () => setSelectedCategory(cat));
                container.appendChild(btn);
            });
        }

        if (selectEl) {
            selectEl.innerHTML = categories
                .map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat === "Semua" ? "Semua Kategori" : cat)}</option>`)
                .join("");
            selectEl.value = selectedCategory;
        }
    };

    const submitProductRating = async (productId, ratingValue) => {
        try {
            const res = await fetch(`${apiPrefix}/rating.php`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ product_id: productId, rating: ratingValue })
            });
            const data = await res.json();
            showToast(data.message);

            if (data.status === "success") {
                const target = getProductById(productId);
                if (target) {
                    target.rating = data.rating;
                    target.jumlah_ulasan = data.jumlah_ulasan;
                }
                renderProducts();
                openDetailModal(productId);
            }
        } catch {
            showToast("Gagal mengirim rating produk.");
        }
    };

    const openDetailModal = (productId) => {
        const product = getProductById(productId);
        const modal = document.getElementById("detail-modal");
        const body = document.getElementById("detail-body");
        if (!product || !modal || !body) return;

        body.innerHTML = `
            <div class="detail-layout">
                <img src="${escapeHtml(product.gambar)}" alt="${escapeHtml(product.nama_produk)}">
                <div>
                    <span class="badge">${escapeHtml(product.kategori)}</span>
                    <h2 style="margin-top: 0.35rem;">${escapeHtml(product.nama_produk)}</h2>
                    <div class="rating-text" style="margin: 0.4rem 0;">
                        <span class="star-icon">${formatStars(product.rating)}</span>
                        ${Number(product.rating).toFixed(1)} (${product.jumlah_ulasan} ulasan)
                    </div>
                    <p class="price" style="margin: 0.5rem 0;">${formatRupiah(product.harga)}</p>
                    <p class="stock" style="margin-bottom: 0.75rem;">Stok tersedia: ${product.stok} unit</p>
                    <p class="muted-text" style="margin-bottom: 1.1rem;">${escapeHtml(product.deskripsi)}</p>
                    <button type="button" class="primary-btn" id="detail-add-btn" ${product.stok <= 0 ? "disabled" : ""}>
                        ${product.stok > 0 ? "+ Tambah ke Keranjang" : "Stok Habis"}
                    </button>
                </div>
            </div>
            <div class="rating-box">
                <strong>Beri Rating Produk Ini:</strong>
                <div class="star-buttons">
                    ${[1, 2, 3, 4, 5]
                        .map((star) => `<button type="button" class="rate-btn" data-star="${star}">${star} ★</button>`)
                        .join("")}
                </div>
            </div>
        `;

        document.getElementById("detail-add-btn")?.addEventListener("click", () => {
            addToCart(product.id);
            modal.classList.add("hidden");
        });

        body.querySelectorAll(".rate-btn").forEach((btn) => {
            btn.addEventListener("click", () => submitProductRating(product.id, Number(btn.dataset.star)));
        });

        modal.classList.remove("hidden");
    };

    const renderProducts = () => {
        const grid = document.getElementById("product-grid");
        const emptyState = document.getElementById("empty-state");
        const countLabel = document.getElementById("product-count");
        if (!grid) return;

        const filtered = products.filter((p) => {
            const matchCat = selectedCategory === "Semua" || p.kategori === selectedCategory;
            const q = searchQuery.toLowerCase().trim();
            const matchSearch =
                !q ||
                p.nama_produk.toLowerCase().includes(q) ||
                p.deskripsi.toLowerCase().includes(q) ||
                p.kategori.toLowerCase().includes(q);
            return matchCat && matchSearch;
        });

        if (countLabel) {
            countLabel.textContent = `Menampilkan ${filtered.length} dari ${products.length} produk`;
        }

        if (filtered.length === 0) {
            grid.innerHTML = "";
            if (emptyState) emptyState.classList.remove("hidden");
            return;
        }

        if (emptyState) emptyState.classList.add("hidden");
        grid.innerHTML = "";

        filtered.forEach((p) => {
            const card = document.createElement("article");
            card.className = "product-card";
            card.innerHTML = `
                <img src="${escapeHtml(p.gambar)}" alt="${escapeHtml(p.nama_produk)}">
                <div class="product-body">
                    <div class="card-top">
                        <span class="badge">${escapeHtml(p.kategori)}</span>
                        <span class="rating-text">
                            <span class="star-icon">★</span> ${Number(p.rating).toFixed(1)} (${p.jumlah_ulasan})
                        </span>
                    </div>
                    <h3 class="product-title">${escapeHtml(p.nama_produk)}</h3>
                    <p class="product-desc">${escapeHtml(p.deskripsi)}</p>
                    <div class="product-meta">
                        <span class="price">${formatRupiah(p.harga)}</span>
                        <span class="stock">Stok: ${p.stok}</span>
                    </div>
                    <div class="card-actions">
                        <button type="button" class="primary-btn add-btn" data-id="${p.id}" ${p.stok <= 0 ? "disabled" : ""}>
                            ${p.stok > 0 ? "+ Keranjang" : "Habis"}
                        </button>
                        <button type="button" class="outline-btn detail-btn" data-id="${p.id}">Detail & Rating</button>
                    </div>
                </div>
            `;
            grid.appendChild(card);
        });

        grid.querySelectorAll(".add-btn").forEach((btn) => {
            btn.addEventListener("click", () => addToCart(Number(btn.dataset.id)));
        });

        grid.querySelectorAll(".detail-btn").forEach((btn) => {
            btn.addEventListener("click", () => openDetailModal(Number(btn.dataset.id)));
        });
    };

    const fetchProducts = async () => {
        try {
            const res = await fetch(`${apiPrefix}/produk.php`);
            const data = await res.json();
            if (data.status === "success") {
                products = data.data;
                renderCategoryButtons();
                renderProducts();
            } else {
                showToast(data.message || "Gagal memuat produk.");
            }
        } catch {
            showToast("Tidak dapat terhubung ke server PHP.");
        }
    };

    const renderOrdersInto = (orders, targetEl) => {
        if (!targetEl) return;
        if (!orders || orders.length === 0) {
            targetEl.innerHTML = `<p class="muted-text">Belum ada pesanan masuk.</p>`;
            return;
        }

        targetEl.innerHTML = "";
        orders.forEach((ord) => {
            const itemsText = (ord.items || [])
                .map((i) => `${escapeHtml(i.name)} (x${i.qty})`)
                .join(", ");

            const card = document.createElement("div");
            card.className = "order-card";
            card.innerHTML = `
                <div class="order-header">
                    <span>Pesanan #${ord.id} — ${escapeHtml(ord.nama_pembeli)}</span>
                    <span class="price">${formatRupiah(ord.total_harga)}</span>
                </div>
                <div class="muted-text">HP: ${escapeHtml(ord.no_hp)} | Bayar: ${escapeHtml(ord.metode_bayar)} | ${escapeHtml(ord.tanggal_pesan)}</div>
                <div style="margin-top: 0.35rem; font-size: 0.88rem;">Alamat: ${escapeHtml(ord.alamat)}</div>
                <div style="margin-top: 0.3rem; font-size: 0.88rem;"><strong>Item:</strong> ${itemsText}</div>
            `;
            targetEl.appendChild(card);
        });
    };

    const loadOrders = async (targetId) => {
        const target = document.getElementById(targetId);
        if (!target) return;
        target.innerHTML = `<p class="muted-text">Memuat pesanan...</p>`;

        try {
            const res = await fetch(`${apiPrefix}/pesanan.php`);
            const data = await res.json();
            if (data.status === "success") {
                renderOrdersInto(data.data, target);
            } else {
                target.innerHTML = `<p class="muted-text">${escapeHtml(data.message)}</p>`;
            }
        } catch {
            target.innerHTML = `<p class="muted-text">Gagal memuat riwayat pesanan.</p>`;
        }
    };

    // Event Listener Halaman Toko
    const searchInput = document.getElementById("search-input");
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            searchQuery = e.target.value;
            renderProducts();
        });
    }

    const categorySelect = document.getElementById("category-select");
    if (categorySelect) {
        categorySelect.addEventListener("change", (e) => setSelectedCategory(e.target.value));
    }

    const cartModal = document.getElementById("cart-modal");
    const detailModal = document.getElementById("detail-modal");
    const ordersModal = document.getElementById("orders-modal");

    document.getElementById("cart-btn")?.addEventListener("click", () => {
        updateCartUI();
        cartModal?.classList.remove("hidden");
    });
    document.getElementById("close-cart")?.addEventListener("click", () => cartModal?.classList.add("hidden"));
    document.getElementById("close-detail")?.addEventListener("click", () => detailModal?.classList.add("hidden"));

    document.getElementById("orders-btn")?.addEventListener("click", () => {
        ordersModal?.classList.remove("hidden");
        loadOrders("orders-list");
    });
    document.getElementById("close-orders")?.addEventListener("click", () => ordersModal?.classList.add("hidden"));

    [cartModal, detailModal, ordersModal].forEach((modal) => {
        modal?.addEventListener("click", (e) => {
            if (e.target === modal) modal.classList.add("hidden");
        });
    });

    const checkoutForm = document.getElementById("checkout-form");
    if (checkoutForm) {
        checkoutForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (cart.length === 0) {
                showToast("Keranjang masih kosong.");
                return;
            }

            const submitBtn = document.getElementById("submit-order-btn");
            if (submitBtn) submitBtn.disabled = true;

            const payload = {
                nama: document.getElementById("buyer-name").value.trim(),
                no_hp: document.getElementById("buyer-phone").value.trim(),
                alamat: document.getElementById("buyer-address").value.trim(),
                metode_bayar: document.getElementById("payment-method").value,
                items: cart
            };

            try {
                const res = await fetch(`${apiPrefix}/checkout.php`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                const result = await res.json();
                showToast(result.message);

                if (result.status === "success") {
                    cart = [];
                    saveCart();
                    checkoutForm.reset();
                    cartModal?.classList.add("hidden");
                    await fetchProducts();
                }
            } catch {
                showToast("Terjadi kesalahan saat mengirim pesanan.");
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }

    const contactForm = document.getElementById("contact-form");
    if (contactForm) {
        contactForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const payload = {
                nama: document.getElementById("contact-name").value.trim(),
                email: document.getElementById("contact-email").value.trim(),
                subjek: document.getElementById("contact-subject").value.trim(),
                pesan: document.getElementById("contact-message").value.trim()
            };

            try {
                const res = await fetch(`${apiPrefix}/kontak.php`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                const result = await res.json();
                showToast(result.message);
                if (result.status === "success") {
                    contactForm.reset();
                }
            } catch {
                showToast("Gagal mengirim pesan kontak.");
            }
        });
    }

    // Event Listener Halaman Admin
    const addProductForm = document.getElementById("add-product-form");
    if (addProductForm) {
        addProductForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const payload = {
                nama_produk: document.getElementById("prod-name").value.trim(),
                kategori: document.getElementById("prod-category").value,
                harga: Number(document.getElementById("prod-price").value),
                stok: Number(document.getElementById("prod-stock").value),
                rating: Number(document.getElementById("prod-rating").value),
                gambar: document.getElementById("prod-image").value.trim(),
                deskripsi: document.getElementById("prod-desc").value.trim()
            };

            try {
                const res = await fetch(`${apiPrefix}/tambah_produk.php`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                const result = await res.json();
                showToast(result.message);

                if (result.status === "success") {
                    addProductForm.reset();
                    document.getElementById("prod-category").value = "Aksesori";
                    document.getElementById("prod-stock").value = "10";
                    document.getElementById("prod-rating").value = "4.5";
                }
            } catch {
                showToast("Gagal menyimpan produk baru.");
            }
        });

        loadOrders("admin-orders-list");
    }

    updateCartUI();
    fetchProducts();
});
