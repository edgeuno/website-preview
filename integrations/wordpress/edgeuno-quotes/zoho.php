<?php
/** Optional, server-side Zoho CRM v8 delivery for EdgeUno Quotes. */
defined( 'ABSPATH' ) || exit;

function edgeuno_quotes_zoho_setting( $key ) {
    $key = 'EDGEUNO_ZOHO_' . $key;
    $value = defined( $key ) ? constant( $key ) : getenv( $key );
    return is_scalar( $value ) ? trim( (string) $value ) : '';
}

function edgeuno_quotes_zoho_config() {
    $config = array();
    foreach ( array( 'REGION', 'CLIENT_ID', 'CLIENT_SECRET', 'REFRESH_TOKEN', 'REFERENCE_FIELD', 'ASSIGNMENT_RULE_ID' ) as $key ) {
        $config[ $key ] = edgeuno_quotes_zoho_setting( $key );
    }
    $config['ENVIRONMENT'] = edgeuno_quotes_zoho_setting( 'ENVIRONMENT' ) ?: 'production';
    return $config;
}

function edgeuno_quotes_zoho_domains( $region, $environment ) {
    // Use fixed provider origins. Never send credentials to a URL supplied by a request.
    $regions = array(
        'US' => array( 'accounts.zoho.com', 'com' ), 'EU' => array( 'accounts.zoho.eu', 'eu' ),
        'IN' => array( 'accounts.zoho.in', 'in' ), 'AU' => array( 'accounts.zoho.com.au', 'com.au' ),
        'JP' => array( 'accounts.zoho.jp', 'jp' ), 'CA' => array( 'accounts.zohocloud.ca', 'ca' ),
        'SA' => array( 'accounts.zoho.sa', 'sa' ), 'UK' => array( 'accounts.zoho.uk', 'uk' ),
    );
    $region = strtoupper( $region );
    if ( ! isset( $regions[ $region ] ) || ! in_array( $environment, array( 'production', 'sandbox' ), true ) ) {
        return array();
    }
    $prefix = 'sandbox' === $environment ? 'sandbox' : 'www';
    return array( 'auth' => 'https://' . $regions[ $region ][0], 'api' => 'https://' . $prefix . '.zohoapis.' . $regions[ $region ][1] );
}

function edgeuno_quotes_zoho_status() {
    $config = edgeuno_quotes_zoho_config();
    $required = $config;
    unset( $required['ENVIRONMENT'] );
    $set = array_filter( $required, 'strlen' );
    if ( ! $set ) {
        return 'disabled';
    }
    if ( count( $set ) !== count( $required )
        || ! edgeuno_quotes_zoho_domains( $config['REGION'], $config['ENVIRONMENT'] )
        || ! preg_match( '/^[A-Za-z][A-Za-z0-9_]{0,99}$/D', $config['REFERENCE_FIELD'] )
        || ! preg_match( '/^[0-9]{1,30}$/D', $config['ASSIGNMENT_RULE_ID'] ) ) {
        return 'incomplete';
    }
    return 'ready';
}

function edgeuno_quotes_zoho_error( $code, $message, $retryable = false ) {
    // Return only fixed operational messages. Zoho errors can echo field values.
    return new WP_Error( 'edgeuno_zoho_' . $code, $message, array( 'retryable' => $retryable ) );
}

function edgeuno_quotes_zoho_transient_status( $status ) {
    return 0 === $status || 408 === $status || 425 === $status || 429 === $status || $status >= 500;
}

function edgeuno_quotes_zoho_cache_key( $config ) {
    return 'e1q_' . substr( hash( 'sha256', implode( '|', array(
        $config['REGION'], $config['ENVIRONMENT'], $config['CLIENT_ID'], $config['REFRESH_TOKEN'],
    ) ) ), 0, 32 );
}

function edgeuno_quotes_zoho_token( $config, $domains, $cache_key ) {
    $token = get_transient( $cache_key );
    if ( is_string( $token ) && '' !== $token ) {
        return $token;
    }
    $response = wp_safe_remote_post( $domains['auth'] . '/oauth/v2/token', array(
        'timeout' => 12, 'redirection' => 0,
        'body' => array(
            'grant_type' => 'refresh_token', 'client_id' => $config['CLIENT_ID'],
            'client_secret' => $config['CLIENT_SECRET'], 'refresh_token' => $config['REFRESH_TOKEN'],
        ),
    ) );
    if ( is_wp_error( $response ) ) {
        return edgeuno_quotes_zoho_error( 'network', 'Could not reach Zoho Accounts.', true );
    }
    $status = (int) wp_remote_retrieve_response_code( $response );
    $data = json_decode( wp_remote_retrieve_body( $response ), true );
    if ( 200 !== $status || empty( $data['access_token'] ) || ! is_string( $data['access_token'] ) ) {
        return edgeuno_quotes_zoho_error( 'oauth', 'Zoho Accounts did not issue an access token. Check credentials and region.',
            edgeuno_quotes_zoho_transient_status( $status ) || ( $data['error'] ?? '' ) === 'access_denied' );
    }
    if ( ( $data['api_domain'] ?? '' ) !== $domains['api'] ) {
        return edgeuno_quotes_zoho_error( 'domain', 'The token belongs to a different Zoho CRM region or environment.' );
    }
    $ttl = min( 3600, (int) ( $data['expires_in'] ?? 0 ) ) - 60;
    if ( $ttl > 0 ) {
        set_transient( $cache_key, $data['access_token'], $ttl );
    }
    return $data['access_token'];
}

function edgeuno_quotes_zoho_request( $config, $domains, $method, $path, $body = null ) {
    $cache_key = edgeuno_quotes_zoho_cache_key( $config );
    for ( $attempt = 0; $attempt < 2; $attempt++ ) {
        $token = edgeuno_quotes_zoho_token( $config, $domains, $cache_key );
        if ( is_wp_error( $token ) ) {
            return $token;
        }
        $args = array(
            'method' => $method, 'timeout' => 12, 'redirection' => 0,
            'headers' => array( 'Authorization' => 'Zoho-oauthtoken ' . $token, 'Accept' => 'application/json' ),
        );
        if ( null !== $body ) {
            $args['headers']['Content-Type'] = 'application/json';
            $args['body'] = wp_json_encode( $body );
        }
        $response = wp_safe_remote_request( $domains['api'] . '/crm/v8/' . $path, $args );
        if ( is_wp_error( $response ) ) {
            return edgeuno_quotes_zoho_error( 'network', 'Could not reach Zoho CRM.', true );
        }
        $status = (int) wp_remote_retrieve_response_code( $response );
        $data = json_decode( wp_remote_retrieve_body( $response ), true );
        if ( 401 === $status && 0 === $attempt && in_array( $data['code'] ?? '', array( 'INVALID_TOKEN', 'AUTHENTICATION_FAILURE' ), true ) ) {
            delete_transient( $cache_key );
            continue;
        }
        if ( edgeuno_quotes_zoho_transient_status( $status ) ) {
            return edgeuno_quotes_zoho_error( 'temporary', 'Zoho CRM temporarily unavailable or rate limited.', true );
        }
        if ( ! is_array( $data ) ) {
            return edgeuno_quotes_zoho_error( 'response', 'Zoho CRM returned an unreadable acknowledgement.', true );
        }
        return array( $status, $data );
    }
}

function edgeuno_quotes_zoho_check_field( $config, $domains ) {
    $field_name = $config['REFERENCE_FIELD'];
    $key = edgeuno_quotes_zoho_cache_key( $config ) . '_field_' . md5( $field_name );
    if ( 'verified' === get_transient( $key ) ) {
        return true;
    }
    $response = edgeuno_quotes_zoho_request( $config, $domains, 'GET', 'settings/fields?module=Leads' );
    if ( is_wp_error( $response ) ) {
        return $response;
    }
    list( $status, $data ) = $response;
    if ( 200 === $status ) {
        foreach ( $data['fields'] ?? array() as $field ) {
            if ( ( $field['api_name'] ?? '' ) === $field_name && ! empty( $field['custom_field'] )
                && 'text' === ( $field['data_type'] ?? '' ) && ! empty( $field['unique'] )
                && empty( $field['field_read_only'] ) && empty( $field['read_only'] ) ) {
                set_transient( $key, 'verified', 300 );
                return true;
            }
        }
    }
    return edgeuno_quotes_zoho_error( 'reference_field', 'Check the unique writable custom Leads text field and the fields metadata scope.' );
}

function edgeuno_quotes_zoho_send( $reference, array $request ) {
    if ( 'ready' !== edgeuno_quotes_zoho_status() ) {
        return edgeuno_quotes_zoho_error( 'configuration', 'Zoho CRM is not configured.' );
    }
    $config = edgeuno_quotes_zoho_config();
    $domains = edgeuno_quotes_zoho_domains( $config['REGION'], $config['ENVIRONMENT'] );
    $field = $config['REFERENCE_FIELD'];
    $check = edgeuno_quotes_zoho_check_field( $config, $domains );
    if ( is_wp_error( $check ) ) {
        return $check;
    }
    $lines = array( 'EdgeUno website request ' . $reference );
    $labels = array( 'language' => 'Language', 'topic' => 'Topic', 'product' => 'Product', 'market' => 'Deployment market',
        'site' => 'Facility', 'location' => 'Location', 'capacity' => 'Port capacity', 'commit' => 'Commit', 'details' => 'Project details' );
    foreach ( $labels as $key => $label ) {
        if ( isset( $request[ $key ] ) && '' !== $request[ $key ] ) {
            $lines[] = $label . ': ' . $request[ $key ];
        }
    }
    $record = array( $field => $reference, 'Last_Name' => $request['lastName'], 'Email' => $request['email'],
        'Description' => implode( "\n", $lines ) );
    foreach ( array( 'firstName' => 'First_Name', 'company' => 'Company', 'phone' => 'Phone' ) as $key => $crm_field ) {
        if ( ! empty( $request[ $key ] ) ) {
            $record[ $crm_field ] = $request[ $key ];
        }
    }
    $response = edgeuno_quotes_zoho_request( $config, $domains, 'POST', 'Leads', array(
        'data' => array( $record ), 'lar_id' => $config['ASSIGNMENT_RULE_ID'],
    ) );
    if ( is_wp_error( $response ) ) {
        return $response;
    }
    list( $status, $data ) = $response;
    $result = $data['data'][0] ?? array();
    $code = $result['code'] ?? ( $data['code'] ?? '' );
    $details = $result['details'] ?? array();
    if ( $status >= 200 && $status < 300 && 'SUCCESS' === $code && 'success' === ( $result['status'] ?? '' )
        && is_string( $details['id'] ?? null ) && ctype_digit( $details['id'] ) ) {
        return true;
    }
    if ( 'DUPLICATE_DATA' === $code ) {
        // Some layouts enforce unique email. Only a matching stored quote reference proves prior delivery.
        $id = $details['duplicate_record']['id'] ?? $details['id'] ?? $details['module']['id'] ?? '';
        if ( is_string( $id ) && ctype_digit( $id ) ) {
            $existing = edgeuno_quotes_zoho_request( $config, $domains, 'GET', 'Leads/' . $id . '?fields=' . rawurlencode( $field ) );
            if ( is_wp_error( $existing ) ) {
                return $existing;
            }
            if ( 200 === $existing[0] && ( $existing[1]['data'][0]['id'] ?? '' ) === $id
                && ( $existing[1]['data'][0][ $field ] ?? '' ) === $reference ) {
                return true;
            }
        }
        return edgeuno_quotes_zoho_error( 'duplicate', 'A CRM duplicate needs review. The existing record did not confirm this quote reference.' );
    }
    $retry = in_array( $code, array( 'INTERNAL_ERROR', 'RECORD_LOCKED', 'TOO_MANY_REQUESTS' ), true );
    return edgeuno_quotes_zoho_error( 'rejected', 'Zoho CRM did not confirm creation. Check CRM permissions, mandatory fields and the assignment rule.', $retry );
}
