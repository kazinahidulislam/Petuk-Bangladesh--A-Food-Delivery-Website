<?php
header('Content-Type: application/json; charset=utf-8');

require_once 'db_config.php';

// ---------- Helper: JSON response পাঠানো ----------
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

// ---------- Helper: user লোড করা ----------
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

// ---------- শুধু POST allow ----------
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    send_response(false, 'Invalid request method');
}

// কোন action?
$action = isset($_POST['action']) ? $_POST['action'] : '';

/* =========================================================
 *  action = get
 *  → নির্দিষ্ট user_id + ঐ user-এর role অনুযায়ী notification list
 *
 *  Frontend থেকে আসবে:
 *    - user_id (required)
 *    - optional role (customer/seller/delivery/admin)
 *
 *  Logic:
 *   - প্রথমে user_id থেকে user.role বের করব (যদি role পাঠানো না থাকে)
 *   - notification গুলো আনা হবে:
 *        1) user_id = ওই user এর
 *        2) user_id IS NULL (global)
 *        3) চাইলে future এ role ভিত্তিকও করা যাবে (target_role)
 * ========================================================= */
if ($action === 'get') {

    $userId = isset($_POST['user_id']) ? (int)$_POST['user_id'] : 0;
    $role   = isset($_POST['role']) ? trim($_POST['role']) : '';

    if ($userId <= 0) {
        send_response(false, 'Invalid user_id');
    }

    // user load করে role বের করি
    $user = get_user_by_id($conn, $userId);
    if ($role === '') {
        $role = $user['role'];  // customer / seller / delivery / admin
    }

    /**
     * আমরা এখন notifications table কে এভাবে ধরছি:
     *  id, user_id (nullable), title, message, type, is_read, created_at
     *
     * Notes:
     *  - user_id = NULL → সবার জন্য (global notification)
     *  - user_id = specific → নির্দিষ্ট user এর জন্য
     *  - type → info / promo / system / alert ইত্যাদি
     *
     * Role অনুযায়ী future এ আলাদা field (target_role) যোগ করা যাবে।
     * এখন আমরা অন্তত এইটা নিশ্চিত করছি:
     *   - user এর নিজের notification
     *   - global notification
     */

    $sql = "
        SELECT id, user_id, title, message, type, is_read, created_at
        FROM notifications
        WHERE (user_id IS NULL OR user_id = ?)
        ORDER BY created_at DESC
        LIMIT 50
    ";

    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare get notifications): ' . $conn->error);
    }
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result = $stmt->get_result();
    $stmt->close();

    $items = [];
    while ($row = $result->fetch_assoc()) {
        $items[] = [
            'id'        => (int)$row['id'],
            'user_id'   => $row['user_id'] !== null ? (int)$row['user_id'] : null,
            'title'     => $row['title'],
            'message'   => $row['message'],
            'type'      => $row['type'],         // info / promo / system / alert
            'is_read'   => (bool)$row['is_read'],
            'createdAt' => $row['created_at']
        ];
    }

    send_response(true, 'Notifications লোড হয়েছে', [
        'notifications' => $items
    ]);
}

/* =========================================================
 *  action = mark_read
 *  → নির্দিষ্ট notification read করা
 *
 *  Frontend থেকে আসবে:
 *    - notification_id
 *    - user_id (security check এর জন্য)
 *
 *  Logic:
 *    - notification টা আসলেই আছে কিনা check
 *    - যদি notification.user_id NOT NULL
 *          এবং != user_id → অন্যের notification → deny
 *    - তারপর is_read = 1 করে দিব
 * ========================================================= */
elseif ($action === 'mark_read') {

    $userId         = isset($_POST['user_id']) ? (int)$_POST['user_id'] : 0;
    $notificationId = isset($_POST['notification_id']) ? (int)$_POST['notification_id'] : 0;

    if ($userId <= 0 || $notificationId <= 0) {
        send_response(false, 'Invalid user_id বা notification_id');
    }

    // নিশ্চিত হওয়ার জন্য user check (blocked হলে allow করব না)
    get_user_by_id($conn, $userId);

    // notification load
    $sql = "SELECT id, user_id FROM notifications WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare find notification): ' . $conn->error);
    }
    $stmt->bind_param('i', $notificationId);
    $stmt->execute();
    $result   = $stmt->get_result();
    $notiRow  = $result->fetch_assoc();
    $stmt->close();

    if (!$notiRow) {
        send_response(false, 'Notification পাওয়া যায়নি');
    }

    // যদি নির্দিষ্ট user-এর জন্য সেট হয়, তাহলে অন্য user এটাকে read করতে পারবে না
    if ($notiRow['user_id'] !== null && (int)$notiRow['user_id'] !== $userId) {
        send_response(false, 'আপনি এই notification পড়ার অনুমতি রাখেন না');
    }

    // Update is_read
    $updSql = "UPDATE notifications SET is_read = 1 WHERE id = ?";
    $stmt = $conn->prepare($updSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare update notification): ' . $conn->error);
    }
    $stmt->bind_param('i', $notificationId);
    if (!$stmt->execute()) {
        $err = $stmt->error;
        $stmt->close();
        send_response(false, 'Notification read হিসেবে মার্ক করতে ব্যর্থ: ' . $err);
    }
    $stmt->close();

    send_response(true, 'Notification read হিসেবে মার্ক করা হয়েছে');

}

/* =========================================================
 *  Unknown action
 * ========================================================= */
else {
    send_response(false, 'Invalid action');
}
?>
