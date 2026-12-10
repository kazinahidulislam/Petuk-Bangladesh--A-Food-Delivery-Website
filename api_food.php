<?php
header('Content-Type: application/json; charset=utf-8');

require_once 'db_config.php';

// JSON response helper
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

// শুধু POST allow করছি
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    send_response(false, 'Invalid request method');
}

// action পড়া
$action = isset($_POST['action']) ? $_POST['action'] : '';

/**
 * Helper: DB-তে seller user check করা
 * - role = seller
 * - status = approved / active
 */
function get_valid_seller($conn, $sellerId) {
    $sql = "SELECT id, name, role, seller_type, location, status 
            FROM users 
            WHERE id = ? 
            LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (seller prepare): ' . $conn->error);
    }
    $stmt->bind_param('i', $sellerId);
    $stmt->execute();
    $result   = $stmt->get_result();
    $seller   = $result->fetch_assoc();
    $stmt->close();

    if (!$seller) {
        send_response(false, 'বিক্রেতা পাওয়া যায়নি');
    }

    if ($seller['role'] !== 'seller') {
        send_response(false, 'এই user বিক্রেতা নয়');
    }

    if ($seller['status'] !== 'approved' && $seller['status'] !== 'active') {
        send_response(false, 'বিক্রেতার একাউন্ট এখনো অনুমোদিত নয়');
    }

    return $seller;
}

/**
 * Helper: seller_type ইংরেজি → বাংলা
 */
function seller_type_bn($sellerTypeEn) {
    if ($sellerTypeEn === 'restaurant') {
        return 'রেস্তোরাঁ';
    } elseif ($sellerTypeEn === 'homecook') {
        return 'হোম কুক';
    }
    return $sellerTypeEn; // fallback
}

/**
 * Helper: foods টেবিল থেকে row নিয়ে frontend-এর মত object বানানো
 */
function map_food_row_to_object($row) {
    $isDonation = ((int)$row['is_donation'] === 1);

    return [
        'id'         => (int)$row['id'],
        'name'       => $row['name'],
        'description'=> $row['description'],
        'price'      => (float)$row['price'],
        'category'   => $row['category'],
        'image'      => $row['image'],
        'isDonation' => $isDonation,
        'sellerId'   => (int)$row['seller_id'],
        'seller'     => $row['seller_name'],
        'sellerType' => seller_type_bn($row['seller_type']),
        'location'   => $row['location'],
        'rating'     => isset($row['rating']) ? (float)$row['rating'] : 0.0,
        'soldCount'  => isset($row['sold_count']) ? (int)$row['sold_count'] : 0
    ];
}

/* =========================================================
 *  action = get_foods
 *  → Home page / listing এর জন্য সব food
 *  Optional filters: location, category, is_donation, search, max_price
 * ========================================================= */
if ($action === 'get_foods') {

    $location   = trim($_POST['location']   ?? '');
    $category   = trim($_POST['category']   ?? '');
    $isDonation = $_POST['is_donation']     ?? '';
    $search     = trim($_POST['search']     ?? '');
    $maxPrice   = $_POST['max_price']       ?? '';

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
            u.id   AS seller_id,
            u.name AS seller_name,
            u.seller_type,
            u.location
        FROM foods f
        JOIN users u ON f.seller_id = u.id
        WHERE 1=1
    ";

    $types  = '';
    $params = [];

    if ($location !== '') {
        $sql    .= " AND u.location = ?";
        $types  .= 's';
        $params[]= $location;
    }

    if ($category !== '') {
        $sql    .= " AND f.category = ?";
        $types  .= 's';
        $params[]= $category;
    }

    if ($isDonation !== '' && ($isDonation === '0' || $isDonation === '1')) {
        $sql    .= " AND f.is_donation = ?";
        $types  .= 'i';
        $params[]= (int)$isDonation;
    }

    if ($maxPrice !== '' && is_numeric($maxPrice)) {
        $sql    .= " AND f.price <= ?";
        $types  .= 'd';
        $params[]= (float)$maxPrice;
    }

    if ($search !== '') {
        $sql   .= " AND (f.name LIKE ? OR f.description LIKE ? OR u.name LIKE ?)";
        $types .= 'sss';
        $searchLike = '%' . $search . '%';
        $params[] = $searchLike;
        $params[] = $searchLike;
        $params[] = $searchLike;
    }

    $sql .= " ORDER BY f.id DESC";

    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare get_foods): ' . $conn->error);
    }

    if ($types !== '') {
        $stmt->bind_param($types, ...$params);
    }

    $stmt->execute();
    $result = $stmt->get_result();

    $foods = [];
    while ($row = $result->fetch_assoc()) {
        $foods[] = map_food_row_to_object($row);
    }
    $stmt->close();

    send_response(true, 'Foods loaded', [
        'foods' => $foods
    ]);
}

/* =========================================================
 *  action = add_food
 *  → নতুন খাবার যোগ করা (Seller-এর জন্য)
 *  Required: name, price, category, seller_id
 * ========================================================= */
elseif ($action === 'add_food') {

    $name        = trim($_POST['name']        ?? '');
    $description = trim($_POST['description'] ?? '');
    $price       = $_POST['price']            ?? '';
    $category    = trim($_POST['category']    ?? '');
    $image       = trim($_POST['image']       ?? '');
    $isDonation  = $_POST['is_donation']      ?? '0';   // '0' or '1'
    $sellerId    = isset($_POST['seller_id']) ? (int)$_POST['seller_id'] : 0;

    if ($name === '' || $category === '' || $sellerId <= 0 || $price === '') {
        send_response(false, 'দয়া করে সব প্রয়োজনীয় তথ্য দিন (নাম, দাম, ক্যাটাগরি, seller)');
    }

    if (!is_numeric($price) || $price <= 0) {
        send_response(false, 'সঠিক দাম প্রদান করুন');
    }

    $isDonationInt = ($isDonation === '1' || $isDonation === 1) ? 1 : 0;
    $priceFloat    = (float)$price;

    // Seller valid কিনা check
    $seller = get_valid_seller($conn, $sellerId);

    // Insert food
    $insertSql = "
        INSERT INTO foods (
            name, description, price, category, image,
            is_donation, seller_id, rating, sold_count, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, NOW())
    ";

    $stmt = $conn->prepare($insertSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare add_food): ' . $conn->error);
    }

    // name(s), description(s), price(d), category(s), image(s), is_donation(i), seller_id(i)
    $stmt->bind_param(
        'ssdsiii',
        $name,
        $description,
        $priceFloat,
        $category,
        $image,
        $isDonationInt,
        $sellerId
    );

    if (!$stmt->execute()) {
        $err = $stmt->error;
        $stmt->close();
        send_response(false, 'খাবার যোগ ব্যর্থ হয়েছে: ' . $err);
    }

    $foodId = $stmt->insert_id;
    $stmt->close();

    // এখন নতুন food row আবার পড়ি (join করে)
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
            u.id   AS seller_id,
            u.name AS seller_name,
            u.seller_type,
            u.location
        FROM foods f
        JOIN users u ON f.seller_id = u.id
        WHERE f.id = ?
        LIMIT 1
    ";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare reload add_food): ' . $conn->error);
    }
    $stmt->bind_param('i', $foodId);
    $stmt->execute();
    $result = $stmt->get_result();
    $row    = $result->fetch_assoc();
    $stmt->close();

    if (!$row) {
        send_response(false, 'Food reload ব্যর্থ হয়েছে, কিন্তু insert হয়েছে');
    }

    $foodObj = map_food_row_to_object($row);

    send_response(true, 'খাবার সফলভাবে যোগ করা হয়েছে', [
        'food' => $foodObj
    ]);
}

/* =========================================================
 *  action = update_food
 *  → খাবার আপডেট (Seller নিজের, অথবা Admin)
 *  Required: food_id, user_id, role, name/price/category...
 * ========================================================= */
elseif ($action === 'update_food') {

    $foodId   = isset($_POST['food_id']) ? (int)$_POST['food_id'] : 0;
    $userId   = isset($_POST['user_id']) ? (int)$_POST['user_id'] : 0;
    $rolePost = trim($_POST['role'] ?? '');

    if ($foodId <= 0 || $userId <= 0) {
        send_response(false, 'অবৈধ food_id বা user_id');
    }

    // User check
    $sql = "SELECT id, role, status FROM users WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare user in update_food): ' . $conn->error);
    }
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result  = $stmt->get_result();
    $userRow = $result->fetch_assoc();
    $stmt->close();

    if (!$userRow) {
        send_response(false, 'User পাওয়া যায়নি');
    }

    $userRole   = $userRow['role'];
    $userStatus = $userRow['status'];

    if ($userStatus === 'blocked') {
        send_response(false, 'আপনার একাউন্ট ব্লক করা হয়েছে');
    }

    // শুধুই seller/admin allowed
    if ($userRole !== 'seller' && $userRole !== 'admin') {
        send_response(false, 'আপনি এই কাজ করার অনুমতি পাননি');
    }

    // Food fetch
    $sql = "SELECT * FROM foods WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare food in update_food): ' . $conn->error);
    }
    $stmt->bind_param('i', $foodId);
    $stmt->execute();
    $result  = $stmt->get_result();
    $foodRow = $result->fetch_assoc();
    $stmt->close();

    if (!$foodRow) {
        send_response(false, 'Food পাওয়া যায়নি');
    }

    // Seller হলে নিজের food ছাড়া update করতে পারবে না
    if ($userRole === 'seller' && (int)$foodRow['seller_id'] !== $userId) {
        send_response(false, 'আপনি এই খাবারের মালিক নন');
    }

    // নতুন ডাটা
    $name        = trim($_POST['name']        ?? '');
    $description = trim($_POST['description'] ?? '');
    $price       = $_POST['price']            ?? '';
    $category    = trim($_POST['category']    ?? '');
    $image       = trim($_POST['image']       ?? '');
    $isDonation  = $_POST['is_donation']      ?? '';

    if ($name === '' || $category === '' || $price === '') {
        send_response(false, 'দয়া করে নাম, দাম ও ক্যাটাগরি পূরণ করুন');
    }

    if (!is_numeric($price) || $price <= 0) {
        send_response(false, 'সঠিক দাম প্রদান করুন');
    }

    $priceFloat    = (float)$price;
    $isDonationInt = ($isDonation === '1' || $isDonation === 1) ? 1 : 0;

    $updateSql = "
        UPDATE foods
        SET name = ?, description = ?, price = ?, category = ?, image = ?, is_donation = ?
        WHERE id = ?
    ";
    $stmt = $conn->prepare($updateSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare update_food): ' . $conn->error);
    }

    $stmt->bind_param(
        'ssdsiii',
        $name,
        $description,
        $priceFloat,
        $category,
        $image,
        $isDonationInt,
        $foodId
    );

    if (!$stmt->execute()) {
        $err = $stmt->error;
        $stmt->close();
        send_response(false, 'খাবার আপডেট ব্যর্থ হয়েছে: ' . $err);
    }
    $stmt->close();

    // আপডেটের পর আবার join করে food পড়ি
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
            u.id   AS seller_id,
            u.name AS seller_name,
            u.seller_type,
            u.location
        FROM foods f
        JOIN users u ON f.seller_id = u.id
        WHERE f.id = ?
        LIMIT 1
    ";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare reload update_food): ' . $conn->error);
    }
    $stmt->bind_param('i', $foodId);
    $stmt->execute();
    $result = $stmt->get_result();
    $row    = $result->fetch_assoc();
    $stmt->close();

    if (!$row) {
        send_response(false, 'Food reload ব্যর্থ হয়েছে, কিন্তু update হয়েছে');
    }

    $foodObj = map_food_row_to_object($row);

    send_response(true, 'খাবার সফলভাবে আপডেট করা হয়েছে', [
        'food' => $foodObj
    ]);
}

/* =========================================================
 *  action = delete_food
 *  → খাবার ডিলিট (Seller নিজের, অথবা Admin)
 *  Required: food_id, user_id
 * ========================================================= */
elseif ($action === 'delete_food') {

    $foodId = isset($_POST['food_id']) ? (int)$_POST['food_id'] : 0;
    $userId = isset($_POST['user_id']) ? (int)$_POST['user_id'] : 0;

    if ($foodId <= 0 || $userId <= 0) {
        send_response(false, 'অবৈধ food_id বা user_id');
    }

    // User check
    $sql = "SELECT id, role, status FROM users WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare user in delete_food): ' . $conn->error);
    }
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result  = $stmt->get_result();
    $userRow = $result->fetch_assoc();
    $stmt->close();

    if (!$userRow) {
        send_response(false, 'User পাওয়া যায়নি');
    }

    $userRole   = $userRow['role'];
    $userStatus = $userRow['status'];

    if ($userStatus === 'blocked') {
        send_response(false, 'আপনার একাউন্ট ব্লক করা হয়েছে');
    }

    if ($userRole !== 'seller' && $userRole !== 'admin') {
        send_response(false, 'আপনি এই কাজ করার অনুমতি পাননি');
    }

    // Food check
    $sql = "SELECT seller_id FROM foods WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare food in delete_food): ' . $conn->error);
    }
    $stmt->bind_param('i', $foodId);
    $stmt->execute();
    $result  = $stmt->get_result();
    $foodRow = $result->fetch_assoc();
    $stmt->close();

    if (!$foodRow) {
        send_response(false, 'Food পাওয়া যায়নি');
    }

    if ($userRole === 'seller' && (int)$foodRow['seller_id'] !== $userId) {
        send_response(false, 'আপনি এই খাবারের মালিক নন');
    }

    // Delete
    $delSql = "DELETE FROM foods WHERE id = ?";
    $stmt   = $conn->prepare($delSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare delete_food): ' . $conn->error);
    }
    $stmt->bind_param('i', $foodId);

    if (!$stmt->execute()) {
        $err = $stmt->error;
        $stmt->close();
        send_response(false, 'খাবার মুছে ফেলা ব্যর্থ হয়েছে: ' . $err);
    }
    $stmt->close();

    send_response(true, 'খাবার সফলভাবে মুছে ফেলা হয়েছে');
}

/* =========================================================
 *  Unknown action
 * ========================================================= */
else {
    send_response(false, 'Invalid action');
}
?>
