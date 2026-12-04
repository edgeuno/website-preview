<?php
/**
 * Plugin Name: EdgeUno Quote Intake
 * Description: Receives website inquiries, assigns a receipt and queues delivery to the appropriate team.
 * Version: 1.0.0
 * Requires at least: 5.8
 * Requires PHP: 7.4
 */
defined('ABSPATH') || exit;

if (is_readable(__DIR__ . '/zoho.php')) {
    require_once __DIR__ . '/zoho.php';
}

final class EdgeUno_Quote_Intake {
    const NS = 'edgeuno-quotes/v1';
    const CRON = 'edgeuno_quotes_process_queue';
    const VERSION = '1';
    const PER_PAGE = 20;

    private static function table() {
        global $wpdb;
        return $wpdb->prefix . 'edgeuno_quotes';
    }

    private static function limits_table() {
        global $wpdb;
        return $wpdb->prefix . 'edgeuno_quote_limits';
    }

    public static function schedules($schedules) {
        $schedules['edgeuno_quotes_five_minutes'] = array('interval' => 300, 'display' => 'Every five minutes (EdgeUno quotes)');
        return $schedules;
    }

    public static function activate() {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $quotes = self::table();
        $limits = self::limits_table();
        $collation = $wpdb->get_charset_collate();
        dbDelta("CREATE TABLE $quotes (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            request_key char(36) NOT NULL,
            fingerprint char(64) NOT NULL,
            reference varchar(24) NOT NULL,
            email_key char(64) NOT NULL DEFAULT '',
            payload longtext NOT NULL,
            created_at datetime NOT NULL,
            mail_state varchar(12) NOT NULL DEFAULT 'pending',
            mail_attempts int unsigned NOT NULL DEFAULT 0,
            mail_next bigint unsigned NOT NULL DEFAULT 0,
            mail_lease char(36) NOT NULL DEFAULT '',
            mail_error varchar(100) NOT NULL DEFAULT '',
            crm_state varchar(12) NOT NULL DEFAULT 'pending',
            crm_attempts int unsigned NOT NULL DEFAULT 0,
            crm_next bigint unsigned NOT NULL DEFAULT 0,
            crm_lease char(36) NOT NULL DEFAULT '',
            crm_error varchar(100) NOT NULL DEFAULT '',
            PRIMARY KEY  (id),
            UNIQUE KEY request_key (request_key),
            UNIQUE KEY reference (reference),
            KEY email_key (email_key),
            KEY mail_queue (mail_state,mail_next),
            KEY crm_queue (crm_state,crm_next)
        ) $collation;");
        dbDelta("CREATE TABLE $limits (
            bucket char(64) NOT NULL,
            hits int unsigned NOT NULL DEFAULT 0,
            expires bigint unsigned NOT NULL,
            PRIMARY KEY  (bucket),
            KEY expiry (expires)
        ) $collation;");
        if (self::tables_present()) {
            update_option('edgeuno_quotes_schema', self::VERSION, false);
        }
        if (!wp_next_scheduled(self::CRON)) {
            wp_schedule_event(time() + 30, 'edgeuno_quotes_five_minutes', self::CRON);
        }
    }

    public static function deactivate() {
        wp_clear_scheduled_hook(self::CRON);
        wp_clear_scheduled_hook('edgeuno_quotes_process_soon');
    }

    private static function tables_present() {
        global $wpdb;
        foreach (array(self::table(), self::limits_table()) as $table) {
            if ($table !== $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($table)))) {
                return false;
            }
        }
        return true;
    }

    private static function operational() {
        return get_option('edgeuno_quotes_schema') === self::VERSION && self::tables_present();
    }

    public static function routes() {
        register_rest_route(self::NS, '/status', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'status'), 'permission_callback' => '__return_true',
        ));
        register_rest_route(self::NS, '/requests', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'receive'), 'permission_callback' => '__return_true',
        ));
    }

    private static function allowed_origin($origin) {
        $home = wp_parse_url(home_url('/'));
        $home_origin = $home['scheme'] . '://' . $home['host'] . (isset($home['port']) ? ':' . $home['port'] : '');
        return in_array($origin, array($home_origin, 'https://edgeuno.github.io', 'https://edgeuno.com', 'https://www.edgeuno.com'), true);
    }

    public static function cors($served, $result, $request) {
        if (strpos($request->get_route(), '/' . self::NS . '/') !== 0) {
            return $served;
        }
        // Replace the broader WordPress REST defaults only for our two public routes.
        header_remove('Access-Control-Allow-Origin');
        header_remove('Access-Control-Allow-Credentials');
        header_remove('Access-Control-Allow-Methods');
        header_remove('Access-Control-Allow-Headers');
        header('Vary: Origin', false);
        header('Cache-Control: no-store, private');
        $origin = $request->get_header('origin');
        if (self::allowed_origin($origin)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type');
        }
        return $served;
    }

    public static function status() {
        $ready = self::operational();
        return new WP_REST_Response(array('version' => 1, 'accepting' => $ready), $ready ? 200 : 503);
    }

    private static function error($code, $status) {
        return new WP_Error('edgeuno_quotes_' . $code, str_replace('_', ' ', $code), array('status' => $status));
    }

    private static function parse($body) {
        if (!is_array($body) || ($body['consent'] ?? null) !== true || ($body['websiteTrap'] ?? '') !== '') {
            return self::error('invalid_request', 422);
        }
        $max = array(
            'requestId' => 36, 'firstName' => 80, 'lastName' => 80, 'email' => 254,
            'company' => 180, 'phone' => 40, 'topic' => 40, 'product' => 40, 'market' => 100, 'site' => 100,
            'location' => 180, 'capacity' => 100, 'commit' => 100, 'details' => 4000, 'language' => 16,
        );
        $data = array();
        foreach ($max as $name => $length) {
            $raw = $body[$name] ?? '';
            if (!is_string($raw) || !preg_match('/^.{0,' . $length . '}$/usD', $raw)) {
                return self::error('invalid_' . strtolower($name), 422);
            }
            if ($name === 'email') {
                $data[$name] = trim($raw);
            } else {
                $data[$name] = $name === 'details' ? sanitize_textarea_field($raw) : sanitize_text_field($raw);
            }
        }
        $data['requestId'] = strtolower($data['requestId']);
        if (!preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/D', $data['requestId'])) {
            return self::error('invalid_request_id', 422);
        }
        if (!$data['firstName'] || !$data['lastName'] || !$data['company'] || !is_email($data['email'])) {
            return self::error('invalid_contact', 422);
        }
        if (!in_array($data['topic'], array('sales', 'general', 'support', 'media', 'feedback'), true)
            || !in_array(strtolower($data['language']), array('en', 'es', 'es-419', 'pt', 'pt-br', 'zh', 'zh-hans'), true)) {
            return self::error('invalid_request_options', 422);
        }
        $data['consent'] = true;
        return $data;
    }

    private static function email_key($email) {
        return hash('sha256', strtolower(trim($email)));
    }

    private static function receipt($row, $fingerprint) {
        if (!hash_equals((string) $row->fingerprint, $fingerprint)) {
            return self::error('request_id_conflict', 409);
        }
        return new WP_REST_Response(array('received' => true, 'reference' => $row->reference), 200);
    }

    private static function check_limit($key, $maximum) {
        global $wpdb;
        $now = time();
        $seconds = 900;
        $slot = intdiv($now, $seconds);
        $bucket = hash_hmac('sha256', $slot . '|' . $key, wp_salt('nonce'));
        $table = self::limits_table();
        $ok = $wpdb->query($wpdb->prepare(
            "INSERT INTO $table (bucket,hits,expires) VALUES (%s,1,%d) ON DUPLICATE KEY UPDATE hits = hits + 1",
            $bucket, ($slot + 1) * $seconds
        ));
        if ($ok === false) {
            return self::error('intake_unavailable', 503);
        }
        $count = $wpdb->get_var($wpdb->prepare("SELECT hits FROM $table WHERE bucket=%s", $bucket));
        if ($count === null) {
            return self::error('intake_unavailable', 503);
        }
        return (int) $count > $maximum ? self::error('too_many_requests', 429) : true;
    }

    public static function receive($request) {
        global $wpdb;
        if (!self::allowed_origin($request->get_header('origin'))) {
            return self::error('origin_denied', 403);
        }
        if (strlen($request->get_body()) > 32768) {
            return self::error('request_too_large', 413);
        }
        if (!$request->is_json_content_type()) {
            return self::error('json_required', 415);
        }
        $data = self::parse($request->get_json_params());
        if (is_wp_error($data)) {
            return $data;
        }
        if (!self::operational()) {
            return self::error('intake_unavailable', 503);
        }
        $table = self::table();
        $json = wp_json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($json === false) {
            return self::error('invalid_request', 422);
        }
        $fingerprint = hash('sha256', $json);
        $key = $data['requestId'];
        $lookup = $wpdb->prepare("SELECT reference,fingerprint FROM $table WHERE request_key=%s", $key);
        $existing = $wpdb->get_row($lookup);
        if ($existing) {
            return self::receipt($existing, $fingerprint);
        }
        // Use the web server's canonical peer IP. Never trust user-supplied forwarding headers.
        $ip = isset($_SERVER['REMOTE_ADDR']) ? (string) $_SERVER['REMOTE_ADDR'] : 'unknown';
        foreach (array('ip:' . $ip => 50, 'email:' . strtolower($data['email']) => 10) as $identity => $maximum) {
            $allowed = self::check_limit($identity, $maximum);
            if (is_wp_error($allowed)) {
                return $allowed;
            }
        }
        $reference = 'E1Q-' . strtoupper(bin2hex(random_bytes(8)));
        // Database error logs must never include the SQL literal containing a person's submission.
        $previous = $wpdb->suppress_errors(true);
        try {
            $inserted = $wpdb->query($wpdb->prepare(
                "INSERT INTO $table (request_key,fingerprint,reference,email_key,payload,created_at,crm_state)
                 VALUES (%s,%s,%s,%s,%s,%s,%s) ON DUPLICATE KEY UPDATE id=id",
                $key, $fingerprint, $reference, self::email_key($data['email']), $json,
                gmdate('Y-m-d H:i:s'), $data['topic'] === 'sales' ? 'pending' : 'skip'
            ));
        } finally {
            $wpdb->suppress_errors($previous);
        }
        // A readback also covers a competing identical request and an ambiguous write result.
        $stored = $wpdb->get_row($lookup);
        if (!$stored) {
            return self::error('intake_unavailable', 503);
        }
        $response = self::receipt($stored, $fingerprint);
        if ($inserted === 1 && !is_wp_error($response)) {
            $response->set_status(201);
            if (!wp_next_scheduled('edgeuno_quotes_process_soon')) {
                wp_schedule_single_event(time() + 1, 'edgeuno_quotes_process_soon');
            }
        }
        return $response;
    }

    private static function crm_status() {
        return function_exists('edgeuno_quotes_zoho_status') ? edgeuno_quotes_zoho_status() : 'disabled';
    }

    private static function mail($reference, $data) {
        $recipients = array('support' => 'support@edgeuno.com', 'media' => 'marketing@edgeuno.com');
        $to = $recipients[$data['topic']] ?? 'sales@edgeuno.com';
        $lines = array('Reference: ' . $reference);
        $labels = array(
            'topic' => 'Topic', 'firstName' => 'First name', 'lastName' => 'Last name',
            'company' => 'Company', 'email' => 'Reply email', 'phone' => 'Phone', 'language' => 'Preferred language',
            'product' => 'Service', 'market' => 'Market', 'site' => 'Facility', 'location' => 'Location',
            'capacity' => 'Capacity', 'commit' => 'Commit', 'details' => 'Project details',
        );
        foreach ($labels as $name => $label) {
            if (isset($data[$name]) && $data[$name] !== '') {
                $lines[] = $label . ': ' . $data[$name];
            }
        }
        $headers = array('Content-Type: text/plain; charset=UTF-8', 'Reply-To: ' . $data['email']);
        $ok = wp_mail($to, 'EdgeUno website inquiry ' . $reference, implode("\n", $lines), $headers);
        return $ok ? true : new WP_Error('mail_transport_failed', '', array('retryable' => true));
    }

    public static function process() {
        global $wpdb;
        if (!self::operational()) {
            return;
        }
        $limits = self::limits_table();
        $wpdb->query($wpdb->prepare("DELETE FROM $limits WHERE expires <= %d", time()));
        self::process_channel('mail');
        if (self::crm_status() === 'ready' && function_exists('edgeuno_quotes_zoho_send')) {
            self::process_channel('crm');
        }
    }

    private static function process_channel($channel) {
        global $wpdb;
        // Both identifiers originate only from the two internal calls in process().
        $table = self::table();
        $state = $channel . '_state';
        $next = $channel . '_next';
        $lease = $channel . '_lease';
        $attempts = $channel . '_attempts';
        $error = $channel . '_error';
        $ids = $wpdb->get_col($wpdb->prepare(
            "SELECT id FROM $table WHERE $state IN ('pending','processing') AND $next <= %d ORDER BY id LIMIT 8", time()
        ));
        foreach ($ids as $id) {
            $token = wp_generate_uuid4();
            $now = time();
            $claimed = $wpdb->query($wpdb->prepare(
                "UPDATE $table SET $state='processing', $next=%d, $lease=%s, $attempts=$attempts+1
                 WHERE id=%d AND $state IN ('pending','processing') AND $next <= %d",
                $now + 300, $token, $id, $now
            ));
            if ($claimed !== 1) {
                continue;
            }
            $row = $wpdb->get_row($wpdb->prepare("SELECT reference,payload,$attempts AS attempt FROM $table WHERE id=%d AND $lease=%s", $id, $token));
            if (!$row) {
                continue;
            }
            $payload = json_decode($row->payload, true);
            if (!is_array($payload)) {
                $result = new WP_Error('stored_payload_invalid', '', array('retryable' => false));
            } else {
                try {
                    $result = $channel === 'mail' ? self::mail($row->reference, $payload) : edgeuno_quotes_zoho_send($row->reference, $payload);
                } catch (Throwable $failure) {
                    $result = new WP_Error('delivery_interrupted', '', array('retryable' => true));
                }
            }
            $done = $result === true;
            $meta = is_wp_error($result) ? $result->get_error_data() : array();
            $code = is_wp_error($result) ? substr(sanitize_key($result->get_error_code()), 0, 100) : ($done ? '' : 'unexpected_response');
            $retry = !$done && (!is_array($meta) || !isset($meta['retryable']) || $meta['retryable']) && (int) $row->attempt < 12;
            $outcome = $done ? 'sent' : ($retry ? 'pending' : 'failed');
            $due = $retry ? $now + min(3600, 60 * (2 ** min(6, (int) $row->attempt - 1))) + wp_rand(0, 15) : 0;
            // Only the worker holding this lease may mark its attempt complete.
            $wpdb->query($wpdb->prepare(
                "UPDATE $table SET $state=%s, $next=%d, $lease='', $error=%s WHERE id=%d AND $lease=%s",
                $outcome, $due, $code, $id, $token
            ));
        }
    }

    public static function register_eraser($erasers) {
        $erasers['edgeuno-quote-intake'] = array(
            'eraser_friendly_name' => 'EdgeUno website inquiries',
            'callback' => array(__CLASS__, 'erase_personal_data'),
        );
        return $erasers;
    }

    /** Called by the WordPress privacy workflow for an approved personal-data erasure request. */
    public static function erase_personal_data($email, $page = 1) {
        global $wpdb;
        $result = array('items_removed' => false, 'items_retained' => false, 'messages' => array(), 'done' => true);
        if (!is_email($email)) {
            return $result;
        }
        $table = self::table();
        $key = self::email_key($email);
        $now = time();
        // Remove in small batches; cleared rows drop out of the remaining result set immediately.
        $count = $wpdb->query($wpdb->prepare(
            "UPDATE $table SET payload='{}', email_key='', fingerprint='',
             mail_state='erased', mail_lease='', mail_error='', crm_state='erased', crm_lease='', crm_error=''
             WHERE email_key=%s AND (mail_state!='processing' OR mail_next<=%d)
             AND (crm_state!='processing' OR crm_next<=%d) ORDER BY id LIMIT 50", $key, $now, $now
        ));
        if ($count === false) {
            $result['items_retained'] = true;
            $result['messages'][] = 'Local inquiry erasure could not complete. Retry from the WordPress privacy tools.';
            return $result;
        }
        $result['items_removed'] = $count > 0;
        if ($count > 0) {
            $result['messages'][] = 'Local inquiry details were erased. Check team email and Zoho separately for previously delivered copies.';
        }
        if ($count === 50) {
            $result['done'] = false;
        } elseif ($wpdb->get_var($wpdb->prepare("SELECT id FROM $table WHERE email_key=%s LIMIT 1", $key))) {
            $result['items_retained'] = true;
            $result['messages'][] = 'Delivery of a matching inquiry is in progress. Retry erasure once delivery completes.';
        }
        return $result;
    }

    public static function menu() {
        add_management_page('EdgeUno quote requests', 'EdgeUno quotes', 'manage_options', 'edgeuno-quotes', array(__CLASS__, 'admin'));
    }

    public static function retry() {
        global $wpdb;
        if (!current_user_can('manage_options')) {
            wp_die('Forbidden', '', array('response' => 403));
        }
        $id = isset($_POST['quote_id']) ? absint($_POST['quote_id']) : 0;
        $channel = isset($_POST['channel']) && is_string($_POST['channel']) ? sanitize_key(wp_unslash($_POST['channel'])) : '';
        check_admin_referer('edgeuno_quotes_retry_' . $id . '_' . $channel);
        if ($id && in_array($channel, array('mail', 'crm'), true)) {
            $table = self::table();
            $wpdb->query($wpdb->prepare(
                "UPDATE $table SET {$channel}_state='pending', {$channel}_attempts=0, {$channel}_next=0, {$channel}_error=''
                 WHERE id=%d AND {$channel}_state IN ('pending','failed')", $id
            ));
            if (!wp_next_scheduled('edgeuno_quotes_process_soon')) {
                wp_schedule_single_event(time() + 1, 'edgeuno_quotes_process_soon');
            }
        }
        wp_safe_redirect(admin_url('tools.php?page=edgeuno-quotes'));
        exit;
    }

    public static function admin() {
        global $wpdb;
        if (!current_user_can('manage_options')) {
            wp_die('Forbidden', '', array('response' => 403));
        }
        $table = self::table();
        $page = isset($_GET['paged']) ? max(1, absint($_GET['paged'])) : 1;
        $total = (int) $wpdb->get_var("SELECT COUNT(*) FROM $table");
        $page = min($page, max(1, (int) ceil($total / self::PER_PAGE)));
        $rows = $wpdb->get_results($wpdb->prepare(
            "SELECT * FROM $table ORDER BY id DESC LIMIT %d OFFSET %d", self::PER_PAGE, ($page - 1) * self::PER_PAGE
        ));
        echo '<div class="wrap"><h1>EdgeUno quote requests</h1><p>CRM configuration: <strong>' . esc_html(self::crm_status()) . '</strong>. ';
        echo 'Requests appear here when received. Mail marked sent was accepted by the WordPress mail transport.</p>';
        echo '<table class="widefat striped"><thead><tr><th>Received (UTC)</th><th>Reference and request</th><th>Team email</th><th>CRM</th></tr></thead><tbody>';
        foreach ($rows as $row) {
            $data = json_decode($row->payload, true);
            echo '<tr><td>' . esc_html($row->created_at) . '</td><td><details><summary>' . esc_html($row->reference) . '</summary><dl>';
            if (is_array($data)) {
                foreach ($data as $key => $value) {
                    if (in_array($key, array('requestId', 'consent'), true) || $value === '' || !is_scalar($value)) {
                        continue;
                    }
                    echo '<dt><strong>' . esc_html($key) . '</strong></dt><dd style="white-space:pre-wrap">' . esc_html((string) $value) . '</dd>';
                }
            }
            echo '</dl></details></td>';
            foreach (array('mail', 'crm') as $channel) {
                $state = $row->{$channel . '_state'};
                echo '<td>' . esc_html($state);
                if ($row->{$channel . '_error'}) {
                    echo ' (' . esc_html($row->{$channel . '_error'}) . ')';
                }
                if ($state === 'failed' || ($state === 'pending' && (int) $row->{$channel . '_attempts'} > 0)) {
                    echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
                    wp_nonce_field('edgeuno_quotes_retry_' . $row->id . '_' . $channel);
                    echo '<input type="hidden" name="action" value="edgeuno_quotes_retry">';
                    echo '<input type="hidden" name="quote_id" value="' . esc_attr($row->id) . '">';
                    echo '<input type="hidden" name="channel" value="' . esc_attr($channel) . '">';
                    submit_button('Retry', 'secondary small', 'submit', false);
                    echo '</form>';
                }
                echo '</td>';
            }
            echo '</tr>';
        }
        if (!$rows) {
            echo '<tr><td colspan="4">No requests received.</td></tr>';
        }
        echo '</tbody></table><p>' . esc_html(number_format_i18n($total)) . ' requests. ';
        $base = admin_url('tools.php?page=edgeuno-quotes');
        if ($page > 1) {
            echo '<a href="' . esc_url(add_query_arg('paged', $page - 1, $base)) . '">Newer requests</a> ';
        }
        if ($page * self::PER_PAGE < $total) {
            echo '<a href="' . esc_url(add_query_arg('paged', $page + 1, $base)) . '">Older requests</a>';
        }
        echo '</p></div>';
    }
}

add_filter('cron_schedules', array('EdgeUno_Quote_Intake', 'schedules'));
register_activation_hook(__FILE__, array('EdgeUno_Quote_Intake', 'activate'));
register_deactivation_hook(__FILE__, array('EdgeUno_Quote_Intake', 'deactivate'));
add_action('rest_api_init', array('EdgeUno_Quote_Intake', 'routes'));
add_filter('rest_pre_serve_request', array('EdgeUno_Quote_Intake', 'cors'), 99, 3);
add_action(EdgeUno_Quote_Intake::CRON, array('EdgeUno_Quote_Intake', 'process'));
add_action('edgeuno_quotes_process_soon', array('EdgeUno_Quote_Intake', 'process'));
add_filter('wp_privacy_personal_data_erasers', array('EdgeUno_Quote_Intake', 'register_eraser'));
add_action('admin_menu', array('EdgeUno_Quote_Intake', 'menu'));
add_action('admin_post_edgeuno_quotes_retry', array('EdgeUno_Quote_Intake', 'retry'));
