<?php
session_start();
require __DIR__ . '/../db.php';
header('Content-Type: application/json');

// Admin-only endpoint
if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Forbidden']);
    exit;
}

$page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
$limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 15; // More logs per page
$offset = ($page - 1) * $limit;
$search = $_GET['search'] ?? '';
$startDate = $_GET['startDate'] ?? '';
$endDate = $_GET['endDate'] ?? '';

// Sorting parameters
$sortBy = $_GET['sortBy'] ?? 'timestamp';
$sortOrder = $_GET['sortOrder'] ?? 'DESC';

// Whitelist for sortBy to prevent SQL injection
$allowedSortBy = ['username', 'action', 'timestamp'];
if (!in_array($sortBy, $allowedSortBy)) {
    $sortBy = 'timestamp'; // Default to timestamp if invalid column is provided
}

// Whitelist for sortOrder
if (strtoupper($sortOrder) !== 'ASC' && strtoupper($sortOrder) !== 'DESC') {
    $sortOrder = 'DESC'; // Default to DESC
}

try {
    $conditions = [];
    $params = [];

    if (!empty($search)) {
        $conditions[] = "a.action LIKE :search";
        $params[':search'] = "%$search%";
    }

    if (!empty($startDate)) {
        $conditions[] = "DATE(a.timestamp) >= :startDate";
        $params[':startDate'] = $startDate;
    }

    if (!empty($endDate)) {
        $conditions[] = "DATE(a.timestamp) <= :endDate";
        $params[':endDate'] = $endDate;
    }

    $whereClause = "";
    if (count($conditions) > 0) {
        $whereClause = " WHERE " . implode(' AND ', $conditions);
    }

    // Get total count
    $countSql = "SELECT COUNT(*) FROM activity_logs a" . $whereClause;
    $countStmt = $pdo->prepare($countSql);
    $countStmt->execute($params);
    $totalLogs = $countStmt->fetchColumn();

    // Get paginated logs
    $sql = "SELECT a.action, a.timestamp, u.username 
            FROM activity_logs a 
            LEFT JOIN users u ON a.user_id = u.id 
            $whereClause
            ORDER BY $sortBy $sortOrder 
            LIMIT :limit OFFSET :offset";
    $stmt = $pdo->prepare($sql);
    foreach ($params as $key => &$val) {
        $stmt->bindParam($key, $val);
    }
    $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
    $stmt->execute();
    $logs = $stmt->fetchAll();

    echo json_encode(['logs' => $logs, 'total' => (int)$totalLogs]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database query failed.']);
}
?>