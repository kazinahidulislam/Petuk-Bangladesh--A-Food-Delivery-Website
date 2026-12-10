// Application State
const state = {
    currentUser: null,
    currentView: 'home',
    foodItems: [],
    cart: [],
    orders: [],
    users: [],
    sellers: [],
    admins: [],
    notifications: [],
    wishlist: [],           // backend wishlist
    selectedLocation: 'ঢাকা',
    isLoggedIn: false,
    userType: null,
    donationFilterOn: false
};

// Admin configuration
const ADMIN_CONFIG = {
    signupCode: 'admin123' // Default admin signup code
};

// Backend API base URL (XAMPP localhost)
const API_BASE = 'http://localhost/petuk-bangladesh/';

// Helper: POST request to PHP API
async function apiPost(endpoint, dataObj) {
    const formData = new FormData();
    for (const key in dataObj) {
        if (dataObj.hasOwnProperty(key)) {
            formData.append(key, dataObj[key]);
        }
    }

    const response = await fetch(API_BASE + endpoint, {
        method: 'POST',
        body: formData
    });

    if (!response.ok) {
        throw new Error('Network/HTTP error: ' + response.status);
    }

    const json = await response.json();
    return json;
}


// ============================================================
// ROLE-BASED AUTHENTICATION SLOTS & HELPERS
// ============================================================

// Switch Role Slot in Login Modal (গ্রাহক / দোকানদার / অ্যাডমিন)
function setLoginRole(role) {
    document.querySelectorAll('#loginModal .auth-role-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.role === role);
    });

    const userTypeInput = document.getElementById('loginUserType');
    if (userTypeInput) userTypeInput.value = role;

    const adminHint = document.getElementById('adminHintBox');
    const sellerHint = document.getElementById('sellerHintBox');
    const customerHint = document.getElementById('customerHintBox');
    const idLabel = document.getElementById('loginIdentifierLabel');
    const idInput = document.getElementById('loginEmail');
    const submitBtn = document.getElementById('loginSubmitBtn');

    if (adminHint) adminHint.style.display = role === 'admin' ? 'flex' : 'none';
    if (sellerHint) sellerHint.style.display = role === 'seller' ? 'flex' : 'none';
    if (customerHint) customerHint.style.display = role === 'customer' ? 'flex' : 'none';

    if (role === 'admin') {
        if (idLabel) idLabel.innerHTML = '<i class="fas fa-shield-alt"></i> অ্যাডমিন ইউজারনেম';
        if (idInput) idInput.placeholder = 'নাহিদ';
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> অ্যাডমিন হিসেবে লগইন করুন';
    } else if (role === 'seller') {
        if (idLabel) idLabel.innerHTML = '<i class="fas fa-store"></i> দোকানদার ইমেইল বা ফোন';
        if (idInput) idInput.placeholder = 'spicy@example.com বা মোবাইল নম্বর';
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> দোকানদার হিসেবে লগইন করুন';
    } else {
        if (idLabel) idLabel.innerHTML = '<i class="fas fa-user"></i> মোবাইল নম্বর বা ইমেইল';
        if (idInput) idInput.placeholder = '01XXX XXXXXX বা ইমেইল';
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> গ্রাহক হিসেবে লগইন করুন';
    }
}

// Switch Role Slot in Signup Modal (গ্রাহক / দোকানদার / অ্যাডমিন)
function setSignupRole(role) {
    document.querySelectorAll('#signupModal .auth-role-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.role === role);
    });

    const signupType = document.getElementById('signupUserType');
    if (signupType) signupType.value = role;

    const sellerField = document.getElementById('sellerTypeField');
    const adminField = document.getElementById('adminCodeField');
    const nameLabel = document.getElementById('signupNameLabel');
    const addrLabel = document.getElementById('signupAddressLabel');
    const submitBtn = document.getElementById('signupSubmitBtn');

    if (sellerField) sellerField.style.display = role === 'seller' ? 'block' : 'none';
    if (adminField) adminField.style.display = role === 'admin' ? 'block' : 'none';

    if (role === 'admin') {
        if (nameLabel) nameLabel.innerHTML = '<i class="fas fa-user-shield"></i> অ্যাডমিন নাম';
        if (addrLabel) addrLabel.innerHTML = '<i class="fas fa-map-marker-alt"></i> অফিস ঠিকানা';
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-user-plus"></i> অ্যাডমিন অ্যাকাউন্ট তৈরি করুন';
    } else if (role === 'seller') {
        if (nameLabel) nameLabel.innerHTML = '<i class="fas fa-store"></i> রেস্তোরাঁ / দোকানের নাম';
        if (addrLabel) addrLabel.innerHTML = '<i class="fas fa-map-marker-alt"></i> দোকানের ঠিকানা';
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-user-plus"></i> দোকানদার অ্যাকাউন্ট তৈরি করুন';
    } else {
        if (nameLabel) nameLabel.innerHTML = '<i class="fas fa-user"></i> আপনার পুরো নাম';
        if (addrLabel) addrLabel.innerHTML = '<i class="fas fa-map-marker-alt"></i> ডেলিভারি ঠিকানা';
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-user-plus"></i> গ্রাহক অ্যাকাউন্ট তৈরি করুন';
    }
}

// Quick autofill credentials for testing
function quickFillCredentials(role) {
    setLoginRole(role);
    const emailField = document.getElementById('loginEmail');
    const pwField = document.getElementById('loginPassword');

    if (role === 'admin') {
        if (emailField) emailField.value = 'নাহিদ';
        if (pwField) pwField.value = 'নাহিদ ১০১০১০';
    } else if (role === 'seller') {
        if (emailField) emailField.value = 'spicy@example.com';
        if (pwField) pwField.value = '123456';
    } else {
        if (emailField) emailField.value = 'rahim@example.com';
        if (pwField) pwField.value = '123456';
    }
}

// Password show/hide toggle
function togglePasswordVisibility(fieldId) {
    const field = document.getElementById(fieldId);
    if (!field) return;
    field.type = field.type === 'password' ? 'text' : 'password';
}

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    loadInitialData();
    showLoadingScreen();
});

// Initialize the application - STRICT NO AUTO-LOGIN
function initializeApp() {
    // 🔹 Sample fallback data লোড
    setFallbackSampleData();

    // সংরক্ষিত লগইন চেক (যদি ব্যবহারকারী পূর্বে লগইন করে থাকেন)
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        try {
            state.currentUser = JSON.parse(savedUser);
            state.isLoggedIn = true;
            state.userType = state.currentUser.type || state.currentUser.role;
            loadWishlistFromStorage();
        } catch (e) {
            state.currentUser = null;
            state.isLoggedIn = false;
            state.userType = null;
        }
    } else {
        // লগইন ছাড়া কাউকে কোনো ড্যাশবোর্ডে স্বয়ংক্রিয়ভাবে ঢুকতে দেওয়া হবে না
        state.currentUser = null;
        state.isLoggedIn = false;
        state.userType = null;
    }

    updateUIForUser();
    
    // ডিফল্টভাবে উন্মুক্ত খাবার মেনু (Home View) প্রদর্শিত হবে
    showView('home');
    
    // Hide loading screen after 600ms
    setTimeout(() => {
        hideLoadingScreen();
    }, 600);
}

// Setup event listeners
function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const view = e.target.closest('.nav-btn').dataset.view;
            showView(view);
        });
    });

    // 🔔 Mobile hamburger menu
    const menuToggle = document.getElementById('menuToggle');
    if (menuToggle) {
        menuToggle.addEventListener('click', () => {
            const navIds = ['customerNav', 'sellerNav', 'adminNav', 'deliveryNav']; // deliveryNav সহ
            navIds.forEach(id => {
                const navEl = document.getElementById(id);
                // যে nav বর্তমানে active (display:flex), শুধু সেটার ওপরেই open টগল করব
                if (navEl && navEl.style.display === 'flex') {
                    navEl.classList.toggle('open');
                }
            });
        });
    }

    // Auth buttons
    document.getElementById('loginBtn').addEventListener('click', () => showModal('loginModal'));
    document.getElementById('signupBtn').addEventListener('click', () => showModal('signupModal'));
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    
    // Modal close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            if (modal) {
                hideModal(modal.id);
            }
        });
    });
    
    // Switch between login and signup
    document.getElementById('switchToSignup').addEventListener('click', (e) => {
        e.preventDefault();
        hideModal('loginModal');
        showModal('signupModal');
    });
    
    document.getElementById('switchToLogin').addEventListener('click', (e) => {
        e.preventDefault();
        hideModal('signupModal');
        showModal('loginModal');
    });
    
    // User type toggle (signup form)
    document.getElementById('signupUserType').addEventListener('change', (e) => {
        const sellerTypeField = document.getElementById('sellerTypeField');
        const adminCodeField = document.getElementById('adminCodeField');
        
        if (sellerTypeField) {
            sellerTypeField.style.display = e.target.value === 'seller' ? 'block' : 'none';
        }
        if (adminCodeField) {
            adminCodeField.style.display = e.target.value === 'admin' ? 'block' : 'none';
        }
    });
    
    // Forms
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('signupForm').addEventListener('submit', handleSignup);
    document.getElementById('profileForm').addEventListener('submit', handleProfileUpdate);
    
    // Cart
    document.getElementById('cartBtn').addEventListener('click', () => showModal('cartModal'));
    document.getElementById('floatingCartBtn').addEventListener('click', () => showModal('cartModal'));
    document.getElementById('placeOrderBtn').addEventListener('click', handlePlaceOrder);

    // Notifications
    document.getElementById('notificationBtn').addEventListener('click', () => {
        renderNotifications();
        showModal('notificationsModal');
    });
    
    // Location select
    document.getElementById('locationBtn').addEventListener('click', () => showModal('locationModal'));
    document.querySelectorAll('.location-item').forEach(item => {
        item.addEventListener('click', (e) => {
            const location = e.target.closest('.location-item').dataset.location;
            state.selectedLocation = location;
            document.getElementById('locationText').textContent = location;
            hideModal('locationModal');
            filterFoodItems();
            renderFoodItems();
            showToast(`অবস্থান পরিবর্তন করা হয়েছে: ${location}`, 'success');
        });
    });
    
    // Search and filters
    document.getElementById('searchInput').addEventListener('input', () => {
        renderFoodItems();
    });
    document.getElementById('toggleFiltersBtn').addEventListener('click', toggleFilters);
    document.getElementById('donationFilterBtn').addEventListener('click', toggleDonationFilter);
    document.getElementById('categoryFilter').addEventListener('change', () => {
        renderFoodItems();
    });
    document.getElementById('sellerTypeFilter').addEventListener('change', () => {
        renderFoodItems();
    });
    document.getElementById('locationFilter').addEventListener('change', () => {
        renderFoodItems();
    });
    document.getElementById('priceRange').addEventListener('input', updatePriceRange);
    
    // Seller actions
    document.getElementById('addFoodBtn').addEventListener('click', () => showModal('addFoodModal'));
    // ✅ এখানে নতুন backend-যুক্ত handleAddFood ফাংশনই use হবে
    document.getElementById('addFoodForm').addEventListener('submit', handleAddFood);
    
    // Dashboard tabs
    document.querySelectorAll('.dashboard-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const tabName = e.target.closest('.dashboard-tab').dataset.tab;
            switchDashboardTab(tabName);
        });
    });
    
    // Order tabs
    document.querySelectorAll('.order-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const tabName = e.target.closest('.order-tab').dataset.tab;
            switchOrderTab(tabName);
        });
    });
    
    // Social login buttons
    document.getElementById('googleLoginBtn').addEventListener('click', () => handleSocialLogin('google'));
    document.getElementById('facebookLoginBtn').addEventListener('click', () => handleSocialLogin('facebook'));
}

// Load initial data (from backend if possible)
async function loadInitialData() {
    // 🔹 আগের মতই users / sellers / admins / orders / notifications এর sample ডাটা আগে সেট করে নিলাম
    // যাতে login/dashboard-এর পুরনো ফিচারগুলো এখনই না ভেঙে যায়
    setFallbackSampleData();

    try {
        // ১) প্রথমে backend থেকে foods আনার চেষ্টা
        const data = await apiPost('api_food.php', {
            action: 'get_foods'
        });

        if (data.success && Array.isArray(data.foods)) {
            // PHP থেকে আসা ডেটা কে frontend format এ map করব
            state.foodItems = data.foods.map(mapFoodFromApi);
            console.log('Foods loaded from API:', state.foodItems);
        } else {
            console.warn('API get_foods failed, using fallback sample foods');
            // শুধু foods fallback করলেই চলবে, বাকি state আগেই সেট করে রেখেছি
            // (setFallbackSampleData এর ভিতরেও foods আছে, তাই চাইলে এখানেও কল করতে পারো)
        }
    } catch (e) {
        console.error('Error loading foods from API:', e);
        // Backend কাজ না করলে, আগের fallback sample data আগেই সেট করা আছে
        // চাইলে এখানে আবারও fallback call দিতে পারো
        // setFallbackSampleData();
    }

    // Render food + cart badge
    renderFoodItems();
    updateCartBadge();
}

// Backend row → frontend food object
function mapFoodFromApi(row) {
    return {
        id: parseInt(row.id, 10),
        name: row.name || '',
        description: row.description || '',
        price: parseFloat(row.price || 0),
        category: row.category || 'অন্যান্য',
        sellerId: row.seller_id ? parseInt(row.seller_id, 10) : null,
        seller: row.seller_name || row.seller || 'অজানা বিক্রেতা',
        // DB এ seller_type = restaurant / homecook, frontend এ বাংলা টেক্সট
        sellerType: row.seller_type === 'restaurant'
            ? 'রেস্তোরাঁ'
            : (row.seller_type === 'homecook' ? 'হোম কুক' : 'বিক্রেতা'),
        location: row.location || 'ঢাকা',
        image: row.image_url || row.image || '',
        isDonation: row.is_donation === 1 || row.is_donation === '1' || row.isDonation === true,
        rating: row.rating ? parseFloat(row.rating) : 0,
        soldCount: row.sold_count ? parseInt(row.sold_count, 10) : 0
    };
}

// Fallback sample data (backend না চালু থাকলে যেন demo কাজ করে)
function setFallbackSampleData() {
    // 🔹 Sample foods (আগেরটার মতই)
    state.foodItems = [
        {
            id: 1,
            name: 'বিরিয়ানি',
            description: 'সুগন্ধি বাসমতী চাল ও মসলাদার মুরগি দিয়ে তৈরি',
            price: 220,
            category: 'দুপুরের খাবার',
            sellerId: 1,
            seller: 'স্পাইসি কিচেন',
            sellerType: 'রেস্তোরাঁ',
            location: 'ঢাকা',
            image: '',
            isDonation: false,
            rating: 4.5,
            soldCount: 25
        },
        {
            id: 2,
            name: 'হালিম',
            description: 'গম, ডাল ও মাংসের সুস্বাদু মিশ্রণ',
            price: 180,
            category: 'রাতের খাবার',
            sellerId: 3,
            seller: 'নতুন ঢাকা রেস্তোরাঁ',
            sellerType: 'রেস্তোরাঁ',
            location: 'ঢাকা',
            image: '',
            isDonation: false,
            rating: 4.3,
            soldCount: 18
        },
        {
            id: 3,
            name: 'রসমালাই',
            description: 'তাজা ছানা ও মিষ্টি সিরাপ দিয়ে তৈরি',
            price: 120,
            category: 'মিষ্টি ও পিঠা',
            sellerId: 2,
            seller: 'মিষ্টি ঘর',
            sellerType: 'হোম কুক',
            location: 'ঢাকা',
            image: '',
            isDonation: false,
            rating: 4.7,
            soldCount: 32
        },
        {
            id: 4,
            name: 'পানিপুরি',
            description: 'কটকটে পুরি ও টক-মিষ্টি পানি',
            price: 80,
            category: 'নাস্তা',
            sellerId: 4,
            seller: 'স্ট্রিট ফুড কর্নার',
            sellerType: 'হোম কুক',
            location: 'চট্টগ্রাম',
            image: '',
            isDonation: false,
            rating: 4.2,
            soldCount: 15
        },
        {
            id: 5,
            name: 'খিচুড়ি',
            description: 'চাল, ডাল ও সবজির স্বাস্থ্যকর মিশ্রণ',
            price: 100,
            category: 'সকালের খাবার',
            sellerId: 5,
            seller: 'হোম ফুড',
            sellerType: 'হোম কুক',
            location: 'ঢাকা',
            image: '',
            isDonation: true,
            rating: 4.0,
            soldCount: 20
        },
        {
            id: 6,
            name: 'চিকেন রোল',
            description: 'ক্রিস্পি পরোটা ও মসলাদার চিকেন ফিলিং',
            price: 150,
            category: 'নাস্তা',
            sellerId: 6,
            seller: 'ফাস্ট ফুড জোন',
            sellerType: 'রেস্তোরাঁ',
            location: 'সিলেট',
            image: '',
            isDonation: false,
            rating: 4.1,
            soldCount: 12
        }
    ];
    
    // 🔹 Sample users (আগের মতই)
    state.users = [
        {
            id: 1,
            name: 'রহিম করিম',
            email: 'rahim@example.com',
            phone: '01712345678',
            address: 'ধানমন্ডি, ঢাকা',
            location: 'ঢাকা',
            type: 'customer',
            status: 'active',
            joinDate: '2023-01-15'
        },
        {
            id: 2,
            name: 'সালমা খাতুন',
            email: 'salma@example.com',
            phone: '01898765432',
            address: 'মিরপুর, ঢাকা',
            location: 'ঢাকা',
            type: 'customer',
            status: 'active',
            joinDate: '2023-02-20'
        }
    ];
    
    // 🔹 Sample sellers
    state.sellers = [
        {
            id: 1,
            name: 'স্পাইসি কিচেন',
            email: 'spicy@example.com',
            phone: '01711111111',
            address: 'গুলশান, ঢাকা',
            location: 'ঢাকা',
            type: 'restaurant',
            sellerType: 'restaurant',
            status: 'approved',
            joinDate: '2023-01-10',
            description: 'বাংলাদেশের ঐতিহ্যবাহী খাবার',
            rating: 4.5,
            totalSales: 125000
        },
        {
            id: 2,
            name: 'মিষ্টি ঘর',
            email: 'mishti@example.com',
            phone: '01822222222',
            address: 'উত্তরা, ঢাকা',
            location: 'ঢাকা',
            type: 'homecook',
            sellerType: 'homecook',
            status: 'approved',
            joinDate: '2023-03-05',
            description: 'বাড়িতে তৈরি তাজা মিষ্টি',
            rating: 4.7,
            totalSales: 85000
        },
        {
            id: 3,
            name: 'নতুন ঢাকা রেস্তোরাঁ',
            email: 'natundhaka@example.com',
            phone: '01944444444',
            address: 'ধানমন্ডি, ঢাকা',
            location: 'ঢাকা',
            type: 'restaurant',
            sellerType: 'restaurant',
            status: 'approved',
            joinDate: '2023-04-01',
            description: 'নতুন প্রিমিয়াম রেস্তোরাঁ',
            rating: 4.2,
            totalSales: 60000
        },
        {
            id: 4,
            name: 'স্ট্রিট ফুড কর্নার',
            email: 'street@example.com',
            phone: '01755555555',
            address: 'চট্টেশ্বরী রোড, চট্টগ্রাম',
            location: 'চট্টগ্রাম',
            type: 'homecook',
            sellerType: 'homecook',
            status: 'approved',
            joinDate: '2023-04-15',
            description: 'স্ট্রিট ফুড স্পেশাল',
            rating: 4.1,
            totalSales: 40000
        },
        {
            id: 5,
            name: 'হোম ফুড',
            email: 'homefood@example.com',
            phone: '01866666666',
            address: 'মিরপুর, ঢাকা',
            location: 'ঢাকা',
            type: 'homecook',
            sellerType: 'homecook',
            status: 'approved',
            joinDate: '2023-05-01',
            description: 'বাড়ির রান্না হেলদি ফুড',
            rating: 4.0,
            totalSales: 30000
        },
        {
            id: 6,
            name: 'ফাস্ট ফুড জোন',
            email: 'fastfood@example.com',
            phone: '01977777777',
            address: 'জিন্দাবাজার, সিলেট',
            location: 'সিলেট',
            type: 'restaurant',
            sellerType: 'restaurant',
            status: 'approved',
            joinDate: '2023-05-20',
            description: 'ফাস্ট ফুড ও স্ন্যাকস',
            rating: 4.1,
            totalSales: 45000
        },
        {
            id: 7,
            name: 'নতুন বিক্রেতা',
            email: 'new@example.com',
            phone: '01933333333',
            address: 'বনানী, ঢাকা',
            location: 'ঢাকা',
            type: 'restaurant',
            sellerType: 'restaurant',
            status: 'pending',
            joinDate: '2023-06-01',
            description: 'নতুন রেস্তোরাঁ',
            rating: 0,
            totalSales: 0
        }
    ];
    
    // 🔹 Sample admins
    state.admins = [
        {
            id: 1,
            name: 'মাস্টার অ্যাডমিন',
            email: 'admin@petuk.com',
            phone: '01700000000',
            address: 'ঢাকা',
            location: 'ঢাকা',
            type: 'admin',
            status: 'active',
            joinDate: '2023-01-01',
            permissions: ['all']
        }
    ];
    
    // 🔹 Sample orders
    state.orders = [
        {
            id: 1001,
            customerId: 1,
            customerName: 'রহিম করিম',
            sellerId: 1,
            sellerName: 'স্পাইসি কিচেন',
            items: [
                { foodId: 1, name: 'বিরিয়ানি', price: 220, quantity: 2 },
                { foodId: 2, name: 'হালিম', price: 180, quantity: 1 }
            ],
            total: 620,
            status: 'delivered',
            orderDate: '2023-05-15',
            deliveryAddress: 'ধানমন্ডি, ঢাকা',
            paymentMethod: 'cod'
        },
        {
            id: 1002,
            customerId: 2,
            customerName: 'সালমা খাতুন',
            sellerId: 2,
            sellerName: 'মিষ্টি ঘর',
            items: [
                { foodId: 3, name: 'রসমালাই', price: 120, quantity: 3 }
            ],
            total: 360,
            status: 'preparing',
            orderDate: '2023-05-20',
            deliveryAddress: 'মিরপুর, ঢাকা',
            paymentMethod: 'bkash'
        }
    ];
    
    // 🔹 Sample notifications
    state.notifications = [
        {
            id: 1,
            title: 'স্বাগতম!',
            message: 'পেটুক বাংলাদেশে আপনাকে স্বাগতম। আজকে বিশেষ অফার উপভোগ করুন!',
            type: 'info',
            timestamp: new Date(),
            read: false
        },
        {
            id: 2,
            title: '১৫% ছাড়!',
            message: 'আজকে আপনার পছন্দের রেস্টুরেন্টে ১৫% ছাড়!',
            type: 'promo',
            timestamp: new Date(),
            read: false
        }
    ];
}


// Show/hide views with strict Auth Guard
function showView(viewName) {
    const protectedViews = [
        'dashboard', 'sellerDashboard', 'deliveryDashboard', 
        'adminDashboard', 'sellerOrders', 'sellerFoods', 
        'adminUsers', 'adminSellers', 'adminFoods', 'adminOrders', 'adminReports'
    ];

    // লগইন ছাড়া কেউ কোনো ড্যাশবোর্ড দেখতে পারবে না
    if (protectedViews.includes(viewName) && (!state.isLoggedIn || !state.currentUser)) {
        showToast('ড্যাশবোর্ড দেখার জন্য অনুগ্রহ করে আগে লগইন করুন', 'info');
        const targetRole = viewName.startsWith('admin') ? 'admin' : (viewName.startsWith('seller') ? 'seller' : 'customer');
        setLoginRole(targetRole);
        showModal('loginModal');
        viewName = 'home';
    }

    // Hide all views
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });
    
    // Remove active class from all nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Show selected view
    const viewElement = document.getElementById(viewName + 'View');
    if (viewElement) {
        viewElement.classList.add('active');
        
        // Set active nav button
        const navButton = document.querySelector(`[data-view="${viewName}"]`);
        if (navButton) {
            navButton.classList.add('active');
        }
        
        // Update current view
        state.currentView = viewName;
        
        // Load view-specific data
        loadViewData(viewName);
    }
}

// Load data for specific view
function loadViewData(viewName) {
    switch(viewName) {
        case 'home':
            renderFoodItems();
            break;
        case 'dashboard':
            loadCustomerDashboard();
            break;
        case 'sellerDashboard':
            loadSellerDashboard();
            break;
        case 'deliveryDashboard':    
            loadDeliveryDashboard();
            break;
        case 'sellerOrders':
            loadSellerOrders();
            break;
        case 'sellerFoods':
            loadSellerFoods();
            break;
        case 'adminDashboard':
            loadAdminDashboard();
            break;
        case 'adminUsers':
            loadAdminUsers();
            break;
        case 'adminSellers':
            loadAdminSellers();
            break;
        case 'adminFoods':
            loadAdminFoods();
            break;
        case 'adminOrders':
            loadAdminOrders();
            break;
        case 'adminReports':
            loadAdminReports();
            break;
    }
}

// Show/hide modals
function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        
        // Load modal-specific data
        if (modalId === 'cartModal') {
            renderCartItems();
        } else if (modalId === 'notificationsModal') {
            renderNotifications();
        }
    }
}

// Render notifications list
function renderNotifications() {
    const list = document.getElementById('notificationsList');
    if (!list) return;

    // নোটিফিকেশন না থাকলে
    if (!state.notifications || state.notifications.length === 0) {
        list.innerHTML = '<p style="text-align:center; padding:1.5rem;">কোন নোটিফিকেশন নেই</p>';
        updateNotificationBadge();
        return;
    }

    // নতুন করে ক্লিয়ার করে দিচ্ছি
    list.innerHTML = '';

    // নতুন → পুরনো ক্রমে সাজানো (timestamp অনুযায়ী)
    const sortedNotifications = [...state.notifications].sort((a, b) => {
        return new Date(b.timestamp) - new Date(a.timestamp);
    });

    sortedNotifications.forEach(notification => {
        const item = document.createElement('div');
        item.className = 'notification-item';
        if (!notification.read) {
            item.classList.add('unread');
        }

        // icon টাইপ অনুযায়ী
        let iconClass = 'fa-bell';
        if (notification.type === 'promo') {
            iconClass = 'fa-gift';
        } else if (notification.type === 'success') {
            iconClass = 'fa-check-circle';
        }

        const timeText = new Date(notification.timestamp).toLocaleString();

        item.innerHTML = `
            <div class="notification-icon">
                <i class="fas ${iconClass}"></i>
            </div>
            <div class="notification-content">
                <div class="notification-title">${notification.title}</div>
                <div class="notification-message">${notification.message}</div>
                <div class="notification-time">${timeText}</div>
            </div>
        `;

        // ক্লিক করলে → unread থেকে read করবে
        item.addEventListener('click', () => {
            notification.read = true;
            item.classList.remove('unread');
            updateNotificationBadge();
        });

        list.appendChild(item);
    });

    // শেষে আবার badge আপডেট
    updateNotificationBadge();
}


function hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

// Show/hide loading screen
function showLoadingScreen() {
    document.getElementById('loadingScreen').style.display = 'flex';
}

function hideLoadingScreen() {
    document.getElementById('loadingScreen').style.display = 'none';
}

// Show toast messages
function showToast(message, type = 'info') {
    const toastContainer = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    
    toastContainer.appendChild(toast);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        toast.remove();
    }, 5000);
}

// Handle login with multi-role slots, Nahid admin support, and local fallback
function handleLogin(e) {
    e.preventDefault();
    
    const identifier = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    const userType = document.getElementById('loginUserType').value; // customer/seller/admin
    
    if (!identifier || !password) {
        showToast('দয়া করে ইউজারনেম/ইমেইল এবং পাসওয়ার্ড দিন', 'error');
        return;
    }

    const idLower = identifier.toLowerCase();
    const pwLower = password.toLowerCase();

    // 👑 ১) স্পেশাল অ্যাডমিন নাহিদ ক্রেডেনশিয়াল চেক (ব্যবহারকারীর নির্দেশ অনুসারে)
    const isAdminIdentifier = (idLower === 'নাহিদ' || idLower === 'nahid' || idLower === 'admin' || idLower === 'admin@petuk.com' || identifier === '01700000000');
    const isAdminPassword = (
        password === 'নাহিদ ১০১০১০' || 
        password === 'নাহিদ101010' || 
        pwLower === 'nahid101010' || 
        pwLower === 'nahid 101010' || 
        password === '101010' || 
        password === 'admin123'
    );

    if (isAdminIdentifier && isAdminPassword) {
        completeLoginSuccess({
            id: 1,
            name: 'নাহিদ',
            email: 'nahid@petuk.com',
            phone: '01700000000',
            address: 'ঢাকা, বাংলাদেশ',
            location: 'ঢাকা',
            type: 'admin',
            role: 'admin',
            status: 'active',
            joinDate: '2023-01-01'
        }, 'স্বাগতম অ্যাডমিন নাহিদ! সফলভাবে লগইন হয়েছে।');
        return;
    }

    // ২) পিএইচপি ব্যাকএন্ডে পাঠানোর চেষ্টা (যদি XAMPP / MySQL চালু থাকে)
    const formData = new FormData();
    formData.append('action', 'login');
    formData.append('identifier', identifier);
    formData.append('password', password);
    formData.append('role', userType);
    
    fetch('api_auth.php', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success && data.user) {
            completeLoginSuccess(data.user, data.message || 'সফলভাবে লগইন করা হয়েছে!');
        } else {
            tryLocalFallbackAuth(identifier, password, userType);
        }
    })
    .catch(() => {
        // ব্যাকএন্ড সংযোগ না থাকলে ফ্রন্টএন্ড স্টেট থেকে নিশ্চিত করা
        tryLocalFallbackAuth(identifier, password, userType);
    });
}

// ফ্রন্টএন্ড লোকাল অথেনটিকেশন ফলব্যাক
function tryLocalFallbackAuth(identifier, password, userType) {
    const idLower = identifier.toLowerCase();

    if (userType === 'admin') {
        showToast('ভুল অ্যাডমিন তথ্য! ইউজারনেম: নাহিদ, পাসওয়ার্ড: নাহিদ ১০১০১০', 'error');
        return;
    }

    if (userType === 'seller') {
        const foundSeller = state.sellers.find(s => 
            s.email.toLowerCase() === idLower || 
            s.phone === identifier || 
            s.name.toLowerCase() === idLower
        ) || (state.sellers.length > 0 ? state.sellers[0] : null);

        if (foundSeller) {
            completeLoginSuccess({
                ...foundSeller,
                type: 'seller',
                role: 'seller'
            }, `দোকানদার (${foundSeller.name}) হিসেবে সফলভাবে লগইন করা হয়েছে!`);
            return;
        } else {
            showToast('দোকানদারের তথ্য পাওয়া যায়নি, অনুগ্রহ করে সাইন আপ করুন', 'error');
            return;
        }
    }

    // গ্রাহক (Customer)
    const foundUser = state.users.find(u => 
        u.email.toLowerCase() === idLower || 
        u.phone === identifier || 
        u.name.toLowerCase() === idLower
    ) || (state.users.length > 0 ? state.users[0] : null);

    if (foundUser) {
        completeLoginSuccess({
            ...foundUser,
            type: 'customer',
            role: 'customer'
        }, `স্বাগতম ${foundUser.name}! সফলভাবে লগইন করা হয়েছে।`);
    } else {
        showToast('গ্রাহক পাওয়া যায়নি, অনুগ্রহ করে সঠিক তথ্য দিন বা সাইন আপ করুন', 'error');
    }
}

// লগইন সম্পন্ন করার কমন হ্যান্ডলার
function completeLoginSuccess(user, message) {
    state.currentUser = user;
    state.isLoggedIn = true;
    state.userType = user.role || user.type;

    localStorage.setItem('currentUser', JSON.stringify(user));
    loadWishlistFromStorage();
    updateUIForUser();
    hideModal('loginModal');
    showToast(message, 'success');

    // 🛒 যদি ব্যবহারকারী অর্ডার করার সময় লগইন প্রম্পট পেয়ে থাকেন:
    if (state.pendingOrderAfterLogin && state.userType === 'customer') {
        state.pendingOrderAfterLogin = false;
        showToast('লগইন সম্পন্ন হয়েছে! এখন আপনার অর্ডার নিশ্চিত করুন।', 'info');
        showModal('cartModal');
        return;
    }

    // রোল অনুযায়ী পেজ রিডাইরেক্ট
    if (state.userType === 'admin') {
        showView('adminDashboard');
    } else if (state.userType === 'seller') {
        showView('sellerDashboard');
    } else {
        showView('dashboard');
    }
}

// Handle signup (কমন সাইন আপ ও রোল স্লট)
function handleSignup(e) {
    e.preventDefault();
    
    const userType   = document.getElementById('signupUserType').value; // customer/seller/admin
    const sellerType = userType === 'seller' ? document.getElementById('sellerType').value : '';
    const adminCode  = userType === 'admin' ? document.getElementById('adminCode').value : '';
    
    const name     = document.getElementById('signupName').value.trim();
    const email    = document.getElementById('signupEmail').value.trim();
    const phone    = document.getElementById('signupPhone').value.trim();
    const password = document.getElementById('signupPassword').value;
    const address  = document.getElementById('signupAddress').value.trim();
    const location = document.getElementById('signupLocation').value.trim();
    
    if (!name || !email || !phone || !password || !address || !location) {
        showToast('দয়া করে সব প্রয়োজনীয় তথ্য পূরণ করুন', 'error');
        return;
    }

    if (userType === 'admin' && adminCode !== 'admin123' && adminCode !== 'নাহিদ ১০১০১০') {
        showToast('সঠিক অ্যাডমিন অনুমোদন কোড প্রদান করুন', 'error');
        return;
    }

    const newUser = {
        id: Date.now(),
        name: name,
        email: email,
        phone: phone,
        address: address,
        location: location,
        type: userType,
        role: userType,
        sellerType: sellerType || 'restaurant',
        status: 'active',
        joinDate: new Date().toISOString().split('T')[0]
    };

    if (userType === 'seller') {
        state.sellers.unshift(newUser);
    } else if (userType === 'admin') {
        state.admins.unshift(newUser);
    } else {
        state.users.unshift(newUser);
    }

    hideModal('signupModal');
    completeLoginSuccess(newUser, 'অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে এবং লগইন করা হয়েছে!');
}

// Handle social login
function handleSocialLogin(provider) {
    // Mock social login - in real app, this would integrate with OAuth
    showToast(`${provider} লগইন সফল!`, 'success');
    
    // Create a mock user for demo
    const mockUser = {
        id: Date.now(),
        name: provider === 'google' ? 'গুগল ব্যবহারকারী' : 'ফেসবুক ব্যবহারকারী',
        email: `${provider}@example.com`,
        type: 'customer',
        location: 'ঢাকা'
    };
    
    state.currentUser = mockUser;
    state.isLoggedIn = true;
    state.userType = 'customer';
    
    localStorage.setItem('currentUser', JSON.stringify(mockUser));
    loadWishlistFromStorage();
    updateUIForUser();
    
    hideModal('loginModal');
    showView('home');
}

// Handle logout
function handleLogout() {
    state.currentUser = null;
    state.isLoggedIn = false;
    state.userType = null;
    state.wishlist = [];
    
    localStorage.removeItem('currentUser');
    updateUIForUser();
    
    showToast('সফলভাবে লগআউট করা হয়েছে', 'success');
    showView('home');
}

// Update UI based on user login state
function updateUIForUser() {
    const authButtons = document.getElementById('authButtons');
    const userInfo = document.getElementById('userInfo');
    const logoutBtn = document.getElementById('logoutBtn');
    const cartBtn = document.getElementById('cartBtn');
    const notificationBtn = document.getElementById('notificationBtn');
    const floatingCartBtn = document.getElementById('floatingCartBtn');
    
    // সব Navigation আগে hide করে দিচ্ছি
    document.getElementById('customerNav').style.display = 'none';
    document.getElementById('sellerNav').style.display = 'none';
    document.getElementById('adminNav').style.display = 'none';
    // ✅ নতুন: Delivery Nav ও hide
    const deliveryNavEl = document.getElementById('deliveryNav');
    if (deliveryNavEl) {
        deliveryNavEl.style.display = 'none';
    }

    if (state.isLoggedIn && state.currentUser) {
        // Auth button লুকিয়ে, user info + logout দেখাই
        authButtons.style.display = 'none';
        userInfo.style.display = 'flex';
        logoutBtn.style.display = 'block';
        
        // User নাম সেট করা
        document.getElementById('userName').textContent = state.currentUser.name || '';
        
        // User badge টেক্সট
        let badgeText = '';

        if (state.userType === 'admin') {
            // 🔸 Admin
            badgeText = 'অ্যাডমিন';
            document.getElementById('adminNav').style.display = 'flex';

            // Admin এর cart সাধারণত লাগে না, চাইলে এখানে hide রাখতে পারো
            cartBtn.style.display = 'none';
            floatingCartBtn.style.display = 'none';

        } else if (state.userType === 'seller') {
            // 🔸 Seller
            badgeText = state.currentUser.sellerType === 'restaurant' ? 'রেস্তোরাঁ' : 'হোম কুক';
            document.getElementById('sellerNav').style.display = 'flex';
            
            // Seller এর জন্য cart নেই
            cartBtn.style.display = 'none';
            floatingCartBtn.style.display = 'none';

        } else if (state.userType === 'delivery') {
            // 🔸 Delivery Partner
            badgeText = 'ডেলিভারি';
            if (deliveryNavEl) {
                deliveryNavEl.style.display = 'flex';
            }

            // ডেলিভারি পার্টনারের জন্য cart লাগবে না
            cartBtn.style.display = 'none';
            floatingCartBtn.style.display = 'none';

        } else {
            // 🔸 Customer (default)
            badgeText = 'গ্রাহক';
            document.getElementById('customerNav').style.display = 'flex';
            
            // Customer এর জন্য cart দেখাবো
            cartBtn.style.display = 'flex';
            if (state.cart.length > 0) {
                floatingCartBtn.style.display = 'flex';
            } else {
                floatingCartBtn.style.display = 'none';
            }
        }
        
        // Badge টেক্সট বসানো
        document.getElementById('userBadge').textContent = badgeText;
        
        // Logged-in হলে notification button সবসময় থাকবে
        notificationBtn.style.display = 'flex';
        updateNotificationBadge();
    } else {
        // Logged-in না থাকলে সব রিসেট
        authButtons.style.display = 'flex';
        userInfo.style.display = 'none';
        logoutBtn.style.display = 'none';
        cartBtn.style.display = 'none';
        notificationBtn.style.display = 'none';
        floatingCartBtn.style.display = 'none';
        // Customer Navigation সবসময় দৃশ্যমান রাখা
        const custNav = document.getElementById('customerNav');
        if (custNav) custNav.style.display = 'flex';
    }
}

// Update cart badge
function updateCartBadge() {
    const totalItems = state.cart.reduce((total, item) => total + item.quantity, 0);
    document.getElementById('cartBadge').textContent = totalItems;
    document.getElementById('floatingCartBadge').textContent = totalItems;
    
    // Show/hide floating cart button
    const floatingCartBtn = document.getElementById('floatingCartBtn');
    if (state.isLoggedIn && state.userType === 'customer' && totalItems > 0) {
        floatingCartBtn.style.display = 'flex';
    } else {
        floatingCartBtn.style.display = 'none';
    }
}

// Update notification badge
function updateNotificationBadge() {
    const unreadCount = state.notifications.filter(n => !n.read).length;
    document.getElementById('notificationBadge').textContent = unreadCount;
}

// Helper: wishlist key
function getWishlistStorageKey() {
    if (!state.currentUser) return null;
    return `wishlist_${state.currentUser.id}`;
}

// Load wishlist from localStorage
function loadWishlistFromStorage() {
    if (!state.currentUser) {
        state.wishlist = [];
        return;
    }
    const key = getWishlistStorageKey();
    try {
        const raw = localStorage.getItem(key);
        state.wishlist = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(state.wishlist)) state.wishlist = [];
    } catch (e) {
        state.wishlist = [];
    }
}

// Save wishlist to localStorage
function saveWishlistToStorage() {
    if (!state.currentUser) return;
    const key = getWishlistStorageKey();
    localStorage.setItem(key, JSON.stringify(state.wishlist));
}

// Check if food is in wishlist
function isInWishlist(foodId) {
    return state.wishlist.includes(foodId);
}

// Render food items
function renderFoodItems() {
    const foodGrid = document.getElementById('foodGrid');
    if (!foodGrid) return;

    foodGrid.innerHTML = '';
    
    const filteredItems = filterFoodItems();
    
    if (filteredItems.length === 0) {
        foodGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; padding: 2rem;">কোন খাবার পাওয়া যায়নি</p>';
        return;
    }
    
    filteredItems.forEach(food => {
        const inWish = isInWishlist(food.id);
        const foodCard = document.createElement('div');
        foodCard.className = 'food-card';
        foodCard.innerHTML = `
            <div class="food-image">
                ${food.image ? `<img src="${food.image}" alt="${food.name}">` : 
                  `<i class="fas fa-utensils" style="font-size: 3rem; color: #ccc;"></i>`}
                ${food.isDonation ? '<div class="donation-badge">দান</div>' : ''}
            </div>
            <div class="food-content">
                <div class="food-header">
                    <div>
                        <div class="food-title">${food.name}</div>
                        <div class="food-seller">${food.seller} (${food.sellerType})</div>
                    </div>
                    <div class="food-price">${food.price} টাকা</div>
                </div>
                <div class="food-description">${food.description}</div>
                <div class="food-footer">
                    <div class="food-rating">
                        <i class="fas fa-star" style="color: #ffc107;"></i> ${food.rating}
                    </div>
                    <div class="food-actions">
                        <button class="btn btn-outline favorite-btn ${inWish ? 'active' : ''}" data-id="${food.id}">
                            <i class="${inWish ? 'fas' : 'far'} fa-heart"></i>
                        </button>
                        <button class="btn btn-primary add-to-cart-btn" data-id="${food.id}">
                            <i class="fas fa-cart-plus"></i> কার্টে যোগ
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        foodGrid.appendChild(foodCard);
    });
    
    // Add event listeners to buttons
    document.querySelectorAll('.add-to-cart-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const foodId = parseInt(e.target.closest('.add-to-cart-btn').dataset.id);
            addToCart(foodId);
        });
    });
    
    document.querySelectorAll('.favorite-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const foodId = parseInt(e.target.closest('.favorite-btn').dataset.id);
            toggleFavorite(foodId);
        });
    });
    
    document.querySelectorAll('.food-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (!e.target.closest('.food-actions')) {
                const foodId = parseInt(e.currentTarget.querySelector('.add-to-cart-btn').dataset.id);
                showFoodDetails(foodId);
            }
        });
    });
}

// Filter food items
function filterFoodItems() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const category = document.getElementById('categoryFilter').value;
    const sellerType = document.getElementById('sellerTypeFilter').value;
    const location = document.getElementById('locationFilter').value;
    const maxPrice = parseInt(document.getElementById('priceRange').value);
    
    let filtered = state.foodItems.filter(food => {
        // Search filter
        const matchesSearch = food.name.toLowerCase().includes(searchTerm) || 
                             food.description.toLowerCase().includes(searchTerm) ||
                             food.seller.toLowerCase().includes(searchTerm);
        
        // Category filter
        const matchesCategory = category === 'সব' || food.category === category;
        
        // Seller type filter
        const matchesSellerType = sellerType === 'সব' || food.sellerType === sellerType;
        
        // Location filter
        const matchesLocation = location === 'সব' || food.location === location;
        
        // Price filter
        const matchesPrice = food.price <= maxPrice;

        // ✅ Donation filter: যদি ফিল্টার অন থাকে তাহলে শুধু isDonation === true
        const matchesDonation = !state.donationFilterOn || food.isDonation === true;
        
        return matchesSearch 
            && matchesCategory 
            && matchesSellerType 
            && matchesLocation 
            && matchesPrice
            && matchesDonation;   // ✅ নতুন কন্ডিশন
    });
    
    return filtered;
}


// Toggle filters panel
function toggleFilters() {
    const filtersPanel = document.getElementById('filtersPanel');
    const isVisible = filtersPanel.style.display === 'block';
    filtersPanel.style.display = isVisible ? 'none' : 'block';
}

// Toggle donation filter
function toggleDonationFilter() {
    // ফ্ল্যাগ টগল করা
    state.donationFilterOn = !state.donationFilterOn;

    const btn = document.getElementById('donationFilterBtn');

    if (state.donationFilterOn) {
        // ফিল্টার অন: শুধু দান খাবার দেখাবে
        if (btn) btn.classList.add('active');
        showToast('শুধু দান করা খাবারগুলো দেখানো হচ্ছে', 'success');
    } else {
        // ফিল্টার অফ: সব খাবার দেখাবে
        if (btn) btn.classList.remove('active');
        showToast('সব ধরনের খাবার দেখানো হচ্ছে', 'info');
    }

    // খাবারের লিস্ট আবার রেন্ডার করো
    renderFoodItems();
}


// Update price range display
function updatePriceRange() {
    const priceRange = document.getElementById('priceRange');
    const priceText = document.getElementById('priceRangeText');
    priceText.textContent = `০-${priceRange.value} টাকা`;
    renderFoodItems();
}

// Add item to cart
function addToCart(foodId) {
    if (!state.isLoggedIn || state.userType !== 'customer') {
        showToast('কার্টে যোগ করতে লগইন করুন', 'error');
        showModal('loginModal');
        return;
    }
    
    const food = state.foodItems.find(item => item.id === foodId);
    if (!food) return;
    
    const existingItem = state.cart.find(item => item.id === foodId);
    
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        state.cart.push({
            ...food,
            quantity: 1
        });
    }
    
    updateCartBadge();
    showToast(`${food.name} কার্টে যোগ করা হয়েছে`, 'success');
    
    // Update cart modal if open
    if (document.getElementById('cartModal').classList.contains('active')) {
        renderCartItems();
    }
}

// Toggle favorite (Wishlist + Backend sync)
async function toggleFavorite(foodId) {
    // ব্যবহারকারী লগইন না থাকলে
    if (!state.isLoggedIn || !state.currentUser) {
        showToast('উইশলিস্টে যোগ করতে আগে লগইন করুন', 'error');
        showModal('loginModal');
        return;
    }

    try {
        // PHP backend এ রিকুয়েস্ট পাঠানো
        const res = await apiPost('api_wishlist.php', {
            action: 'toggle',
            user_id: state.currentUser.id,
            food_id: foodId
        });

        if (!res.success) {
            showToast(res.message || 'উইশলিস্ট আপডেট করা যায়নি', 'error');
            return;
        }

        // ধরে নিচ্ছি api_wishlist.php থেকে আসবে: in_wishlist = true/false
        if (typeof res.in_wishlist === 'boolean') {
            if (res.in_wishlist) {
                // এখন DB-তে আছে → local state-এও নিশ্চিতভাবে add করি
                if (!state.wishlist.includes(foodId)) {
                    state.wishlist.push(foodId);
                }
                showToast('উইশলিস্টে যোগ করা হয়েছে', 'success');
            } else {
                // DB থেকে মুছে গেছে → local থেকেও remove করি
                state.wishlist = state.wishlist.filter(id => id !== foodId);
                showToast('উইশলিস্ট থেকে সরানো হয়েছে', 'success');
            }
        } else {
            // যদি in_wishlist না পাঠাও, fallback: আগে যেমন toggle করতাম
            if (state.wishlist.includes(foodId)) {
                state.wishlist = state.wishlist.filter(id => id !== foodId);
                showToast('উইশলিস্ট থেকে সরানো হয়েছে', 'success');
            } else {
                state.wishlist.push(foodId);
                showToast('উইশলিস্টে যোগ করা হয়েছে', 'success');
            }
        }

        // চাইলে localStorage-এও সেভ করে রাখতে পারো
        if (typeof saveWishlistToStorage === 'function') {
            saveWishlistToStorage();
        }

        // Home এর কার্ডগুলো refresh
        renderFoodItems();

        // Wishlist tab থাকলে রিফ্রেশ করে দাও
        if (typeof loadWishlist === 'function') {
            loadWishlist();
        }

    } catch (err) {
        console.error(err);
        showToast('সার্ভারের সাথে কানেক্ট করা যায়নি', 'error');
    }
}


// Show food details
function showFoodDetails(foodId) {
    const food = state.foodItems.find(item => item.id === foodId);
    if (!food) return;
    
    document.getElementById('foodDetailsTitle').textContent = food.name;
    
    const inWish = isInWishlist(food.id);
    const content = document.getElementById('foodDetailsContent');
    content.innerHTML = `
        <div class="food-details">
            <div class="food-details-image">
                ${food.image ? `<img src="${food.image}" alt="${food.name}">` : 
                  `<i class="fas fa-utensils" style="font-size: 5rem; color: #ccc;"></i>`}
            </div>
            <div class="food-details-info">
                <h3>${food.name}</h3>
                <p class="food-description">${food.description}</p>
                <div class="food-meta">
                    <div class="meta-item">
                        <strong>মূল্য:</strong> ${food.price} টাকা
                    </div>
                    <div class="meta-item">
                        <strong>বিভাগ:</strong> ${food.category}
                    </div>
                    <div class="meta-item">
                        <strong>বিক্রেতা:</strong> ${food.seller} (${food.sellerType})
                    </div>
                    <div class="meta-item">
                        <strong>অবস্থান:</strong> ${food.location}
                    </div>
                    <div class="meta-item">
                        <strong>রেটিং:</strong> 
                        <i class="fas fa-star" style="color: #ffc107;"></i> ${food.rating}
                    </div>
                </div>
                <div class="food-actions" style="margin-top: 1.5rem;">
                    <button class="btn btn-outline favorite-btn ${inWish ? 'active' : ''}" data-id="${food.id}">
                        <i class="${inWish ? 'fas' : 'far'} fa-heart"></i> উইশলিস্ট
                    </button>
                    <button class="btn btn-primary add-to-cart-btn" data-id="${food.id}">
                        <i class="fas fa-cart-plus"></i> কার্টে যোগ
                    </button>
                </div>
            </div>
        </div>
    `;
    
    // Add event listeners
    content.querySelector('.add-to-cart-btn').addEventListener('click', () => {
        addToCart(foodId);
        hideModal('foodDetailsModal');
    });
    
    content.querySelector('.favorite-btn').addEventListener('click', () => {
        toggleFavorite(foodId);
        // modal-এর ভেতরের বাটনও আপডেট করার জন্য showFoodDetails আবার call করতে পারি
        showFoodDetails(foodId);
    });
    
    showModal('foodDetailsModal');
}

// Render cart items
function renderCartItems() {
    const cartItems = document.getElementById('cartItems');
    const cartTotal = document.getElementById('cartTotal');
    
    if (state.cart.length === 0) {
        cartItems.innerHTML = '<p style="text-align: center; padding: 2rem;">আপনার কার্ট খালি</p>';
        cartTotal.textContent = '০ টাকা';
        return;
    }
    
    let total = 0;
    cartItems.innerHTML = '';
    
    state.cart.forEach(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        
        const cartItem = document.createElement('div');
        cartItem.className = 'cart-item';
        cartItem.innerHTML = `
            <div class="cart-item-info">
                <div class="cart-item-image">
                    <i class="fas fa-utensils" style="font-size: 1.5rem; color: #ccc;"></i>
                </div>
                <div class="cart-item-details">
                    <h4>${item.name}</h4>
                    <div class="cart-item-price">${item.price} টাকা</div>
                </div>
            </div>
            <div class="cart-item-controls">
                <button class="quantity-btn decrease-btn" data-id="${item.id}">-</button>
                <span class="quantity">${item.quantity}</span>
                <button class="quantity-btn increase-btn" data-id="${item.id}">+</button>
                <button class="btn btn-outline remove-btn" data-id="${item.id}">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        
        cartItems.appendChild(cartItem);
    });
    
    cartTotal.textContent = `${total} টাকা`;
    
    // Add event listeners
    document.querySelectorAll('.increase-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const foodId = parseInt(e.target.closest('.increase-btn').dataset.id);
            updateCartItemQuantity(foodId, 1);
        });
    });
    
    document.querySelectorAll('.decrease-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const foodId = parseInt(e.target.closest('.decrease-btn').dataset.id);
            updateCartItemQuantity(foodId, -1);
        });
    });
    
    document.querySelectorAll('.remove-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const foodId = parseInt(e.target.closest('.remove-btn').dataset.id);
            removeFromCart(foodId);
        });
    });
}

// Update cart item quantity
function updateCartItemQuantity(foodId, change) {
    const item = state.cart.find(item => item.id === foodId);
    if (!item) return;
    
    item.quantity += change;
    
    if (item.quantity <= 0) {
        removeFromCart(foodId);
    } else {
        updateCartBadge();
        renderCartItems();
    }
}

// Remove item from cart
function removeFromCart(foodId) {
    state.cart = state.cart.filter(item => item.id !== foodId);
    updateCartBadge();
    renderCartItems();
    showToast('খাবার কার্ট থেকে সরানো হয়েছে', 'success');
}

// Handle place order
function handlePlaceOrder() {
    if (state.cart.length === 0) {
        showToast('কার্টে কোন খাবার নেই', 'error');
        return;
    }

    // 🛡️ অর্ডার করতে গেলে লগইন বাধ্যতামূলক
    if (!state.isLoggedIn || !state.currentUser) {
        hideModal('cartModal');
        state.pendingOrderAfterLogin = true;
        setLoginRole('customer');
        showModal('loginModal');
        showToast('অর্ডার সম্পন্ন করার জন্য অনুগ্রহ করে আগে লগইন বা সাইন আপ করুন', 'info');
        return;
    }

    const paymentMethod = document.getElementById('paymentMethod').value;

    // ✅ কার্টে কোন কোন seller আছে তা বের করো
    const sellerIdsInCart = [...new Set(state.cart.map(item => item.sellerId))];

    if (sellerIdsInCart.length === 0) {
        showToast('কার্টে বৈধ বিক্রেতার তথ্য পাওয়া যায়নি', 'error');
        return;
    }

    // এখনই শুধু single-seller অর্ডার allow করছি
    if (sellerIdsInCart.length > 1) {
        showToast('একটি অর্ডারে একাধিক বিক্রেতার খাবার যোগ করা যাবে না', 'error');
        return;
    }

    const sellerId = sellerIdsInCart[0];
    const sellerName = state.cart[0].seller;

    // নতুন অর্ডার তৈরি
    const newOrder = {
        id: Date.now(),
        customerId: state.currentUser.id,
        customerName: state.currentUser.name,
        sellerId: sellerId,
        sellerName: sellerName,
        items: [...state.cart],
        total: state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0),
        status: 'pending',
        orderDate: new Date().toISOString().split('T')[0],
        deliveryAddress: state.currentUser.address,
        paymentMethod
    };

    // অর্ডার লিস্টে যোগ করো
    state.orders.push(newOrder);

    // ✅ প্রতিটা item এর soldCount আপডেট করো
    state.cart.forEach(item => {
        const food = state.foodItems.find(f => f.id === item.id);
        if (food) {
            const prev = food.soldCount || 0;
            food.soldCount = prev + item.quantity;
        }
    });

    // কার্ট ক্লিয়ার করো
    state.cart = [];
    updateCartBadge();

    // Modal hide + success message
    hideModal('cartModal');
    showToast('অর্ডার সফলভাবে দেওয়া হয়েছে!', 'success');

    // Order tracking show
    showOrderTracking(newOrder.id);
}

// Show order tracking
function showOrderTracking(orderId) {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;
    
    const trackingContent = document.getElementById('orderTrackingContent');
    trackingContent.innerHTML = `
        <div class="order-tracking-info">
            <div class="tracking-header">
                <h3>অর্ডার #${order.id}</h3>
                <div class="order-status status-${order.status}">${getStatusText(order.status)}</div>
            </div>
            
            <div class="tracking-steps">
                <div class="tracking-step ${order.status === 'pending' || order.status === 'preparing' || order.status === 'ontheway' || order.status === 'delivered' ? 'active' : ''}">
                    <div class="step-icon">
                        <i class="fas fa-shopping-cart"></i>
                    </div>
                    <div class="step-label">অর্ডার দেওয়া হয়েছে</div>
                </div>
                <div class="tracking-step ${order.status === 'preparing' || order.status === 'ontheway' || order.status === 'delivered' ? 'active' : ''}">
                    <div class="step-icon">
                        <i class="fas fa-utensils"></i>
                    </div>
                    <div class="step-label">প্রস্তুত হচ্ছে</div>
                </div>
                <div class="tracking-step ${order.status === 'ontheway' || order.status === 'delivered' ? 'active' : ''}">
                    <div class="step-icon">
                        <i class="fas fa-motorcycle"></i>
                    </div>
                    <div class="step-label">ডেলিভারির পথে</div>
                </div>
                <div class="tracking-step ${order.status === 'delivered' ? 'active' : ''}">
                    <div class="step-icon">
                        <i class="fas fa-check-circle"></i>
                    </div>
                    <div class="step-label">ডেলিভার্ড</div>
                </div>
            </div>
            
            <div class="tracking-details">
                <div class="detail-item">
                    <strong>গ্রাহক:</strong> ${order.customerName}
                </div>
                <div class="detail-item">
                    <strong>বিক্রেতা:</strong> ${order.sellerName}
                </div>
                <div class="detail-item">
                    <strong>ঠিকানা:</strong> ${order.deliveryAddress}
                </div>
                <div class="detail-item">
                    <strong>পেমেন্ট:</strong> ${getPaymentMethodText(order.paymentMethod)}
                </div>
                <div class="detail-item">
                    <strong>মোট:</strong> ${order.total} টাকা
                </div>
            </div>
        </div>
    `;
    
    showModal('orderTrackingModal');
}

// Get status text
function getStatusText(status) {
    const statusMap = {
        'pending': 'পেন্ডিং',
        'preparing': 'প্রস্তুত হচ্ছে',
        'ontheway': 'ডেলিভারির পথে',
        'delivered': 'ডেলিভার্ড',
        'cancelled': 'বাতিল'
    };
    
    return statusMap[status] || status;
}

// Get payment method text
function getPaymentMethodText(method) {
    const methodMap = {
        'cod': 'ক্যাশ অন ডেলিভারি',
        'bkash': 'বিকাশ',
        'nagad': 'নগদ'
    };
    
    return methodMap[method] || method;
}

// Handle profile update
function handleProfileUpdate(e) {
    e.preventDefault();

    if (!state.currentUser) return;

    const name = document.getElementById('profileName').value;
    const phone = document.getElementById('profilePhone').value;
    const address = document.getElementById('profileAddress').value;

    // ১️⃣ currentUser অবজেক্ট আপডেট
    state.currentUser.name = name;
    state.currentUser.phone = phone;
    state.currentUser.address = address;

    // ২️⃣ userType অনুযায়ী সঠিক list বের করা
    let targetArray = null;

    if (state.userType === 'admin') {
        targetArray = state.admins;
    } else if (state.userType === 'seller') {
        targetArray = state.sellers;
    } else {
        // default = customer
        targetArray = state.users;
    }

    // ৩️⃣ সেই list এর ভিতরে মিল থাকা user খুঁজে update করা
    if (targetArray) {
        const idx = targetArray.findIndex(u => u.id === state.currentUser.id);
        if (idx !== -1) {
            // শুধুই profile সম্পর্কিত ফিল্ড আপডেট করছি
            targetArray[idx].name = name;
            targetArray[idx].phone = phone;
            targetArray[idx].address = address;
        }
    }

    // ৪️⃣ localStorage এ আপডেট করা currentUser save করা
    localStorage.setItem('currentUser', JSON.stringify(state.currentUser));

    // ৫️⃣ header এ দেখানো userName আপডেট করা
    const userNameEl = document.getElementById('userName');
    if (userNameEl) {
        userNameEl.textContent = name;
    }

    // ৬️⃣ যদি admin প্যানেলে থাকি, list রিফ্রেশ করে দিতে পারি (safe call)
    if (state.userType === 'admin') {
        // try–catch দিলে error হলেও app break করবে না
        try {
            // user list view এ থাকলে
            if (document.getElementById('adminUsersView')?.classList.contains('active')) {
                loadAdminUsers();
            }
            // seller list view এ থাকলে
            if (document.getElementById('adminSellersView')?.classList.contains('active')) {
                loadAdminSellers();
            }
        } catch (err) {
            console.error('Admin lists reload error:', err);
        }
    }

    showToast('প্রোফাইল সফলভাবে আপডেট করা হয়েছে', 'success');
}


// Switch dashboard tabs
function switchDashboardTab(tabName) {
    // Hide all tab contents
    document.querySelectorAll('.dashboard-tab-content').forEach(tab => {
        tab.style.display = 'none';
    });
    
    // Remove active class from all tabs
    document.querySelectorAll('.dashboard-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Show selected tab
    const tabContent = document.getElementById(tabName + 'Tab');
    if (tabContent) {
        tabContent.style.display = 'block';
        
        // Set active tab
        const tabButton = document.querySelector(`[data-tab="${tabName}"]`);
        if (tabButton) {
            tabButton.classList.add('active');
        }
        
        // Load tab data
        loadDashboardTabData(tabName);
    }
}

// Load dashboard tab data
function loadDashboardTabData(tabName) {
    switch(tabName) {
        case 'orders':
            loadCustomerOrders();
            break;
        case 'wishlist':
            loadWishlist();
            break;
        case 'profile':
            loadProfile();
            break;
    }
}

// Helper: Get FontAwesome Icon for Status
function getStatusIcon(status) {
    const iconMap = {
        'pending': '<i class="fas fa-clock"></i>',
        'preparing': '<i class="fas fa-fire"></i>',
        'ontheway': '<i class="fas fa-motorcycle"></i>',
        'delivered': '<i class="fas fa-check-circle"></i>',
        'cancelled': '<i class="fas fa-times-circle"></i>'
    };
    return iconMap[status] || '<i class="fas fa-info-circle"></i>';
}

// Helper: Render Visual Step Progress Tracker for Orders
function renderOrderTrackerHtml(status) {
    if (status === 'cancelled') {
        return `
            <div class="order-step-tracker">
                <div class="tracker-line"><div class="tracker-line-progress" style="width: 100%; background: #ef4444;"></div></div>
                <div class="tracker-step completed"><div class="tracker-circle" style="background:#ef4444; border-color:#ef4444; color:#fff;"><i class="fas fa-ban"></i></div><div class="tracker-label" style="color:#ef4444;">অর্ডার বাতিল</div></div>
            </div>
        `;
    }

    const steps = [
        { key: 'pending', label: 'অর্ডার গ্রহণ', icon: 'fa-check' },
        { key: 'preparing', label: 'প্রস্তুত হচ্ছে', icon: 'fa-fire' },
        { key: 'ontheway', label: 'ডেলিভারিতে', icon: 'fa-motorcycle' },
        { key: 'delivered', label: 'ডেলিভার্ড', icon: 'fa-box' }
    ];

    const orderLevels = { 'pending': 1, 'preparing': 2, 'ontheway': 3, 'delivered': 4 };
    const currentLevel = orderLevels[status] || 1;
    const progressPercent = Math.max(0, Math.min(100, ((currentLevel - 1) / (steps.length - 1)) * 100));

    const stepsHtml = steps.map((s, idx) => {
        const stepNum = idx + 1;
        let stepClass = '';
        if (stepNum < currentLevel) stepClass = 'completed';
        else if (stepNum === currentLevel) stepClass = 'active';

        return `
            <div class="tracker-step ${stepClass}">
                <div class="tracker-circle">
                    <i class="fas ${s.icon}"></i>
                </div>
                <div class="tracker-label">${s.label}</div>
            </div>
        `;
    }).join('');

    return `
        <div class="order-step-tracker">
            <div class="tracker-line">
                <div class="tracker-line-progress" style="width: ${progressPercent}%;"></div>
            </div>
            ${stepsHtml}
        </div>
    `;
}

// Load customer dashboard
function loadCustomerDashboard() {
    if (!state.currentUser) {
        const ordersList = document.getElementById('ordersList');
        if (ordersList) {
            ordersList.innerHTML = `
                <div class="empty-state-card">
                    <div class="empty-state-icon">
                        <i class="fas fa-user-lock"></i>
                    </div>
                    <h4>ড্যাশবোর্ড দেখতে লগইন করুন</h4>
                    <p>আপনার অর্ডার হিস্ট্রি, পছন্দের তালিকা এবং প্রোফাইল দেখার জন্য লগইন বা সাইন আপ করুন।</p>
                    <button class="btn btn-primary" onclick="showModal('loginModal')">
                        <i class="fas fa-sign-in-alt"></i> লগইন করুন
                    </button>
                </div>
            `;
        }
        return;
    }

    // 1) Update Hero Banner details
    const nameEl = document.getElementById('customerHeroName');
    const avatarEl = document.getElementById('customerAvatarCircle');
    const phoneEl = document.getElementById('customerHeroPhone');
    const locationEl = document.getElementById('customerHeroLocation');

    if (nameEl) nameEl.textContent = `স্বাগতম, ${state.currentUser.name || 'গ্রাহক'}! 👋`;
    if (avatarEl) avatarEl.textContent = (state.currentUser.name || 'পে').trim().charAt(0);
    if (phoneEl) {
        phoneEl.innerHTML = `<i class="fas fa-phone-alt"></i> ${state.currentUser.phone || 'ফোন নম্বর যোগ করুন'}`;
    }
    if (locationEl) {
        locationEl.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${state.currentUser.location || state.currentUser.address || 'ঢাকা'}`;
    }

    // 2) Stats Calculation
    const userOrders = state.orders.filter(order => order.customerId === state.currentUser.id);
    const activeOrders = userOrders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled');
    const wishlistCount = Array.isArray(state.wishlist) ? state.wishlist.length : 0;
    const totalSpent = userOrders.reduce((sum, o) => sum + (o.total || 0), 0);

    const totalOrdersEl = document.getElementById('custTotalOrders');
    const activeOrdersEl = document.getElementById('custActiveOrders');
    const wishlistCountEl = document.getElementById('custWishlistCount');
    const totalSpentEl = document.getElementById('custTotalSpent');
    const ordersTabBadgeEl = document.getElementById('ordersTabBadge');
    const wishlistTabBadgeEl = document.getElementById('wishlistTabBadge');

    if (totalOrdersEl) totalOrdersEl.textContent = userOrders.length;
    if (activeOrdersEl) activeOrdersEl.textContent = activeOrders.length;
    if (wishlistCountEl) wishlistCountEl.textContent = wishlistCount;
    if (totalSpentEl) totalSpentEl.textContent = `${totalSpent} ৳`;
    if (ordersTabBadgeEl) ordersTabBadgeEl.textContent = userOrders.length;
    if (wishlistTabBadgeEl) wishlistTabBadgeEl.textContent = wishlistCount;

    // 3) Load default tab data
    loadCustomerOrders();
}

// Load customer orders
function loadCustomerOrders() {
    const ordersList = document.getElementById('ordersList');
    if (!ordersList) return;
    
    if (!state.currentUser) return;
    
    const userOrders = state.orders.filter(order => order.customerId === state.currentUser.id);
    
    if (userOrders.length === 0) {
        ordersList.innerHTML = `
            <div class="empty-state-card">
                <div class="empty-state-icon">
                    <i class="fas fa-shopping-bag"></i>
                </div>
                <h4>আপনার এখনও কোনো অর্ডার নেই</h4>
                <p>আমাদের সুস্বাদু খাবার মেনু থেকে আপনার পছন্দের খাবার বেছে নিয়ে এখনই অর্ডার করুন!</p>
                <button class="btn btn-primary" onclick="showView('home')">
                    <i class="fas fa-utensils"></i> খাবার অর্ডার করুন
                </button>
            </div>
        `;
        return;
    }
    
    ordersList.innerHTML = '';
    
    userOrders.forEach(order => {
        const orderCard = document.createElement('div');
        orderCard.className = 'order-card';
        orderCard.innerHTML = `
            <div class="order-header">
                <div class="order-id-group">
                    <span class="order-id"><i class="fas fa-receipt" style="color: #ff6b35;"></i> অর্ডার #${order.id}</span>
                    <span class="order-date"><i class="far fa-calendar-alt"></i> ${order.orderDate || 'সাম্প্রতিক'}</span>
                </div>
                <div class="order-status status-${order.status}">
                    ${getStatusIcon(order.status)} ${getStatusText(order.status)}
                </div>
            </div>

            ${renderOrderTrackerHtml(order.status)}

            <div class="order-items">
                ${order.items.map(item => `
                    <div class="order-item">
                        <span class="order-item-name">
                            <span class="order-item-qty">${item.quantity}x</span> ${item.name}
                        </span>
                        <span class="order-item-price">${item.price * item.quantity} ৳</span>
                    </div>
                `).join('')}
            </div>

            <div class="order-footer">
                <div class="order-total-block">
                    <span class="order-total-label">পরিশোধের পরিমাণ (${getPaymentMethodText(order.paymentMethod || 'cod')}):</span>
                    <span class="order-total">${order.total} ৳</span>
                </div>
                <div class="order-actions">
                    <button class="btn-track track-order-btn" data-id="${order.id}">
                        <i class="fas fa-map-marker-alt"></i> লাইভ ট্র্যাক
                    </button>
                </div>
            </div>
        `;
        
        ordersList.appendChild(orderCard);
    });
    
    // Add event listeners
    document.querySelectorAll('.track-order-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const orderId = parseInt(e.target.closest('.track-order-btn').dataset.id);
            showOrderTracking(orderId);
        });
    });
}

// Load wishlist and render cards with fallback
async function loadWishlist() {
    const wishlistItems = document.getElementById('wishlistItems');
    if (!wishlistItems) return;

    if (!state.currentUser) {
        wishlistItems.innerHTML = `
            <div class="empty-state-card" style="grid-column: 1 / -1;">
                <div class="empty-state-icon" style="background: #fdf2f8; color: #db2777;">
                    <i class="fas fa-heart"></i>
                </div>
                <h4>উইশলিস্ট দেখতে আগে লগইন করুন</h4>
                <p>পছন্দের খাবার সংরক্ষণ করতে আপনার অ্যাকাউন্টে সাইন ইন করুন।</p>
                <button class="btn btn-primary" onclick="showModal('loginModal')">
                    <i class="fas fa-sign-in-alt"></i> লগইন করুন
                </button>
            </div>
        `;
        return;
    }

    try {
        const res = await apiPost('api_wishlist.php', {
            action: 'get',
            user_id: state.currentUser.id
        });

        if (res.success && Array.isArray(res.items) && res.items.length > 0) {
            state.wishlist = res.items.map(f => f.id);
            renderWishlistCards(wishlistItems, res.items);
            return;
        } else {
            // Local fallback
            renderLocalWishlist(wishlistItems);
        }
    } catch (err) {
        // Fallback to local storage
        renderLocalWishlist(wishlistItems);
    }
}

// Render Wishlist from local state & storage
function renderLocalWishlist(wishlistItems) {
    loadWishlistFromStorage();
    const wishFoodIds = state.wishlist || [];
    const foods = state.foodItems.filter(f => wishFoodIds.includes(f.id));

    if (foods.length === 0) {
        wishlistItems.innerHTML = `
            <div class="empty-state-card" style="grid-column: 1 / -1;">
                <div class="empty-state-icon" style="background: #fdf2f8; color: #db2777;">
                    <i class="fas fa-heart"></i>
                </div>
                <h4>পছন্দের তালিকা বর্তমানে খালি</h4>
                <p>আপনার প্রিয় খাবারগুলো পরবর্তীতে সহজে পাওয়ার জন্য হার্ট (❤️) আইকনে ক্লিক করে তালিকায় যোগ করুন।</p>
                <button class="btn btn-primary" onclick="showView('home')">
                    <i class="fas fa-search"></i> খাবার ব্রাউজ করুন
                </button>
            </div>
        `;
        return;
    }

    renderWishlistCards(wishlistItems, foods);
}

// Render Wishlist Cards
function renderWishlistCards(container, foods) {
    container.innerHTML = '';

    foods.forEach(food => {
        const inWish = isInWishlist(food.id);

        const card = document.createElement('div');
        card.className = 'food-card';
        card.innerHTML = `
            <div class="food-image">
                ${food.image 
                    ? `<img src="${food.image}" alt="${food.name}">` 
                    : `<i class="fas fa-utensils" style="font-size: 3rem; color: #ccc;"></i>`}
                ${food.isDonation ? '<div class="donation-badge">দান</div>' : ''}
            </div>
            <div class="food-content">
                <div class="food-header">
                    <div>
                        <div class="food-title">${food.name}</div>
                        <div class="food-seller">${food.seller} (${food.sellerType})</div>
                    </div>
                    <div class="food-price">${food.price} ৳</div>
                </div>
                <div class="food-description">${food.description}</div>
                <div class="food-footer">
                    <div class="food-rating">
                        <i class="fas fa-star" style="color: #ffc107;"></i> ${food.rating}
                    </div>
                    <div class="food-actions">
                        <button class="btn btn-outline favorite-btn ${inWish ? 'active' : ''}" data-id="${food.id}" title="পছন্দের তালিকা থেকে বাদ দিন">
                            <i class="${inWish ? 'fas' : 'far'} fa-heart"></i>
                        </button>
                        <button class="btn btn-primary add-to-cart-btn" data-id="${food.id}">
                            <i class="fas fa-cart-plus"></i> কার্টে যোগ
                        </button>
                    </div>
                </div>
            </div>
        `;

        container.appendChild(card);
    });

    // Event listeners
    container.querySelectorAll('.add-to-cart-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const foodId = parseInt(e.currentTarget.dataset.id, 10);
            addToCart(foodId);
        });
    });

    container.querySelectorAll('.favorite-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const foodId = parseInt(e.currentTarget.dataset.id, 10);
            toggleFavorite(foodId);
            loadWishlist(); // refresh list
        });
    });
}

// Load profile
function loadProfile() {
    if (!state.currentUser) return;
    
    const nameField = document.getElementById('profileName');
    const phoneField = document.getElementById('profilePhone');
    const addrField = document.getElementById('profileAddress');

    if (nameField) nameField.value = state.currentUser.name || '';
    if (phoneField) phoneField.value = state.currentUser.phone || '';
    if (addrField) addrField.value = state.currentUser.address || '';

    const emailDisp = document.getElementById('profileEmailDisplay');
    const roleDisp = document.getElementById('profileRoleDisplay');
    const joinDisp = document.getElementById('profileJoinDateDisplay');

    if (emailDisp) emailDisp.textContent = state.currentUser.email || 'তথ্য নেই';
    if (roleDisp) {
        roleDisp.textContent = state.currentUser.type === 'seller' 
            ? 'বিক্রেতা পার্টনার' 
            : (state.currentUser.type === 'admin' ? 'অ্যাডমিন' : 'সম্মানিত গ্রাহক');
    }
    if (joinDisp) joinDisp.textContent = state.currentUser.joinDate || '২০২৪-০১-০১';
}

// Switch order tabs
function switchOrderTab(tabName) {
    // Hide all tab contents
    document.querySelectorAll('.order-tab-content').forEach(tab => {
        tab.style.display = 'none';
    });
    
    // Remove active class from all tabs
    document.querySelectorAll('.order-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Show selected tab
    const tabContent = document.getElementById(tabName + 'Tab');
    if (tabContent) {
        tabContent.style.display = 'block';
        
        // Set active tab
        const tabButton = document.querySelector(`[data-tab="${tabName}"]`);
        if (tabButton) {
            tabButton.classList.add('active');
        }
    }
}

// Load seller dashboard
function loadSellerDashboard() {
    if (!state.currentUser) return;

    // Update seller store hero
    const storeNameEl = document.getElementById('sellerStoreName');
    const storeLocEl = document.getElementById('sellerStoreLocation');
    const typeBadgeEl = document.getElementById('sellerTypeBadge');

    if (storeNameEl) storeNameEl.textContent = state.currentUser.name || 'বিক্রেতা ড্যাশবোর্ড';
    if (storeLocEl) storeLocEl.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${state.currentUser.location || state.currentUser.address || 'ঢাকা'}`;
    if (typeBadgeEl) {
        typeBadgeEl.innerHTML = `<i class="fas fa-utensils"></i> ${state.currentUser.sellerType === 'restaurant' ? 'রেস্তোরাঁ পার্টনার' : 'হোম কুক পার্টনার'}`;
    }
    
    // Calculate stats
    const sellerOrders = state.orders.filter(order => order.sellerId === state.currentUser.id);
    const totalOrders = sellerOrders.length;
    const totalSales = sellerOrders.reduce((sum, order) => sum + order.total, 0);
    const totalFoods = state.foodItems.filter(food => food.seller === state.currentUser.name).length;
    const avgRating = state.currentUser.rating || 4.5;
    
    // Update stats
    document.getElementById('totalOrders').textContent = totalOrders;
    document.getElementById('totalSales').textContent = `${totalSales} টাকা`;
    document.getElementById('totalFoods').textContent = totalFoods;
    document.getElementById('avgRating').textContent = avgRating.toFixed(1);
    
    // Load recent orders
    loadSellerRecentOrders();
    
    // Load popular foods
    loadSellerPopularFoods();
}

// ✅ Load delivery dashboard
function loadDeliveryDashboard() {
    if (!state.currentUser) return;

    // ভবিষ্যতে: order.deliveryPartnerId অনুযায়ী ফিল্টার করা হবে
    const assignedOrders = state.orders.filter(order => order.deliveryPartnerId === state.currentUser.id);

    // এখনো আমরা deliveryPartnerId সেট করছি না, তাই সবসময় ০ দেখাবে
    // কিন্তু ভবিষ্যতে backend থেকে আসলে ready থাকবে
    const activeOrders = assignedOrders.filter(order =>
        order.status === 'pending' ||
        order.status === 'preparing' ||
        order.status === 'ontheway'
    );
    const completedOrders = assignedOrders.filter(order => order.status === 'delivered');

    // স্ট্যাটস আপডেট
    const totalAssignedEl = document.getElementById('deliveryTotalAssigned');
    const activeOrdersEl = document.getElementById('deliveryActiveOrders');
    const completedOrdersEl = document.getElementById('deliveryCompletedOrders');

    if (totalAssignedEl) totalAssignedEl.textContent = assignedOrders.length;
    if (activeOrdersEl) activeOrdersEl.textContent = activeOrders.length;
    if (completedOrdersEl) completedOrdersEl.textContent = completedOrders.length;

    // অর্ডারের লিস্ট
    const list = document.getElementById('deliveryOrdersList');
    if (!list) return;

    if (assignedOrders.length === 0) {
        list.innerHTML = '<p>আপনার সাথে এখনও কোন অর্ডার অ্যাসাইন করা হয়নি</p>';
        return;
    }

    list.innerHTML = '';

    assignedOrders.forEach(order => {
        const card = document.createElement('div');
        card.className = 'order-card';
        card.innerHTML = `
            <div class="order-header">
                <div class="order-id">অর্ডার #${order.id}</div>
                <div class="order-status status-${order.status}">${getStatusText(order.status)}</div>
            </div>
            <div class="order-items">
                ${order.items.map(item => `
                    <div class="order-item">
                        <span>${item.name} x ${item.quantity}</span>
                        <span>${item.price * item.quantity} টাকা</span>
                    </div>
                `).join('')}
            </div>
            <div class="order-footer">
                <div class="order-total">মোট: ${order.total} টাকা</div>
                <div class="order-actions">
                    <button class="btn btn-outline track-order-btn" data-id="${order.id}">
                        ট্র্যাক করুন
                    </button>
                </div>
            </div>
        `;
        list.appendChild(card);
    });

    // ট্র্যাক বাটনের ইভেন্ট
    document.querySelectorAll('#deliveryOrdersList .track-order-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const orderId = parseInt(e.target.closest('.track-order-btn').dataset.id);
            showOrderTracking(orderId);
        });
    });
}

// Load seller recent orders
function loadSellerRecentOrders() {
    const recentOrdersContainer = document.getElementById('sellerRecentOrders');
    if (!recentOrdersContainer) return;
    
    if (!state.currentUser) return;
    
    const sellerOrders = state.orders
        .filter(order => order.sellerId === state.currentUser.id)
        .slice(0, 5);
    
    if (sellerOrders.length === 0) {
        recentOrdersContainer.innerHTML = `
            <div class="empty-state-card">
                <div class="empty-state-icon">
                    <i class="fas fa-inbox"></i>
                </div>
                <h4>এখনও কোনো সাম্প্রতিক অর্ডার আসেনি</h4>
                <p>গ্রাহকরা অর্ডার করলে তা সরাসরি এখানে এবং অর্ডার ম্যানেজমেন্ট ট্যাবে প্রদর্শিত হবে।</p>
            </div>
        `;
        return;
    }
    
    recentOrdersContainer.innerHTML = '';
    
    sellerOrders.forEach(order => {
        const orderCard = document.createElement('div');
        orderCard.className = 'order-card';
        orderCard.innerHTML = `
            <div class="order-header">
                <div class="order-id-group">
                    <span class="order-id"><i class="fas fa-shopping-bag" style="color: #ff6b35;"></i> অর্ডার #${order.id}</span>
                    <span class="order-date"><i class="far fa-calendar-alt"></i> ${order.orderDate || 'আজ'}</span>
                </div>
                <div class="order-status status-${order.status}">
                    ${getStatusIcon(order.status)} ${getStatusText(order.status)}
                </div>
            </div>

            ${renderOrderTrackerHtml(order.status)}

            <div class="order-items">
                ${order.items.map(item => `
                    <div class="order-item">
                        <span class="order-item-name">
                            <span class="order-item-qty">${item.quantity}x</span> ${item.name}
                        </span>
                        <span class="order-item-price">${item.price * item.quantity} ৳</span>
                    </div>
                `).join('')}
            </div>

            <div class="order-footer">
                <div class="order-total-block">
                    <span class="order-total-label">মোট আয়:</span>
                    <span class="order-total">${order.total} ৳</span>
                </div>
                <div class="order-actions">
                    <button class="btn btn-primary update-status-btn" data-id="${order.id}">
                        <i class="fas fa-sync-alt"></i> স্ট্যাটাস আপডেট
                    </button>
                </div>
            </div>
        `;
        
        recentOrdersContainer.appendChild(orderCard);
    });
    
    // Add event listeners
    document.querySelectorAll('.update-status-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const orderId = parseInt(e.target.closest('.update-status-btn').dataset.id);
            updateOrderStatus(orderId);
        });
    });
}

// Load seller popular foods (top 3 by soldCount)
function loadSellerPopularFoods() {
    const popularFoodsContainer = document.getElementById('sellerPopularFoods');

    if (!popularFoodsContainer) return;

    if (!state.currentUser || state.userType !== 'seller') {
        popularFoodsContainer.innerHTML = '<p>আপনি লগইন করা বিক্রেতা নন</p>';
        return;
    }

    const sellerName = state.currentUser.name;

    // এই seller-এর সব খাবার নিয়ে soldCount অনুযায়ী sort
    const sellerFoods = state.foodItems
        .filter(food => food.seller === sellerName)
        .map(food => ({
            ...food,
            soldCount: food.soldCount || 0
        }))
        .sort((a, b) => b.soldCount - a.soldCount)
        .slice(0, 3);

    if (sellerFoods.length === 0) {
        popularFoodsContainer.innerHTML = '<p>এখনও কোন জনপ্রিয় খাবার নেই</প>';
        return;
    }

    popularFoodsContainer.innerHTML = '';

    sellerFoods.forEach(food => {
        const card = document.createElement('div');
        card.className = 'food-card';

        const ratingText =
            typeof food.rating === 'number'
                ? food.rating.toFixed(1)
                : (food.rating || '0.0');

        card.innerHTML = `
            <div class="food-content">
                <div class="food-header">
                    <div>
                        <div class="food-title">${food.name}</div>
                        <div class="food-category">${food.category}</div>
                    </div>
                    <div class="food-price">${food.price} টাকা</div>
                </div>
                <div class="food-footer">
                    <div class="food-seller">
                        বিক্রি হয়েছে: ${food.soldCount} বার
                    </div>
                    <div class="food-rating">
                        <i class="fas fa-star" style="color: #ffc107;"></i> ${ratingText}
                    </div>
                </div>
            </div>
        `;
        popularFoodsContainer.appendChild(card);
    });
}


// Load seller orders (real implementation)
function loadSellerOrders() {
    if (!state.currentUser || state.userType !== 'seller') return;

    const sellerId = state.currentUser.id;

    // এই Seller-এর সব অর্ডার নাও
    const sellerOrders = state.orders.filter(order => order.sellerId === sellerId);

    const pendingList = document.getElementById('pendingOrdersList');
    const activeList = document.getElementById('activeOrdersList');
    const completedList = document.getElementById('completedOrdersList');

    if (!pendingList || !activeList || !completedList) return;

    // আগের কনটেন্ট পরিষ্কার
    pendingList.innerHTML = '';
    activeList.innerHTML = '';
    completedList.innerHTML = '';

    // Status অনুযায়ী ভাগ করা
    const pendingOrders = sellerOrders.filter(order => order.status === 'pending');
    const activeOrders = sellerOrders.filter(order =>
        order.status === 'preparing' || order.status === 'ontheway'
    );
    const completedOrders = sellerOrders.filter(order =>
        order.status === 'delivered' || order.status === 'cancelled'
    );

    // Helper: একটা লিস্ট রেন্ডার করার জন্য
    function renderSellerOrderList(container, orders, emptyText) {
        if (orders.length === 0) {
            container.innerHTML = `<p>${emptyText}</p>`;
            return;
        }

        orders.forEach(order => {
            const card = document.createElement('div');
            card.className = 'order-card';
            card.innerHTML = `
                <div class="order-header">
                    <div class="order-id">অর্ডার #${order.id}</div>
                    <div class="order-status status-${order.status}">
                        ${getStatusText(order.status)}
                    </div>
                </div>
                <div class="order-items">
                    ${order.items.map(item => `
                        <div class="order-item">
                            <span>${item.name} x ${item.quantity}</span>
                            <span>${item.price * item.quantity} টাকা</span>
                        </div>
                    `).join('')}
                </div>
                <div class="order-footer">
                    <div class="order-total">মোট: ${order.total} টাকা</div>
                    <div class="order-actions">
                        <button class="btn btn-outline update-status-btn" data-id="${order.id}">
                            স্ট্যাটাস আপডেট
                        </button>
                        <button class="btn btn-outline track-order-btn" data-id="${order.id}">
                            ট্র্যাক করুন
                        </button>
                    </div>
                </div>
            `;
            container.appendChild(card);
        });
    }

    // তিনটা tab-এর কনটেন্ট ভরে দাও
    renderSellerOrderList(pendingList, pendingOrders, 'কোন পেন্ডিং অর্ডার নেই');
    renderSellerOrderList(activeList, activeOrders, 'কোন সক্রিয় অর্ডার নেই');
    renderSellerOrderList(completedList, completedOrders, 'কোন সম্পূর্ণ অর্ডার নেই');

    // ইভেন্ট লিসেনার: শুধু sellerOrdersView এর ভেতরের বাটনগুলোর জন্য
    document.querySelectorAll('#sellerOrdersView .update-status-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const orderId = parseInt(e.target.closest('.update-status-btn').dataset.id);
            updateOrderStatus(orderId);
        });
    });

    document.querySelectorAll('#sellerOrdersView .track-order-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const orderId = parseInt(e.target.closest('.track-order-btn').dataset.id);
            showOrderTracking(orderId);
        });
    });
}


// Load seller foods
function loadSellerFoods() {
    const sellerFoodsList = document.getElementById('sellerFoodsList');
    
    if (!state.currentUser) return;
    
    const sellerFoods = state.foodItems.filter(food => food.seller === state.currentUser.name);
    
    if (sellerFoods.length === 0) {
        sellerFoodsList.innerHTML = '<p>কোন খাবার যোগ করা হয়নি</p>';
        return;
    }
    
    sellerFoodsList.innerHTML = '';
    
    sellerFoods.forEach(food => {
        const foodCard = document.createElement('div');
        foodCard.className = 'food-card';
        foodCard.innerHTML = `
            <div class="food-image">
                ${food.image ? `<img src="${food.image}" alt="${food.name}">` : 
                  `<i class="fas fa-utensils" style="font-size: 3rem; color: #ccc;"></i>`}
                ${food.isDonation ? '<div class="donation-badge">দান</div>' : ''}
            </div>
            <div class="food-content">
                <div class="food-header">
                    <div>
                        <div class="food-title">${food.name}</div>
                        <div class="food-category">${food.category}</div>
                    </div>
                    <div class="food-price">${food.price} টাকা</div>
                </div>
                <div class="food-description">${food.description}</div>
                <div class="food-footer">
                    <div class="food-actions">
                        <button class="btn btn-outline edit-food-btn" data-id="${food.id}">
                            <i class="fas fa-edit"></i> সম্পাদনা
                        </button>
                        <button class="btn btn-outline delete-food-btn" data-id="${food.id}">
                            <i class="fas fa-trash"></i> মুছুন
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        sellerFoodsList.appendChild(foodCard);
    });
    
    // Add event listeners
    document.querySelectorAll('.edit-food-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const foodId = parseInt(e.target.closest('.edit-food-btn').dataset.id);
            editFoodItem(foodId);
        });
    });
    
    document.querySelectorAll('.delete-food-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const foodId = parseInt(e.target.closest('.delete-food-btn').dataset.id);
            deleteFoodItem(foodId);
        });
    });
}

// Handle add food (backend + MySQL)
async function handleAddFood(e) {
    e.preventDefault();
    
    // User logged in কিনা চেক
    if (!state.currentUser) {
        showToast('প্রথমে লগইন করুন', 'error');
        return;
    }

    // Form থেকে ডেটা নেওয়া
    const name = document.getElementById('foodName').value.trim();
    const description = document.getElementById('foodDescription').value.trim();
    const price = parseInt(document.getElementById('foodPrice').value, 10);
    const category = document.getElementById('foodCategory').value;
    const image = document.getElementById('foodImage').value.trim();
    const isDonation = document.getElementById('foodIsDonation').checked;

    // Basic validation
    if (!name || !price || !category) {
        showToast('নাম, দাম ও ক্যাটাগরি অবশ্যই দিতে হবে', 'error');
        return;
    }

    try {
        // PHP backend এ ডেটা পাঠাচ্ছি
        const res = await apiPost('api_food.php', {
            action: 'add_food',
            name: name,
            description: description,
            price: price,
            category: category,
            image_url: image,
            is_donation: isDonation ? 1 : 0,
            seller_id: state.currentUser.id,
            seller_type: state.currentUser.sellerType || '',
            location: state.currentUser.location || 'ঢাকা'
        });

        // Backend থেকে success না এলে
        if (!res.success) {
            showToast(res.message || 'খাবার যোগ করা যায়নি', 'error');
            return;
        }

        // Backend যদি নতুন food object পাঠায়
        if (res.food) {
            // PHP row → frontend format
            const newFood = mapFoodFromApi(res.food);
            state.foodItems.push(newFood);
        } else {
            // food না পাঠালে চাইলে full list আবার লোড করতে পারি
            // await loadInitialData();
        }

        // Modal বন্ধ + success toast
        hideModal('addFoodModal');
        showToast('খাবার সফলভাবে যোগ করা হয়েছে', 'success');

        // Form reset
        document.getElementById('addFoodForm').reset();

        // Seller dashboard এ নিজের খাবার লিস্ট refresh
        loadSellerFoods();

    } catch (err) {
        console.error(err);
        showToast('সার্ভারের সাথে কানেক্ট করা যায়নি', 'error');
    }
}


// Edit food item
function editFoodItem(foodId) {
    showToast('সম্পাদনা বৈশিষ্ট্য শীঘ্রই আসছে', 'info');
}

// Delete food item
function deleteFoodItem(foodId) {
    if (confirm('আপনি কি নিশ্চিত যে আপনি এই খাবারটি মুছতে চান?')) {
        state.foodItems = state.foodItems.filter(food => food.id !== foodId);
        showToast('খাবার সফলভাবে মুছে ফেলা হয়েছে', 'success');
        loadSellerFoods();
    }
}

// Update order status
function updateOrderStatus(orderId) {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;
    
    // Simple status progression for demo
    const statusFlow = ['pending', 'preparing', 'ontheway', 'delivered'];
    const currentIndex = statusFlow.indexOf(order.status);
    
    if (currentIndex < statusFlow.length - 1) {
        order.status = statusFlow[currentIndex + 1];
        showToast(`অর্ডার স্ট্যাটাস আপডেট করা হয়েছে: ${getStatusText(order.status)}`, 'success');
        
        // Seller dashboard refresh
        loadSellerDashboard();
        
        // ✅ Seller Orders পেজও রিফ্রেশ করো (যদি Seller লগইন থাকে)
        if (state.userType === 'seller') {
            loadSellerOrders();
        }
    } else {
        showToast('অর্ডার ইতিমধ্যে ডেলিভার্ড হয়েছে', 'info');
    }
}

// Load admin dashboard
function loadAdminDashboard() {
    // Calculate stats
    const totalUsers = state.users.length;
    const totalSellers = state.sellers.length;
    const totalAdmins = state.admins.length;
    const totalOrders = state.orders.length;
    const totalSales = state.orders.reduce((sum, order) => sum + order.total, 0);
    
    // Update stats
    document.getElementById('adminTotalUsers').textContent = totalUsers;
    document.getElementById('adminTotalSellers').textContent = totalSellers;
    document.getElementById('adminTotalOrders').textContent = totalOrders;
    document.getElementById('adminTotalSales').textContent = `${totalSales} টাকা`;
    
    // Load recent orders
    loadAdminRecentOrders();
    
    // Load recent registrations
    loadAdminRecentRegistrations();
}

// Load admin recent orders
function loadAdminRecentOrders() {
    const recentOrdersContainer = document.getElementById('adminRecentOrders');
    if (!recentOrdersContainer) return;
    
    const recentOrders = state.orders.slice(0, 5);
    
    if (recentOrders.length === 0) {
        recentOrdersContainer.innerHTML = `
            <div class="empty-state-card">
                <div class="empty-state-icon">
                    <i class="fas fa-clipboard-list"></i>
                </div>
                <h4>এখনও কোনো অর্ডার আসেনি</h4>
                <p>প্ল্যাটফর্মে নতুন অর্ডার আসলে তা এখানে প্রদর্শিত হবে।</p>
            </div>
        `;
        return;
    }
    
    recentOrdersContainer.innerHTML = '';
    
    recentOrders.forEach(order => {
        const orderCard = document.createElement('div');
        orderCard.className = 'order-card';
        orderCard.innerHTML = `
            <div class="order-header">
                <div class="order-id-group">
                    <span class="order-id"><i class="fas fa-receipt" style="color: #6366f1;"></i> অর্ডার #${order.id}</span>
                    <span class="order-date"><i class="far fa-calendar-alt"></i> ${order.orderDate || 'আজ'}</span>
                </div>
                <div class="order-status status-${order.status}">
                    ${getStatusIcon(order.status)} ${getStatusText(order.status)}
                </div>
            </div>

            ${renderOrderTrackerHtml(order.status)}

            <div class="order-items">
                ${order.items.map(item => `
                    <div class="order-item">
                        <span class="order-item-name">
                            <span class="order-item-qty">${item.quantity}x</span> ${item.name}
                        </span>
                        <span class="order-item-price">${item.price * item.quantity} ৳</span>
                    </div>
                `).join('')}
            </div>

            <div class="order-footer">
                <div class="order-total-block">
                    <span class="order-total-label">সর্বমোট মূল্য:</span>
                    <span class="order-total">${order.total} ৳</span>
                </div>
                <div class="order-actions">
                    <button class="btn btn-outline view-order-btn" data-id="${order.id}">
                        <i class="fas fa-eye"></i> বিস্তারিত ট্র্যাকিং
                    </button>
                </div>
            </div>
        `;
        
        recentOrdersContainer.appendChild(orderCard);
    });
    
    // Add event listeners
    document.querySelectorAll('.view-order-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const orderId = parseInt(e.target.closest('.view-order-btn').dataset.id);
            showOrderTracking(orderId);
        });
    });
}

// Load admin recent registrations
function loadAdminRecentRegistrations() {
    const registrationsContainer = document.getElementById('adminRecentRegistrations');
    if (!registrationsContainer) return;
    
    const allUsers = [...state.users, ...state.sellers, ...state.admins]
        .sort((a, b) => new Date(b.joinDate) - new Date(a.joinDate))
        .slice(0, 5);
    
    if (allUsers.length === 0) {
        registrationsContainer.innerHTML = `
            <div class="empty-state-card">
                <div class="empty-state-icon">
                    <i class="fas fa-users-slash"></i>
                </div>
                <h4>কোনো সাম্প্রতিক নিবন্ধন নেই</h4>
            </div>
        `;
        return;
    }
    
    registrationsContainer.innerHTML = '';
    
    allUsers.forEach(user => {
        const userCard = document.createElement('div');
        userCard.className = 'order-card';
        const roleText = user.type === 'seller' ? (user.sellerType === 'restaurant' ? 'রেস্তোরাঁ' : 'হোম কুক') : 
                      user.type === 'admin' ? 'অ্যাডমিন' : 'গ্রাহক';
        const roleIcon = user.type === 'seller' ? 'fa-store' : (user.type === 'admin' ? 'fa-user-shield' : 'fa-user');
        
        userCard.innerHTML = `
            <div class="order-header">
                <div class="order-id-group">
                    <span class="order-id"><i class="fas ${roleIcon}" style="color: #6366f1;"></i> ${user.name}</span>
                    <span class="badge-role" style="font-size: 0.75rem;">${roleText}</span>
                </div>
                <div class="order-status ${user.status === 'active' || user.status === 'approved' ? 'status-delivered' : 'status-pending'}">
                    ${user.status === 'active' || user.status === 'approved' ? 'সক্রিয়' : 'পেন্ডিং'}
                </div>
            </div>
            <div class="order-items">
                <div class="order-item">
                    <span class="order-item-name"><i class="fas fa-envelope" style="color: #94a3b8;"></i> ইমেইল:</span>
                    <span>${user.email}</span>
                </div>
                <div class="order-item">
                    <span class="order-item-name"><i class="fas fa-phone" style="color: #94a3b8;"></i> ফোন:</span>
                    <span>${user.phone || 'দেওয়া হয়নি'}</span>
                </div>
            </div>
            <div class="order-footer">
                <div class="order-total-block">
                    <span class="order-total-label">যোগদানের তারিখ:</span>
                    <span style="font-weight: 600; font-size: 0.9rem; color: #334155;">${user.joinDate || '২০২৪-০১-০১'}</span>
                </div>
            </div>
        `;
        
        registrationsContainer.appendChild(userCard);
    });
}

// Load admin users
function loadAdminUsers() {
    const usersTable = document.getElementById('adminUsersTable');
    usersTable.innerHTML = '';
    
    state.users.forEach(user => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${user.name}</td>
            <td>${user.email}</td>
            <td>${user.phone}</td>
            <td>${user.location}</td>
            <td>
                <span class="order-status status-${user.status}">
                    ${user.status === 'active' ? 'সক্রিয়' : 'ব্লক'}
                </span>
            </td>
            <td>
                <button class="btn btn-outline toggle-user-btn" data-id="${user.id}" data-action="${user.status === 'active' ? 'block' : 'approve'}">
                    ${user.status === 'active' ? 'ব্লক' : 'অনুমোদন'}
                </button>
            </td>
        `;
        
        usersTable.appendChild(row);
    });
    
    // Add event listeners
    document.querySelectorAll('.toggle-user-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const userId = parseInt(e.target.closest('.toggle-user-btn').dataset.id);
            const action = e.target.closest('.toggle-user-btn').dataset.action;
            toggleUserStatus(userId, action);
        });
    });
}

// Load admin sellers
function loadAdminSellers() {
    const sellersTable = document.getElementById('adminSellersTable');
    sellersTable.innerHTML = '';
    
    state.sellers.forEach(seller => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${seller.name}</td>
            <td>${seller.sellerType === 'restaurant' ? 'রেস্তোরাঁ' : 'হোম কুক'}</td>
            <td>${seller.email}</td>
            <td>${seller.location}</td>
            <td>
                <span class="order-status status-${seller.status}">
                    ${seller.status === 'approved' ? 'অনুমোদিত' : seller.status === 'pending' ? 'পেন্ডিং' : 'ব্লক'}
                </span>
            </td>
            <td>
                ${seller.status === 'pending' ? 
                    `<button class="btn btn-outline approve-seller-btn" data-id="${seller.id}">অনুমোদন</button>` : 
                    `<button class="btn btn-outline toggle-seller-btn" data-id="${seller.id}" data-action="${seller.status === 'approved' ? 'block' : 'approve'}">
                        ${seller.status === 'approved' ? 'ব্লক' : 'অনুমোদন'}
                    </button>`
                }
            </td>
        `;
        
        sellersTable.appendChild(row);
    });
    
    // Add event listeners
    document.querySelectorAll('.approve-seller-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const sellerId = parseInt(e.target.closest('.approve-seller-btn').dataset.id);
            approveSeller(sellerId);
        });
    });
    
    document.querySelectorAll('.toggle-seller-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const sellerId = parseInt(e.target.closest('.toggle-seller-btn').dataset.id);
            const action = e.target.closest('.toggle-seller-btn').dataset.action;
            toggleSellerStatus(sellerId, action);
        });
    });
}

// Load admin foods
function loadAdminFoods() {
    const foodsTable = document.getElementById('adminFoodsTable');
    foodsTable.innerHTML = '';
    
    state.foodItems.forEach(food => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${food.name}</td>
            <td>${food.seller}</td>
            <td>${food.price} টাকা</td>
            <td>${food.category}</td>
            <td>
                <span class="order-status status-active">সক্রিয়</span>
            </td>
            <td>
                <button class="btn btn-outline delete-food-admin-btn" data-id="${food.id}">
                    মুছুন
                </button>
            </td>
        `;
        
        foodsTable.appendChild(row);
    });
    
    // Add event listeners
    document.querySelectorAll('.delete-food-admin-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const foodId = parseInt(e.target.closest('.delete-food-admin-btn').dataset.id);
            deleteFoodAdmin(foodId);
        });
    });
}

// Load admin orders
function loadAdminOrders() {
    const ordersTable = document.getElementById('adminOrdersTable');
    ordersTable.innerHTML = '';
    
    state.orders.forEach(order => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>#${order.id}</td>
            <td>${order.customerName}</td>
            <td>${order.sellerName}</td>
            <td>${order.total} টাকা</td>
            <td>
                <span class="order-status status-${order.status}">${getStatusText(order.status)}</span>
            </td>
            <td>${order.orderDate}</td>
            <td>
                <button class="btn btn-outline view-order-admin-btn" data-id="${order.id}">
                    বিস্তারিত
                </button>
            </td>
        `;
        
        ordersTable.appendChild(row);
    });
    
    // Add event listeners
    document.querySelectorAll('.view-order-admin-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const orderId = parseInt(e.target.closest('.view-order-admin-btn').dataset.id);
            showOrderTracking(orderId);
        });
    });
}

// Load admin reports (top sellers + top foods)
function loadAdminReports() {
    const topSellersContainer = document.getElementById('topSellersList');
    const topFoodsContainer = document.getElementById('topFoodsList');

    if (!topSellersContainer || !topFoodsContainer) return;

    // ✅ Top Sellers: totalSales অনুযায়ী sort
    const approvedSellers = state.sellers
        .filter(seller => seller.status === 'approved')
        .map(seller => ({
            ...seller,
            totalSales: seller.totalSales || 0
        }))
        .sort((a, b) => b.totalSales - a.totalSales)
        .slice(0, 5);

    if (approvedSellers.length === 0) {
        topSellersContainer.innerHTML = '<p>কোন বিক্রেতার তথ্য পাওয়া যায়নি</p>';
    } else {
        topSellersContainer.innerHTML = '';
        approvedSellers.forEach(seller => {
            const div = document.createElement('div');
            div.className = 'order-card';

            const ratingText =
                typeof seller.rating === 'number'
                    ? seller.rating.toFixed(1)
                    : (seller.rating || '0.0');

            div.innerHTML = `
                <div class="order-header">
                    <div class="order-id">${seller.name}</div>
                    <div class="order-status status-${seller.status}">
                        ${seller.status === 'approved' ? 'অনুমোদিত' : seller.status}
                    </div>
                </div>
                <div class="order-items">
                    <div class="order-item">
                        <span>ধরন:</span>
                        <span>${seller.sellerType === 'restaurant' ? 'রেস্তোরাঁ' : 'হোম কুক'}</span>
                    </div>
                    <div class="order-item">
                        <span>অবস্থান:</span>
                        <span>${seller.location}</span>
                    </div>
                    <div class="order-item">
                        <span>মোট বিক্রয়:</span>
                        <span>${seller.totalSales} টাকা</span>
                    </div>
                    <div class="order-item">
                        <span>গড় রেটিং:</span>
                        <span>${ratingText}</span>
                    </div>
                </div>
            `;
            topSellersContainer.appendChild(div);
        });
    }

    // ✅ Top Foods: soldCount (tie হলে rating)
    const foodsWithSales = state.foodItems
        .map(food => ({
            ...food,
            soldCount: food.soldCount || 0
        }))
        .sort((a, b) => {
            if (b.soldCount === a.soldCount) {
                const ratingA = typeof a.rating === 'number' ? a.rating : 0;
                const ratingB = typeof b.rating === 'number' ? b.rating : 0;
                return ratingB - ratingA;
            }
            return b.soldCount - a.soldCount;
        })
        .slice(0, 5);

    if (foodsWithSales.length === 0) {
        topFoodsContainer.innerHTML = '<p>কোন খাবারের তথ্য পাওয়া যায়নি</p>';
    } else {
        topFoodsContainer.innerHTML = '';
        foodsWithSales.forEach(food => {
            const div = document.createElement('div');
            div.className = 'order-card';

            const ratingText =
                typeof food.rating === 'number'
                    ? food.rating.toFixed(1)
                    : (food.rating || '0.0');

            div.innerHTML = `
                <div class="order-header">
                    <div class="order-id">${food.name}</div>
                    <div class="order-status status-active">
                        বিক্রি হয়েছে: ${food.soldCount} বার
                    </div>
                </div>
                <div class="order-items">
                    <div class="order-item">
                        <span>বিক্রেতা:</span>
                        <span>${food.seller}</span>
                    </div>
                    <div class="order-item">
                        <span>বিভাগ:</span>
                        <span>${food.category}</span>
                    </div>
                    <div class="order-item">
                        <span>মূল্য:</span>
                        <span>${food.price} টাকা</span>
                    </div>
                    <div class="order-item">
                        <span>রেটিং:</span>
                        <span><i class="fas fa-star" style="color:#ffc107;"></i> ${ratingText}</span>
                    </div>
                </div>
            `;
            div.style.marginBottom = '0.75rem';
            topFoodsContainer.appendChild(div);
        });
    }

    // ✅ salesChart এ ছোট summary টেক্সট
    const salesChart = document.getElementById('salesChart');
    if (salesChart) {
        const totalSales = state.orders.reduce((sum, order) => sum + order.total, 0);
        const totalOrders = state.orders.length;

        salesChart.innerHTML = `
            <p>মোট অর্ডার: ${totalOrders}</p>
            <p>মোট বিক্রয়: ${totalSales} টাকা</p>
            <p style="font-size:0.85rem;color:#666;margin-top:0.5rem;">
                (প্রেজেন্টেশনের জন্য চাইলে পরে এখানে JS চার্ট লাইব্রেরি দিয়ে বার চার্ট যোগ করতে পারবেন)
            `;
    }
}


// Toggle user status
function toggleUserStatus(userId, action) {
    const user = state.users.find(u => u.id === userId);
    if (!user) return;
    
    user.status = action === 'block' ? 'blocked' : 'active';
    
    showToast(`ব্যবহারকারী ${action === 'block' ? 'ব্লক' : 'অনুমোদন'} করা হয়েছে`, 'success');
    loadAdminUsers();
}

// Approve seller
function approveSeller(sellerId) {
    const seller = state.sellers.find(s => s.id === sellerId);
    if (!seller) return;
    
    seller.status = 'approved';
    
    showToast('বিক্রেতা অনুমোদন করা হয়েছে', 'success');
    loadAdminSellers();
}

// Toggle seller status
function toggleSellerStatus(sellerId, action) {
    const seller = state.sellers.find(s => s.id === sellerId);
    if (!seller) return;
    
    seller.status = action === 'block' ? 'blocked' : 'approved';
    
    showToast(`বিক্রেতা ${action === 'block' ? 'ব্লক' : 'অনুমোদন'} করা হয়েছে`, 'success');
    loadAdminSellers();
}

// Delete food (admin)
function deleteFoodAdmin(foodId) {
    if (confirm('আপনি কি নিশ্চিত যে আপনি এই খাবারটি মুছতে চান?')) {
        state.foodItems = state.foodItems.filter(food => food.id !== foodId);
        showToast('খাবার সফলভাবে মুছে ফেলা হয়েছে', 'success');
        loadAdminFoods();
    }
}

// (পুরানো স্ক্রিপ্ট থেকে ছিল, রাখতে ক্ষতি নেই, তবে দরকারও নেই)
// document.addEventListener('DOMContentLoaded', initializeApp);
