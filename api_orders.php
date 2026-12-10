<?php
header('Content-Type: application/json; charset=utf-8');

require_once 'db_config.php';

// Helper: JSON response পাঠানো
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

// শুধু POST allow
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    send_response(false, 'Invalid request method');
}

// action পড়া
$action = isset($_POST['action']) ? $_POST['action'] : '';

/**
 * Helper: user info লোড
 */
function get_user_by_id($conn, $userId) {
    $sql = "SELECT id, name, role, status FROM users WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare user): ' . $conn->error);
    }
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result = $stmt->get_result();
    $user   = $result->fetch_assoc();
    $stmt->close();

    if (!$user) {
        send_response(false, 'User পাওয়া যায়নি');
    }

    if ($user['status'] === 'blocked') {
        send_response(false, 'এই একাউন্ট ব্লক করা আছে');
    }

    return $user;
}

/**
 * Helper: একটি order + এর items নিয়ে একটাই object বানিয়ে return করা
 * → frontend এর state.orders এর structure follow করছি
 */
function load_order_with_items($conn, $orderId) {
    // order + customer + seller info
    $sql = "
        SELECT
            o.id,
            o.customer_id,
            c.name AS customer_name,
            o.seller_id,
            s.name AS seller_name,
            o.total_amount,
            o.status,
            o.order_date,
            o.delivery_address,
            o.payment_method
        FROM orders o
        JOIN users c ON o.customer_id = c.id
        JOIN users s ON o.seller_id = s.id
        WHERE o.id = ?
        LIMIT 1
    ";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare load_order): ' . $conn->error);
    }
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $result   = $stmt->get_result();
    $orderRow = $result->fetch_assoc();
    $stmt->close();

    if (!$orderRow) {
        return null;
    }

    // order items
    $sqlItems = "
        SELECT
            oi.food_id,
            f.name AS food_name,
            oi.price,
            oi.quantity
        FROM order_items oi
        JOIN foods f ON oi.food_id = f.id
        WHERE oi.order_id = ?
    ";
    $stmt = $conn->prepare($sqlItems);
    if (!$stmt) {
        send_response(false, 'Database error (prepare load_order_items): ' . $conn->error);
    }
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $resultItems = $stmt->get_result();
    $items       = [];
    while ($row = $resultItems->fetch_assoc()) {
        $items[] = [
            'foodId'   => (int)$row['food_id'],
            'name'     => $row['food_name'],
            'price'    => (float)$row['price'],
            'quantity' => (int)$row['quantity']
        ];
    }
    $stmt->close();

    // frontend এর মত object বানালাম
    $orderObj = [
        'id'              => (int)$orderRow['id'],
        'customerId'      => (int)$orderRow['customer_id'],
        'customerName'    => $orderRow['customer_name'],
        'sellerId'        => (int)$orderRow['seller_id'],
        'sellerName'      => $orderRow['seller_name'],
        'items'           => $items,
        'total'           => (float)$orderRow['total_amount'],
        'status'          => $orderRow['status'],
        'orderDate'       => $orderRow['order_date'],
        'deliveryAddress' => $orderRow['delivery_address'],
        'paymentMethod'   => $orderRow['payment_method']
    ];

    return $orderObj;
}

/* =========================================================
 *  action = place_order
 *  → Customer cart থেকে নতুন order তৈরি
 *  Required:
 *    customer_id, seller_id, payment_method, delivery_address, items_json
 *  items_json: JSON array [
 *      { "food_id": 1, "price": 220, "quantity": 2 },
 *      ...
 *  ]
 * ========================================================= */
if ($action === 'place_order') {

    $customerId      = isset($_POST['customer_id']) ? (int)$_POST['customer_id'] : 0;
    $sellerId        = isset($_POST['seller_id'])   ? (int)$_POST['seller_id']   : 0;
    $paymentMethod   = trim($_POST['payment_method']   ?? '');
    $deliveryAddress = trim($_POST['delivery_address'] ?? '');
    $itemsJson       = $_POST['items_json']            ?? '';

    if ($customerId <= 0 || $sellerId <= 0 || $paymentMethod === '' || $deliveryAddress === '' || $itemsJson === '') {
        send_response(false, 'দয়া করে সব প্রয়োজনীয় তথ্য দিন');
    }

    // customer check
    $customer = get_user_by_id($conn, $customerId);
    if ($customer['role'] !== 'customer') {
        send_response(false, 'শুধু customer order করতে পারবেন');
    }

    // seller check
    $seller = get_user_by_id($conn, $sellerId);
    if ($seller['role'] !== 'seller') {
        send_response(false, 'seller তথ্য সঠিক নয়');
    }
    if ($seller['status'] !== 'approved' && $seller['status'] !== 'active') {
        send_response(false, 'বিক্রেতা এখনো approve বা active নয়');
    }

    // items decode
    $items = json_decode($itemsJson, true);
    if (!is_array($items) || count($items) === 0) {
        send_response(false, 'অর্ডারে কোন আইটেম নেই');
    }

    // total হিসাব
    $totalAmount = 0;
    foreach ($items as $item) {
        $foodId   = isset($item['food_id'])   ? (int)$item['food_id']   : 0;
        $qty      = isset($item['quantity'])  ? (int)$item['quantity']  : 0;
        $price    = isset($item['price'])     ? (float)$item['price']   : 0;

        if ($foodId <= 0 || $qty <= 0 || $price <= 0) {
            send_response(false, 'আইটেমের তথ্য সঠিক নয়');
        }
        $totalAmount += ($price * $qty);
    }

    // order insert
    $status   = 'pending';
    $orderSql = "
        INSERT INTO orders (
            customer_id,
            seller_id,
            total_amount,
            status,
            order_date,
            delivery_address,
            payment_method
        )
        VALUES (?, ?, ?, ?, NOW(), ?, ?)
    ";
    $stmt = $conn->prepare($orderSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare place_order): ' . $conn->error);
    }
    $stmt->bind_param(
        'iidsss',
        $customerId,
        $sellerId,
        $totalAmount,
        $status,
        $deliveryAddress,
        $paymentMethod
    );
    if (!$stmt->execute()) {
        $err = $stmt->error;
        $stmt->close();
        send_response(false, 'অর্ডার তৈরি ব্যর্থ হয়েছে: ' . $err);
    }
    $orderId = $stmt->insert_id;
    $stmt->close();

    // order_items insert
    $itemSql = "
        INSERT INTO order_items (
            order_id,
            food_id,
            quantity,
            price
        ) VALUES (?, ?, ?, ?)
    ";
    $stmt = $conn->prepare($itemSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare order_items): ' . $conn->error);
    }

    foreach ($items as $item) {
        $foodId = (int)$item['food_id'];
        $qty    = (int)$item['quantity'];
        $price  = (float)$item['price'];

        $stmt->bind_param(
            'iiid',
            $orderId,
            $foodId,
            $qty,
            $price
        );
        if (!$stmt->execute()) {
            $err = $stmt->error;
            $stmt->close();
            send_response(false, 'অর্ডার আইটেম সেভ ব্যর্থ হয়েছে: ' . $err);
        }
    }
    $stmt->close();

    // চাইলে এখানে foods.sold_count update করতে পারো future এ

    // এখন নতুন অর্ডার আবার লোড করে পাঠাই
    $orderObj = load_order_with_items($conn, $orderId);
    if (!$orderObj) {
        send_response(false, 'অর্ডার তৈরি হয়েছে, কিন্তু ডেটা লোড ব্যর্থ');
    }

    send_response(true, 'অর্ডার সফলভাবে তৈরি হয়েছে', [
        'order' => $orderObj
    ]);
}

/* =========================================================
 *  action = get_orders_customer
 *  → customer dashboard: আমার অর্ডার
 *  Required: customer_id
 * ========================================================= */
elseif ($action === 'get_orders_customer') {

    $customerId = isset($_POST['customer_id']) ? (int)$_POST['customer_id'] : 0;
    if ($customerId <= 0) {
        send_response(false, 'Invalid customer_id');
    }

    $customer = get_user_by_id($conn, $customerId);
    if ($customer['role'] !== 'customer') {
        send_response(false, 'Invalid role for customer orders');
    }

    $sql = "
        SELECT id
        FROM orders
        WHERE customer_id = ?
        ORDER BY id DESC
    ";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare get_orders_customer): ' . $conn->error);
    }
    $stmt->bind_param('i', $customerId);
    $stmt->execute();
    $result = $stmt->get_result();
    $stmt->close();

    $orders = [];
    while ($row = $result->fetch_assoc()) {
        $orderObj = load_order_with_items($conn, (int)$row['id']);
        if ($orderObj) {
            $orders[] = $orderObj;
        }
    }

    send_response(true, 'Customer orders loaded', [
        'orders' => $orders
    ]);
}

/* =========================================================
 *  action = get_orders_seller
 *  → seller dashboard: seller এর সব order
 *  Required: seller_id
 *  Optional: status (pending/preparing/ontheway/delivered)
 * ========================================================= */
elseif ($action === 'get_orders_seller') {

    $sellerId = isset($_POST['seller_id']) ? (int)$_POST['seller_id'] : 0;
    $status   = trim($_POST['status'] ?? '');

    if ($sellerId <= 0) {
        send_response(false, 'Invalid seller_id');
    }

    $seller = get_user_by_id($conn, $sellerId);
    if ($seller['role'] !== 'seller') {
        send_response(false, 'Invalid role for seller orders');
    }

    $sql   = "SELECT id FROM orders WHERE seller_id = ?";
    $types = 'i';
    $params = [$sellerId];

    if ($status !== '') {
        $sql   .= " AND status = ?";
        $types .= 's';
        $params[] = $status;
    }

    $sql .= " ORDER BY id DESC";

    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare get_orders_seller): ' . $conn->error);
    }
    $stmt->bind_param($types, ...$params);
    $stmt->execute();
    $result = $stmt->get_result();
    $stmt->close();

    $orders = [];
    while ($row = $result->fetch_assoc()) {
        $orderObj = load_order_with_items($conn, (int)$row['id']);
        if ($orderObj) {
            $orders[] = $orderObj;
        }
    }

    send_response(true, 'Seller orders loaded', [
        'orders' => $orders
    ]);
}

/* =========================================================
 *  action = get_orders_admin
 *  → admin panel: সব অর্ডার
 *  Optional: status, seller_id, customer_id
 * ========================================================= */
elseif ($action === 'get_orders_admin') {

    $adminId    = isset($_POST['admin_id'])    ? (int)$_POST['admin_id']    : 0;
    $status     = trim($_POST['status']        ?? '');
    $sellerId   = isset($_POST['seller_id'])   ? (int)$_POST['seller_id']   : 0;
    $customerId = isset($_POST['customer_id']) ? (int)$_POST['customer_id'] : 0;

    if ($adminId <= 0) {
        send_response(false, 'Invalid admin_id');
    }

    $admin = get_user_by_id($conn, $adminId);
    if ($admin['role'] !== 'admin') {
        send_response(false, 'Only admin can view all orders');
    }

    $sql    = "SELECT id FROM orders WHERE 1=1";
    $types  = '';
    $params = [];

    if ($status !== '') {
        $sql   .= " AND status = ?";
        $types .= 's';
        $params[] = $status;
    }

    if ($sellerId > 0) {
        $sql   .= " AND seller_id = ?";
        $types .= 'i';
        $params[] = $sellerId;
    }

    if ($customerId > 0) {
        $sql   .= " AND customer_id = ?";
        $types .= 'i';
        $params[] = $customerId;
    }

    $sql .= " ORDER BY id DESC";

    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare get_orders_admin): ' . $conn->error);
    }

    if ($types !== '') {
        $stmt->bind_param($types, ...$params);
    }

    $stmt->execute();
    $result = $stmt->get_result();
    $stmt->close();

    $orders = [];
    while ($row = $result->fetch_assoc()) {
        $orderObj = load_order_with_items($conn, (int)$row['id']);
        if ($orderObj) {
            $orders[] = $orderObj;
        }
    }

    send_response(true, 'All orders loaded', [
        'orders' => $orders
    ]);
}

/* =========================================================
 *  action = update_status
 *  → Seller বা Admin order status পরিবর্তন করবে
 *  Required: order_id, user_id, new_status
 *  Allowed statuses: pending / preparing / ontheway / delivered / cancelled
 * ========================================================= */
elseif ($action === 'update_status') {

    $orderId   = isset($_POST['order_id'])   ? (int)$_POST['order_id']   : 0;
    $userId    = isset($_POST['user_id'])    ? (int)$_POST['user_id']    : 0;
    $newStatus = trim($_POST['new_status']   ?? '');

    if ($orderId <= 0 || $userId <= 0 || $newStatus === '') {
        send_response(false, 'অবৈধ order_id / user_id / status');
    }

    $allowedStatuses = ['pending', 'preparing', 'ontheway', 'delivered', 'cancelled'];
    if (!in_array($newStatus, $allowedStatuses, true)) {
        send_response(false, 'অবৈধ status মান');
    }

    $user = get_user_by_id($conn, $userId);
    $role = $user['role'];

    if ($role !== 'seller' && $role !== 'admin') {
        send_response(false, 'শুধু seller বা admin status পরিবর্তন করতে পারবেন');
    }

    // order + seller check
    $sql = "SELECT id, seller_id, status FROM orders WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare order in update_status): ' . $conn->error);
    }
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $result   = $stmt->get_result();
    $orderRow = $result->fetch_assoc();
    $stmt->close();

    if (!$orderRow) {
        send_response(false, 'অর্ডার পাওয়া যায়নি');
    }

    if ($role === 'seller' && (int)$orderRow['seller_id'] !== $userId) {
        send_response(false, 'আপনি এই অর্ডারের বিক্রেতা নন');
    }

    // Future: চাইলে status flow check করতে পারো (pending -> preparing -> ontheway -> delivered)

    $updateSql = "UPDATE orders SET status = ? WHERE id = ?";
    $stmt = $conn->prepare($updateSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare update_status): ' . $conn->error);
    }
    $stmt->bind_param('si', $newStatus, $orderId);

    if (!$stmt->execute()) {
        $err = $stmt->error;
        $stmt->close();
        send_response(false, 'Status আপডেট ব্যর্থ হয়েছে: ' . $err);
    }
    $stmt->close();

    // আপডেটের পর নতুন data পাঠাই
    $orderObj = load_order_with_items($conn, $orderId);
    if (!$orderObj) {
        send_response(false, 'Status আপডেট হয়েছে, কিন্তু order লোড ব্যর্থ');
    }

    send_response(true, 'অর্ডার স্ট্যাটাস আপডেট হয়েছে', [
        'order' => $orderObj
    ]);
}

/* =========================================================
 *  Unknown action
 * ========================================================= */
else {
    send_response(false, 'Invalid action');
}
?>
