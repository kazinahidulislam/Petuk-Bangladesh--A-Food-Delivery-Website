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

// Helper: user info লোড করা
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

// শুধু POST allow
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    send_response(false, 'Invalid request method');
}

// action পড়া
$action = isset($_POST['action']) ? $_POST['action'] : '';

/* =========================================================
 *  action = toggle
 *  → যদি আগে wishlist-এ থাকে → remove
 *    না থাকলে → insert
 *  Required: user_id, food_id
 * ========================================================= */
if ($action === 'toggle') {

    $userId = isset($_POST['user_id']) ? (int)$_POST['user_id'] : 0;
    $foodId = isset($_POST['food_id']) ? (int)$_POST['food_id'] : 0;

    if ($userId <= 0 || $foodId <= 0) {
        send_response(false, 'Invalid user_id বা food_id');
    }

    // User check (মূলত customer-এর wishlist, তবে চাইলে future এ অন্যরাও রাখতে পারবে)
    $user = get_user_by_id($conn, $userId);
    if ($user['role'] !== 'customer') {
        // চাইলে এখানে relax করতে পারো, এখন শুধু customer এর জন্য রাখলাম
        send_response(false, 'Wishlist শুধু customer-এর জন্য উপলব্ধ');
    }

    // আগে আছে কিনা check
    $checkSql = "SELECT id FROM wishlist WHERE user_id = ? AND food_id = ? LIMIT 1";
    $stmt = $conn->prepare($checkSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare wishlist check): ' . $conn->error);
    }
    $stmt->bind_param('ii', $userId, $foodId);
    $stmt->execute();
    $stmt->store_result();
    $exists = $stmt->num_rows > 0;
    $stmt->close();

    if ($exists) {
        // থাকলে delete
        $delSql = "DELETE FROM wishlist WHERE user_id = ? AND food_id = ?";
        $stmt = $conn->prepare($delSql);
        if (!$stmt) {
            send_response(false, 'Database error (prepare wishlist delete): ' . $conn->error);
        }
        $stmt->bind_param('ii', $userId, $foodId);
        if (!$stmt->execute()) {
            $err = $stmt->error;
            $stmt->close();
            send_response(false, 'Wishlist থেকে remove ব্যর্থ হয়েছে: ' . $err);
        }
        $stmt->close();

        send_response(true, 'উইশলিস্ট থেকে সরানো হয়েছে', [
            'in_wishlist' => false
        ]);

    } else {
        // না থাকলে insert
        $insSql = "
            INSERT INTO wishlist (user_id, food_id, created_at)
            VALUES (?, ?, NOW())
        ";
        $stmt = $conn->prepare($insSql);
        if (!$stmt) {
            send_response(false, 'Database error (prepare wishlist insert): ' . $conn->error);
        }
        $stmt->bind_param('ii', $userId, $foodId);
        if (!$stmt->execute()) {
            $err = $stmt->error;
            $stmt->close();
            send_response(false, 'Wishlist-এ যোগ ব্যর্থ হয়েছে: ' . $err);
        }
        $stmt->close();

        send_response(true, 'উইশলিস্টে যোগ করা হয়েছে', [
            'in_wishlist' => true
        ]);
    }
}

/* =========================================================
 *  action = get
 *  → নির্দিষ্ট user-এর সব wishlist items
 *  Required: user_id
 *  Output: items array → frontend এ food-card এর মত render করতে পারবে
 * ========================================================= */
elseif ($action === 'get') {

    $userId = isset($_POST['user_id']) ? (int)$_POST['user_id'] : 0;
    if ($userId <= 0) {
        send_response(false, 'Invalid user_id');
    }

    $user = get_user_by_id($conn, $userId);
    if ($user['role'] !== 'customer') {
        send_response(false, 'Wishlist শুধু customer-এর জন্য উপলব্ধ');
    }

    /**
     * Wishlist → Foods + Seller info join
     *
     * আমরা ধরছি:
     *  - foods টেবিলে:
     *      id, name, description, price, category, image, is_donation, rating, seller_id
     *  - users টেবিলে (seller):
     *      id, name, seller_type, location
     *
     * Output structure frontend state.foodItems এর মত:
     *  {
     *    id, name, description, price, category,
     *    seller, sellerType, location,
     *    image, isDonation, rating
     *  }
     */
    $sql = "
        SELECT
            w.food_id,
            f.name,
            f.description,
            f.price,
            f.category,
            f.image,
            f.is_donation,
            f.rating,
            s.name AS seller_name,
            s.seller_type,
            s.location
        FROM wishlist w
        JOIN foods f ON w.food_id = f.id
        JOIN users s ON f.seller_id = s.id
        WHERE w.user_id = ?
        ORDER BY w.created_at DESC
    ";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare wishlist get): ' . $conn->error);
    }
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result = $stmt->get_result();
    $stmt->close();

    $items = [];
    while ($row = $result->fetch_assoc()) {

        // seller_type কে frontend এর sample data এর মত বাংলা label এ convert করলাম
        $sellerTypeRaw = $row['seller_type'];
        $sellerTypeBn  = $sellerTypeRaw;
        if ($sellerTypeRaw === 'restaurant') {
            $sellerTypeBn = 'রেস্তোরাঁ';
        } elseif ($sellerTypeRaw === 'homecook' || $sellerTypeRaw === 'home_cook') {
            $sellerTypeBn = 'হোম কুক';
        }

        $items[] = [
            'id'          => (int)$row['food_id'],
            'name'        => $row['name'],
            'description' => $row['description'],
            'price'       => (float)$row['price'],
            'category'    => $row['category'],
            'seller'      => $row['seller_name'],
            'sellerType'  => $sellerTypeBn,
            'location'    => $row['location'],
            'image'       => $row['image'],
            'isDonation'  => (bool)$row['is_donation'],
            'rating'      => $row['rating'] !== null ? (float)$row['rating'] : 0.0
        ];
    }

    send_response(true, 'Wishlist লোড হয়েছে', [
        'items' => $items
    ]);
}

/* =========================================================
 *  Unknown action
 * ========================================================= */
else {
    send_response(false, 'Invalid action');
}
?>
