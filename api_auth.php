<?php
header('Content-Type: application/json; charset=utf-8');

// DB connect
require_once 'db_config.php';

// Common JSON response helper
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

// Only POST allowed
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    send_response(false, 'Invalid request method');
}

// Read action
$action = isset($_POST['action']) ? $_POST['action'] : '';

if ($action === 'signup') {

    // ---------- SIGNUP ----------
    $name       = trim($_POST['name']        ?? '');
    $email      = trim($_POST['email']       ?? '');
    $phone      = trim($_POST['phone']       ?? '');
    $password   = $_POST['password']         ?? '';
    $address    = trim($_POST['address']     ?? '');
    $location   = trim($_POST['location']    ?? '');
    $role       = trim($_POST['role']        ?? 'customer');     // customer / seller / delivery / admin
    $sellerType = trim($_POST['seller_type'] ?? '');             // restaurant / homecook (seller হলে)
    $adminCode  = trim($_POST['admin_code']  ?? '');

    // Basic validation
    if ($name === '' || $email === '' || $phone === '' || $password === '' || $address === '' || $location === '') {
        send_response(false, 'সব ফিল্ড পূরণ করুন');
    }

    // Role validation
    $allowedRoles = ['customer', 'seller', 'delivery', 'admin'];
    if (!in_array($role, $allowedRoles, true)) {
        send_response(false, 'অবৈধ user role');
    }

    // Admin signup হলে code check
    $ADMIN_SIGNUP_CODE = 'admin123'; // frontend config এর সাথে রাখো
    if ($role === 'admin') {
        if ($adminCode === '' || $adminCode !== $ADMIN_SIGNUP_CODE) {
            send_response(false, 'অবৈধ অ্যাডমিন কোড');
        }
    }

    // Bangladesh phone regex (optional)
    if (!preg_match('/^01[3-9]\d{8}$/', $phone)) {
        send_response(false, 'দয়া করে একটি বৈধ বাংলাদেশি ফোন নম্বর দিন');
    }

    // Check existing email
    $checkSql = "SELECT id FROM users WHERE email = ? LIMIT 1";
    $stmt = $conn->prepare($checkSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare): ' . $conn->error);
    }
    $stmt->bind_param('s', $email);
    $stmt->execute();
    $stmt->store_result();
    if ($stmt->num_rows > 0) {
        $stmt->close();
        send_response(false, 'এই ইমেইলটি ইতিমধ্যে ব্যবহৃত হয়েছে');
    }
    $stmt->close();

    // Hash password
    $passwordHash = password_hash($password, PASSWORD_BCRYPT);

    // Status: seller → pending, others → active
    $status = ($role === 'seller') ? 'pending' : 'active';
    $joinDate = date('Y-m-d');

    // Insert user
    $insertSql = "
        INSERT INTO users (name, email, phone, password, role, seller_type, address, location, status, join_date)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ";
    $stmt = $conn->prepare($insertSql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare insert): ' . $conn->error);
    }
    $stmt->bind_param(
        'ssssssssss',
        $name,
        $email,
        $phone,
        $passwordHash,
        $role,
        $sellerType,
        $address,
        $location,
        $status,
        $joinDate
    );

    if (!$stmt->execute()) {
        $stmt->close();
        send_response(false, 'Signup ব্যর্থ হয়েছে: ' . $stmt->error);
    }

    $userId = $stmt->insert_id;
    $stmt->close();

    // user object (without password)
    $user = [
        'id'         => $userId,
        'name'       => $name,
        'email'      => $email,
        'phone'      => $phone,
        'role'       => $role,
        'sellerType' => $sellerType,
        'address'    => $address,
        'location'   => $location,
        'status'     => $status,
        'joinDate'   => $joinDate
    ];

    if ($role === 'seller') {
        send_response(true, 'আপনার নিবন্ধন জমা দেওয়া হয়েছে। অ্যাডমিন অনুমোদনের পর আপনি লগইন করতে পারবেন।', [
            'user' => $user
        ]);
    } else {
        send_response(true, 'সফলভাবে নিবন্ধন করা হয়েছে!', [
            'user' => $user
        ]);
    }

} elseif ($action === 'login') {

    // ---------- LOGIN ----------
    $identifier = trim($_POST['identifier'] ?? ''); // email or phone
    $password   = $_POST['password']       ?? '';
    $role       = trim($_POST['role']      ?? 'customer');

    if ($identifier === '' || $password === '') {
        send_response(false, 'ইমেইল/ফোন এবং পাসওয়ার্ড দিন');
    }

    $allowedRoles = ['customer', 'seller', 'delivery', 'admin'];
    if (!in_array($role, $allowedRoles, true)) {
        send_response(false, 'অবৈধ user role');
    }

    // Find user by email/phone + role
    $sql = "SELECT id, name, email, phone, password, role, seller_type, address, location, status, join_date 
            FROM users 
            WHERE (email = ? OR phone = ?) AND role = ?
            LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare): ' . $conn->error);
    }
    $stmt->bind_param('sss', $identifier, $identifier, $role);
    $stmt->execute();
    $result  = $stmt->get_result();
    $userRow = $result->fetch_assoc();
    $stmt->close();

    if (!$userRow) {
        send_response(false, 'ইমেইল / ফোন বা পাসওয়ার্ড ভুল');
    }

    if (!password_verify($password, $userRow['password'])) {
        send_response(false, 'ইমেইল / ফোন বা পাসওয়ার্ড ভুল');
    }

    // Status check
    if ($userRow['status'] === 'blocked') {
        send_response(false, 'আপনার একাউন্ট ব্লক করা হয়েছে।');
    }
    if ($role === 'seller' && $userRow['status'] === 'pending') {
        send_response(false, 'আপনার একাউন্ট এখনো অনুমোদিত হয়নি।');
    }

    $user = [
        'id'         => (int)$userRow['id'],
        'name'       => $userRow['name'],
        'email'      => $userRow['email'],
        'phone'      => $userRow['phone'],
        'role'       => $userRow['role'],
        'sellerType' => $userRow['seller_type'],
        'address'    => $userRow['address'],
        'location'   => $userRow['location'],
        'status'     => $userRow['status'],
        'joinDate'   => $userRow['join_date']
    ];

    send_response(true, 'সফলভাবে লগইন করা হয়েছে!', [
        'user' => $user
    ]);

} elseif ($action === 'get_profile') {

    // ---------- GET PROFILE ----------
    $userId = isset($_POST['user_id']) ? (int)$_POST['user_id'] : 0;
    if ($userId <= 0) {
        send_response(false, 'Invalid user id');
    }

    $sql = "SELECT id, name, email, phone, role, seller_type, address, location, status, join_date
            FROM users
            WHERE id = ?
            LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare): ' . $conn->error);
    }
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result  = $stmt->get_result();
    $userRow = $result->fetch_assoc();
    $stmt->close();

    if (!$userRow) {
        send_response(false, 'User পাওয়া যায়নি');
    }

    $user = [
        'id'         => (int)$userRow['id'],
        'name'       => $userRow['name'],
        'email'      => $userRow['email'],
        'phone'      => $userRow['phone'],
        'role'       => $userRow['role'],
        'sellerType' => $userRow['seller_type'],
        'address'    => $userRow['address'],
        'location'   => $userRow['location'],
        'status'     => $userRow['status'],
        'joinDate'   => $userRow['join_date']
    ];

    send_response(true, 'প্রোফাইল লোড হয়েছে', [
        'user' => $user
    ]);

} elseif ($action === 'update_profile') {

    // ---------- UPDATE PROFILE ----------
    $userId   = isset($_POST['user_id']) ? (int)$_POST['user_id'] : 0;
    $name     = trim($_POST['name']     ?? '');
    $phone    = trim($_POST['phone']    ?? '');
    $address  = trim($_POST['address']  ?? '');
    $location = trim($_POST['location'] ?? '');
    $newPass  = $_POST['new_password']  ?? '';

    if ($userId <= 0) {
        send_response(false, 'Invalid user id');
    }

    if ($name === '' || $phone === '' || $address === '' || $location === '') {
        send_response(false, 'সব ফিল্ড পূরণ করুন');
    }

    if (!preg_match('/^01[3-9]\d{8}$/', $phone)) {
        send_response(false, 'দয়া করে একটি বৈধ বাংলাদেশি ফোন নম্বর দিন');
    }

    // Check user exists
    $sql = "SELECT id, password FROM users WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare): ' . $conn->error);
    }
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result  = $stmt->get_result();
    $userRow = $result->fetch_assoc();
    $stmt->close();

    if (!$userRow) {
        send_response(false, 'User পাওয়া যায়নি');
    }

    // Update query
    if ($newPass !== '') {
        $newHash = password_hash($newPass, PASSWORD_BCRYPT);
        $updateSql = "UPDATE users 
                      SET name = ?, phone = ?, address = ?, location = ?, password = ?
                      WHERE id = ?";
        $stmt = $conn->prepare($updateSql);
        if (!$stmt) {
            send_response(false, 'Database error (prepare update): ' . $conn->error);
        }
        $stmt->bind_param('sssssi', $name, $phone, $address, $location, $newHash, $userId);
    } else {
        $updateSql = "UPDATE users 
                      SET name = ?, phone = ?, address = ?, location = ?
                      WHERE id = ?";
        $stmt = $conn->prepare($updateSql);
        if (!$stmt) {
            send_response(false, 'Database error (prepare update): ' . $conn->error);
        }
        $stmt->bind_param('ssssi', $name, $phone, $address, $location, $userId);
    }

    if (!$stmt->execute()) {
        $stmt->close();
        send_response(false, 'প্রোফাইল আপডেট ব্যর্থ হয়েছে: ' . $stmt->error);
    }
    $stmt->close();

    // Reload updated user
    $sql = "SELECT id, name, email, phone, role, seller_type, address, location, status, join_date
            FROM users WHERE id = ? LIMIT 1";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        send_response(false, 'Database error (prepare reload): ' . $conn->error);
    }
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result  = $stmt->get_result();
    $userRow = $result->fetch_assoc();
    $stmt->close();

    $user = [
        'id'         => (int)$userRow['id'],
        'name'       => $userRow['name'],
        'email'      => $userRow['email'],
        'phone'      => $userRow['phone'],
        'role'       => $userRow['role'],
        'sellerType' => $userRow['seller_type'],
        'address'    => $userRow['address'],
        'location'   => $userRow['location'],
        'status'     => $userRow['status'],
        'joinDate'   => $userRow['join_date']
    ];

    send_response(true, 'প্রোফাইল সফলভাবে আপডেট করা হয়েছে', [
        'user' => $user
    ]);

} else {

    // ---------- UNKNOWN ACTION ----------
    send_response(false, 'Invalid action');
}
?>
