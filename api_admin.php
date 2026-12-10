<?php
header('Content-Type: application/json; charset=utf-8');

require_once 'db_config.php';

/**
 * Helper: JSON response পাঠানো
 */
function send_response($success, $message = '', $extra = []) {
    $res = [
        'success' => $success,
        'message' => $message
    ];
    if (!empty($extra)) {
        $res = array_merge($res, $extra);
    }
    echo json_encode($res);
    exit;
}

/**
 * Helper: Admin user validate করা
 *  - user_id থেকে user বের করবে
 *  - admin না হলে access deny
 *  - blocked admin হলে deny
 */
function get_admin_user($conn, $adminId) {
    if ($adminId <= 0) {
        send_response(false, 'Invalid admin id');
    }

    $sql = "SELECT id, name, role, status FROM users WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare admin): ' . $conn->error);
    }
    $stmt->bind_param('i', $adminId);
    $stmt->execute();
    $res  = $stmt->get_result();
    $user = $res->fetch_assoc();
    $stmt->close();

    if (!$user) {
        send_response(false, 'Admin user পাওয়া যায়নি');
    }

    if ($user['role'] !== 'admin') {
        send_response(false, 'শুধু Admin এই কাজ করতে পারবে');
    }

    if ($user['status'] === 'blocked') {
        send_response(false, 'এই Admin একাউন্ট ব্লক করা আছে');
    }

    return $user;
}

// শুধুই POST allow করব
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    send_response(false, 'Invalid request method');
}

// কোন action?
$action  = isset($_POST['action']) ? $_POST['action'] : '';
$adminId = isset($_POST['admin_id']) ? (int)$_POST['admin_id'] : 0;

// সব admin action এর আগে admin verify
// কিছু action future এ পাবলিক হলে আলাদা ভাবে handle করা যাবে
$adminUser = get_admin_user($conn, $adminId);

/* =========================================================
 *  action = get_dashboard_stats
 *  কাজ:
 *    - মোট users (customer + delivery)
 *    - মোট sellers
 *    - মোট orders
 *    - total sales (orders.total)
 *    - optional extra: total foods, total donation foods
 * ========================================================= */
if ($action === 'get_dashboard_stats') {

    // মোট customer + delivery
    $sqlUsers = "
        SELECT 
            SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) AS total_customers,
            SUM(CASE WHEN role = 'delivery' THEN 1 ELSE 0 END) AS total_delivery,
            SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS total_admins
        FROM users
    ";
    $resUsers = $conn->query($sqlUsers);
    if (!$resUsers) {
        send_response(false, 'User stats query ব্যর্থ হয়েছে: ' . $conn->error);
    }
    $rowUsers = $resUsers->fetch_assoc();

    // মোট sellers
    $sqlSellers = "
        SELECT 
            COUNT(*) AS total_sellers,
            SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved_sellers,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_sellers
        FROM users
        WHERE role = 'seller'
    ";
    $resSellers = $conn->query($sqlSellers);
    if (!$resSellers) {
        send_response(false, 'Seller stats query ব্যর্থ হয়েছে: ' . $conn->error);
    }
    $rowSellers = $resSellers->fetch_assoc();

    // Orders + total sales
    $sqlOrders = "
        SELECT 
            COUNT(*) AS total_orders,
            COALESCE(SUM(total), 0) AS total_sales
        FROM orders
    ";
    $resOrders = $conn->query($sqlOrders);
    if (!$resOrders) {
        send_response(false, 'Order stats query ব্যর্থ হয়েছে: ' . $conn->error);
    }
    $rowOrders = $resOrders->fetch_assoc();

    // Foods count
    $sqlFoods = "
        SELECT 
            COUNT(*) AS total_foods,
            SUM(CASE WHEN is_donation = 1 THEN 1 ELSE 0 END) AS donation_foods
        FROM foods
    ";
    $resFoods = $conn->query($sqlFoods);
    if (!$resFoods) {
        send_response(false, 'Food stats query ব্যর্থ হয়েছে: ' . $conn->error);
    }
    $rowFoods = $resFoods->fetch_assoc();

    $stats = [
        'totalCustomers'   => (int)$rowUsers['total_customers'],
        'totalDelivery'    => (int)$rowUsers['total_delivery'],
        'totalAdmins'      => (int)$rowUsers['total_admins'],
        'totalSellers'     => (int)$rowSellers['total_sellers'],
        'approvedSellers'  => (int)$rowSellers['approved_sellers'],
        'pendingSellers'   => (int)$rowSellers['pending_sellers'],
        'totalOrders'      => (int)$rowOrders['total_orders'],
        'totalSales'       => (float)$rowOrders['total_sales'],
        'totalFoods'       => (int)$rowFoods['total_foods'],
        'donationFoods'    => (int)$rowFoods['donation_foods']
    ];

    send_response(true, 'Dashboard stats লোড হয়েছে', [
        'stats' => $stats
    ]);
}

/* =========================================================
 *  action = get_users
 *  কাজ:
 *    - Admin Users ট্যাবের table এর জন্য
 *    - default: শুধু customer + delivery নিয়ে আসি
 *    - optional: role filter (customer/delivery/admin)
 * ========================================================= */
elseif ($action === 'get_users') {

    $roleFilter = isset($_POST['role']) ? trim($_POST['role']) : '';

    $allowedRoles = ['', 'customer', 'delivery', 'admin'];
    if (!in_array($roleFilter, $allowedRoles, true)) {
        send_response(false, 'অবৈধ role filter');
    }

    if ($roleFilter === '') {
        // শুধু customer + delivery
        $sql = "
            SELECT id, name, email, phone, role, address, location, status, join_date
            FROM users
            WHERE role IN ('customer', 'delivery')
            ORDER BY id DESC
        ";
        $stmt = $conn->prepare($sql);
    } else {
        $sql = "
            SELECT id, name, email, phone, role, address, location, status, join_date
            FROM users
            WHERE role = ?
            ORDER BY id DESC
        ";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            send_response(false, 'Database error (prepare get_users): ' . $conn->error);
        }
        $stmt->bind_param('s', $roleFilter);
    }

    if (!$stmt) {
        send_response(false, 'Database error (prepare get_users): ' . $conn->error);
    }

    $stmt->execute();
    $res = $stmt->get_result();
    $stmt->close();

    $users = [];
    while ($row = $res->fetch_assoc()) {
        $users[] = [
            'id'       => (int)$row['id'],
            'name'     => $row['name'],
            'email'    => $row['email'],
            'phone'    => $row['phone'],
            'role'     => $row['role'],
            'address'  => $row['address'],
            'location' => $row['location'],
            'status'   => $row['status'],
            'joinDate' => $row['join_date']
        ];
    }

    send_response(true, 'User list লোড হয়েছে', [
        'users' => $users
    ]);
}

/* =========================================================
 *  action = update_user_status
 *  কাজ:
 *    - customer/delivery এর status = active/blocked করা
 *    - sellers/admin এই action থেকে change হবে না
 * ========================================================= */
elseif ($action === 'update_user_status') {

    $userId = isset($_POST['user_id']) ? (int)$_POST['user_id'] : 0;
    $status = isset($_POST['status']) ? trim($_POST['status']) : '';

    $allowedStatus = ['active', 'blocked'];
    if (!in_array($status, $allowedStatus, true)) {
        send_response(false, 'অবৈধ status');
    }

    if ($userId <= 0) {
        send_response(false, 'Invalid user id');
    }

    // User load
    $sql = "SELECT id, role FROM users WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare find user): ' . $conn->error);
    }
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $res  = $stmt->get_result();
    $user = $res->fetch_assoc();
    $stmt->close();

    if (!$user) {
        send_response(false, 'User পাওয়া যায়নি');
    }

    if (in_array($user['role'], ['seller', 'admin'], true)) {
        send_response(false, 'Seller এবং Admin status এই action দিয়ে পরিবর্তন করা যাবে না');
    }

    // Update
    $updSql = "UPDATE users SET status = ? WHERE id = ?";
    $stmt = $conn->prepare($updSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare update user): ' . $conn->error);
    }
    $stmt->bind_param('si', $status, $userId);
    if (!$stmt->execute()) {
        $err = $stmt->error;
        $stmt->close();
        send_response(false, 'User status আপডেট ব্যর্থ: ' . $err);
    }
    $stmt->close();

    send_response(true, 'User status আপডেট হয়েছে');
}

/* =========================================================
 *  action = get_sellers
 *  কাজ:
 *    - Admin Sellers ট্যাবের table
 *    - সব seller (pending/approved/blocked)
 * ========================================================= */
elseif ($action === 'get_sellers') {

    $sql = "
        SELECT id, name, email, phone, seller_type, address, location, status, join_date
        FROM users
        WHERE role = 'seller'
        ORDER BY id DESC
    ";
    $res = $conn->query($sql);
    if (!$res) {
        send_response(false, 'Seller list query ব্যর্থ: ' . $conn->error);
    }

    $sellers = [];
    while ($row = $res->fetch_assoc()) {
        $sellers[] = [
            'id'         => (int)$row['id'],
            'name'       => $row['name'],
            'email'      => $row['email'],
            'phone'      => $row['phone'],
            'sellerType' => $row['seller_type'], // restaurant / homecook
            'address'    => $row['address'],
            'location'   => $row['location'],
            'status'     => $row['status'],      // pending/approved/blocked
            'joinDate'   => $row['join_date']
        ];
    }

    send_response(true, 'Seller list লোড হয়েছে', [
        'sellers' => $sellers
    ]);
}

/* =========================================================
 *  action = update_seller_status
 *  কাজ:
 *    - seller এর status = pending / approved / blocked
 * ========================================================= */
elseif ($action === 'update_seller_status') {

    $sellerId = isset($_POST['seller_id']) ? (int)$_POST['seller_id'] : 0;
    $status   = isset($_POST['status']) ? trim($_POST['status']) : '';

    $allowed = ['pending', 'approved', 'blocked'];
    if (!in_array($status, $allowed, true)) {
        send_response(false, 'অবৈধ seller status');
    }

    if ($sellerId <= 0) {
        send_response(false, 'Invalid seller id');
    }

    $sql = "SELECT id, role FROM users WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare find seller): ' . $conn->error);
    }
    $stmt->bind_param('i', $sellerId);
    $stmt->execute();
    $res    = $stmt->get_result();
    $seller = $res->fetch_assoc();
    $stmt->close();

    if (!$seller) {
        send_response(false, 'Seller পাওয়া যায়নি');
    }

    if ($seller['role'] !== 'seller') {
        send_response(false, 'এই user seller নয়');
    }

    $updSql = "UPDATE users SET status = ? WHERE id = ?";
    $stmt = $conn->prepare($updSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare update seller): ' . $conn->error);
    }
    $stmt->bind_param('si', $status, $sellerId);
    if (!$stmt->execute()) {
        $err = $stmt->error;
        $stmt->close();
        send_response(false, 'Seller status আপডেট ব্যর্থ: ' . $err);
    }
    $stmt->close();

    send_response(true, 'Seller status আপডেট হয়েছে');
}

/* =========================================================
 *  action = get_foods
 *  কাজ:
 *    - Admin Foods ট্যাবের table
 *    - সব foods + seller name join করে
 * ========================================================= */
elseif ($action === 'get_foods') {

    $sql = "
        SELECT 
            f.id,
            f.name,
            f.description,
            f.price,
            f.category,
            f.image,
            f.is_donation,
            f.rating,
            f.sold_count,
            f.location,
            u.name AS seller_name
        FROM foods f
        LEFT JOIN users u ON f.seller_id = u.id
        ORDER BY f.id DESC
    ";
    $res = $conn->query($sql);
    if (!$res) {
        send_response(false, 'Foods list query ব্যর্থ: ' . $conn->error);
    }

    $foods = [];
    while ($row = $res->fetch_assoc()) {
        $foods[] = [
            'id'          => (int)$row['id'],
            'name'        => $row['name'],
            'description' => $row['description'],
            'price'       => (float)$row['price'],
            'category'    => $row['category'],
            'image'       => $row['image'],
            'isDonation'  => (bool)$row['is_donation'],
            'rating'      => (float)$row['rating'],
            'soldCount'   => (int)$row['sold_count'],
            'location'    => $row['location'],
            'sellerName'  => $row['seller_name']
        ];
    }

    send_response(true, 'Foods list লোড হয়েছে', [
        'foods' => $foods
    ]);
}

/* =========================================================
 *  action = delete_food
 *  কাজ:
 *    - নির্দিষ্ট food মুছে ফেলা (Admin থেকে)
 *    - future এ চাইলে order_items এর relation protect করা যেতে পারে
 * ========================================================= */
elseif ($action === 'delete_food') {

    $foodId = isset($_POST['food_id']) ? (int)$_POST['food_id'] : 0;
    if ($foodId <= 0) {
        send_response(false, 'Invalid food id');
    }

    // Optional: আগে check করা যে এই food আছে কিনা
    $sql = "SELECT id FROM foods WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare find food): ' . $conn->error);
    }
    $stmt->bind_param('i', $foodId);
    $stmt->execute();
    $res  = $stmt->get_result();
    $food = $res->fetch_assoc();
    $stmt->close();

    if (!$food) {
        send_response(false, 'Food পাওয়া যায়নি');
    }

    // এখন delete
    $delSql = "DELETE FROM foods WHERE id = ?";
    $stmt = $conn->prepare($delSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare delete food): ' . $conn->error);
    }
    $stmt->bind_param('i', $foodId);
    if (!$stmt->execute()) {
        $err = $stmt->error;
        $stmt->close();
        send_response(false, 'Food মুছতে ব্যর্থ: ' . $err);
    }
    $stmt->close();

    send_response(true, 'Food সফলভাবে মুছে ফেলা হয়েছে');
}

/* =========================================================
 *  action = get_reports
 *  কাজ:
 *    - Top sellers (total sales অনুযায়ী)
 *    - Top foods (quantity sold অনুযায়ী)
 *
 *  ধরে নিচ্ছি:
 *    - orders টেবিল: id, user_id (customer), seller_id, total, status, created_at
 *    - order_items টেবিল: id, order_id, food_id, price, quantity
 * ========================================================= */
elseif ($action === 'get_reports') {

    // Top sellers
    $sqlTopSellers = "
        SELECT 
            u.id AS seller_id,
            u.name AS seller_name,
            u.seller_type,
            u.location,
            COUNT(o.id) AS order_count,
            COALESCE(SUM(o.total), 0) AS total_sales
        FROM orders o
        INNER JOIN users u ON o.seller_id = u.id
        WHERE u.role = 'seller'
        GROUP BY u.id, u.name, u.seller_type, u.location
        ORDER BY total_sales DESC
        LIMIT 10
    ";
    $resTopSellers = $conn->query($sqlTopSellers);
    if (!$resTopSellers) {
        send_response(false, 'Top sellers query ব্যর্থ: ' . $conn->error);
    }

    $topSellers = [];
    while ($row = $resTopSellers->fetch_assoc()) {
        $topSellers[] = [
            'sellerId'    => (int)$row['seller_id'],
            'sellerName'  => $row['seller_name'],
            'sellerType'  => $row['seller_type'],
            'location'    => $row['location'],
            'orderCount'  => (int)$row['order_count'],
            'totalSales'  => (float)$row['total_sales']
        ];
    }

    // Top foods
    $sqlTopFoods = "
        SELECT 
            f.id AS food_id,
            f.name AS food_name,
            f.category,
            f.price,
            f.is_donation,
            f.location,
            COALESCE(SUM(oi.quantity), 0) AS sold_count,
            COALESCE(SUM(oi.price * oi.quantity), 0) AS total_sales
        FROM order_items oi
        INNER JOIN foods f ON oi.food_id = f.id
        GROUP BY f.id, f.name, f.category, f.price, f.is_donation, f.location
        ORDER BY sold_count DESC
        LIMIT 10
    ";
    $resTopFoods = $conn->query($sqlTopFoods);
    if (!$resTopFoods) {
        send_response(false, 'Top foods query ব্যর্থ: ' . $conn->error);
    }

    $topFoods = [];
    while ($row = $resTopFoods->fetch_assoc()) {
        $topFoods[] = [
            'foodId'      => (int)$row['food_id'],
            'foodName'    => $row['food_name'],
            'category'    => $row['category'],
            'price'       => (float)$row['price'],
            'isDonation'  => (bool)$row['is_donation'],
            'location'    => $row['location'],
            'soldCount'   => (int)$row['sold_count'],
            'totalSales'  => (float)$row['total_sales']
        ];
    }

    send_response(true, 'Reports ডেটা লোড হয়েছে', [
        'topSellers' => $topSellers,
        'topFoods'   => $topFoods
    ]);
}

/* =========================================================
 *  Unknown action
 * ========================================================= */
else {
    send_response(false, 'Invalid action');
}
?>
