<?php
/**
 * Video Block Registration
 */

namespace MLBMediaBlock\Blocks;

use MLBMediaBlock\API\Client;

/**
 * Registers and manages the MLB Video block.
 */
class VideoBlock {
	/**
	 * Script handle, referenced by block.json's editorScript.
	 */
	private const SCRIPT_HANDLE = 'mlb-media-block-editor';

	/**
	 * Style handle, referenced by block.json's editorStyle.
	 */
	private const STYLE_HANDLE = 'mlb-media-block-editor-style';

	/**
	 * Register the block type.
	 */
	public function register(): void {
		$this->register_assets();

		register_block_type( MLB_MEDIA_BLOCK_PATH );

		add_action( 'enqueue_block_editor_assets', array( $this, 'localize_editor_script' ) );
	}

	/**
	 * Register editor assets.
	 */
	private function register_assets(): void {
		wp_register_script(
			self::SCRIPT_HANDLE,
			MLB_MEDIA_BLOCK_URL . 'assets/js/block.js',
			$this->get_script_dependencies(),
			$this->get_asset_version( MLB_MEDIA_BLOCK_PATH . 'assets/js/block.js' ),
			true
		);

		wp_register_style(
			self::STYLE_HANDLE,
			MLB_MEDIA_BLOCK_URL . 'assets/css/editor.css',
			array( 'wp-edit-blocks' ),
			$this->get_asset_version( MLB_MEDIA_BLOCK_PATH . 'assets/css/editor.css' )
		);
	}

	/**
	 * Attach editor configuration to the block script.
	 */
	public function localize_editor_script(): void {
		wp_localize_script(
			self::SCRIPT_HANDLE,
			'mlbMediaBlockConfig',
			array(
				'i18n'       => $this->get_translations(),
				'urlPattern' => Client::URL_PATTERN_SOURCE,
			)
		);
	}

	/**
	 * Get script dependencies.
	 */
	private function get_script_dependencies(): array {
		return array(
			'wp-blocks',
			'wp-element',
			'wp-block-editor',
			'wp-components',
			'wp-data',
			'wp-i18n',
			'wp-api-fetch',
			'wp-url',
		);
	}

	/**
	 * Get asset version — filemtime in debug, plugin version in prod.
	 */
	private function get_asset_version( string $path ): string {
		if ( defined( 'WP_DEBUG' ) && WP_DEBUG && file_exists( $path ) ) {
			return (string) filemtime( $path );
		}

		return MLB_MEDIA_BLOCK_VERSION;
	}

	/**
	 * Get UI strings for the block editor interface.
	 */
	private function get_translations(): array {
		return array(
			'blockTitle'      => __( 'MLB Video', 'mlb-media-block' ),
			'urlLabel'        => __( 'MLB Video URL', 'mlb-media-block' ),
			'urlPlaceholder'  => __( 'https://www.mlb.com/video/...', 'mlb-media-block' ),
			'importButton'    => __( 'Import Video', 'mlb-media-block' ),
			'importing'       => __( 'Importing...', 'mlb-media-block' ),
			'invalidUrl'      => __( 'Please enter a valid MLB.com video URL.', 'mlb-media-block' ),
			'importError'     => __( 'Failed to import video. Please try again.', 'mlb-media-block' ),
			'permissionError' => __( 'You do not have permission to import videos.', 'mlb-media-block' ),
			'rateLimited'     => __( 'Too many import requests. Please wait a few minutes and try again.', 'mlb-media-block' ),
			'networkError'    => __( 'Network error. Please check your connection.', 'mlb-media-block' ),
			'helpText'        => __( 'Enter an MLB.com video URL to import and embed the video.', 'mlb-media-block' ),
		);
	}
}
