/**
 * MLB Media Block
 *
 * A WordPress block that imports MLB video data from URLs
 * and creates native paragraph and video blocks.
 */

(function (wp) {
	'use strict';

	const { registerBlockType, createBlock } = wp.blocks;
	const { createElement: el, useState } = wp.element;
	const { useBlockProps } = wp.blockEditor;
	const { Button, TextControl, Spinner } = wp.components;
	const { useDispatch } = wp.data;
	const { __ } = wp.i18n;
	const apiFetch = wp.apiFetch;
	const { addQueryArgs } = wp.url;

	const config = window.mlbMediaBlockConfig || {};
	const i18n = config.i18n || {};

	const CONFIG = {
		BLOCK_NAME: 'mlb-media-block/video',
		API_NAMESPACE: 'mlb-media-block/v1',
		URL_PATTERN: new RegExp(
			config.urlPattern ||
				'(?:https?:\\/\\/)?(?:\\w+\\.)?mlb\\.com\\/video\\/([A-Za-z0-9_-]+)'
		),
	};

	/**
	 * URL Validation Module
	 */
	const URLValidator = {
		/**
		 * Check if URL matches MLB video format.
		 */
		isValid(url) {
			if (!url || typeof url !== 'string') {
				return false;
			}

			const trimmed = url.trim();
			if (!trimmed) {
				return false;
			}

			return CONFIG.URL_PATTERN.test(trimmed);
		},
	};

	/**
	 * API Client Module
	 */
	const APIClient = {
		/**
		 * Import video data from the MLB API.
		 */
		async importVideo(url) {
			try {
				const response = await apiFetch({
					path: addQueryArgs(`/${CONFIG.API_NAMESPACE}/import`, {
						url: url.trim(),
					}),
				});

				return response;
			} catch (error) {
				throw this.handleError(error);
			}
		},

		/**
		 * Transform API error into user-friendly message.
		 */
		handleError(error) {
			const errorMap = {
				invalid_url: i18n.invalidUrl,
				fetch_failed: i18n.importError,
				rest_forbidden: i18n.permissionError,
				rate_limited: i18n.rateLimited,
			};

			if (error.code && errorMap[error.code]) {
				return new Error(errorMap[error.code]);
			}

			if (error.message && error.message.includes('Failed to fetch')) {
				return new Error(i18n.networkError);
			}

			return new Error(error.message || i18n.importError);
		},
	};

	const BlockFactory = {
		/**
		 * Create WordPress blocks from video data.
		 */
		createBlocks(videoData) {
			const blocks = [];

			if (this.hasValidDescription(videoData.description)) {
				blocks.push(this.createParagraphBlock(videoData.description));
			}

			blocks.push(this.createVideoBlock(videoData));

			return blocks;
		},

		/**
		 * Check if description is valid and non-empty.
		 */
		hasValidDescription(description) {
			return description && typeof description === 'string' && description.trim();
		},

		/**
		 * Create a paragraph block.
		 */
		createParagraphBlock(content) {
			return createBlock('core/paragraph', {
				content: content.trim(),
			});
		},

		/**
		 * Create a video block.
		 */
		createVideoBlock(videoData) {
			return createBlock('core/video', {
				src: videoData.videoUrl,
				poster: videoData.posterUrl,
			});
		},
	};

	/**
	 * URL Input Field Component
	 */
	function URLInput({ value, onChange, onKeyDown, disabled, error }) {
		return el(TextControl, {
			label: i18n.urlLabel || __('MLB Video URL', 'mlb-media-block'),
			value: value,
			onChange: onChange,
			onKeyDown: onKeyDown,
			placeholder:
				i18n.urlPlaceholder || 'https://www.mlb.com/video/...',
			disabled: disabled,
			type: 'url',
			className: 'mlb-media-block-url-control',
			help: error
				? null
				: __('Paste an MLB.com video URL', 'mlb-media-block'),
			__nextHasNoMarginBottom: true,
			autoComplete: 'off',
		});
	}

	/**
	 * Import Button Component
	 */
	function ImportButton({ onClick, disabled, isImporting }) {
		return el(
			Button,
			{
				variant: 'primary',
				onClick: onClick,
				disabled: disabled,
				isBusy: isImporting,
				className: 'mlb-media-block-import-button',
				style: { marginTop: '12px' },
			},
			isImporting
				? el(
						'span',
						{ style: { display: 'flex', alignItems: 'center', gap: '8px' } },
						el(Spinner),
						i18n.importing || __('Importing...', 'mlb-media-block')
				  )
				: i18n.importButton || __('Import Video', 'mlb-media-block')
		);
	}

	/**
	 * Error Notice Component
	 */
	function ErrorNotice({ message }) {
		if (!message) {
			return null;
		}

		return el(
			'div',
			{
				className: 'mlb-media-block-notice mlb-media-block-error',
				role: 'alert',
				'aria-live': 'polite',
			},
			el('strong', null, __('Error:', 'mlb-media-block') + ' '),
			message
		);
	}

	/**
	 * Block Placeholder Component
	 */
	function BlockPlaceholder({ children }) {
		return el(
			'div',
			{
				className: 'mlb-media-block-placeholder',
				role: 'region',
				'aria-label': i18n.blockTitle || __('MLB Video', 'mlb-media-block'),
			},
			el(
				'h3',
				{ className: 'mlb-media-block-title' },
				i18n.blockTitle || __('MLB Video Import', 'mlb-media-block')
			),
			el(
				'p',
				{ className: 'mlb-media-block-description' },
				i18n.helpText ||
					__('Enter an MLB.com video URL to import and embed the video.', 'mlb-media-block')
			),
			children
		);
	}

	/**
	 * Edit Component
	 *
	 * Renders a URL input field and import button. On successful import,
	 * updates the post title and replaces itself with native WordPress blocks.
	 */
	function EditBlock({ clientId }) {
		const [url, setUrl] = useState('');
		const [isImporting, setIsImporting] = useState(false);
		const [error, setError] = useState('');

		const blockProps = useBlockProps({
			className: 'wp-block-mlb-media-block-video',
		});

		const { editPost } = useDispatch('core/editor');
		const { replaceBlocks } = useDispatch('core/block-editor');

		/**
		 * Handle URL input change.
		 */
		function handleUrlChange(value) {
			setUrl(value);

			if (error) {
				setError('');
			}
		}

		/**
		 * Handle keyboard events in URL input.
		 */
		function handleKeyDown(event) {
			if (event.key === 'Enter' && !isImporting && url.trim()) {
				event.preventDefault();
				handleImport();
			}
		}

		/**
		 * Validate URL before import.
		 */
		function validateUrl() {
			const trimmedUrl = url.trim();

			if (!trimmedUrl) {
				setError(
					i18n.invalidUrl ||
						__('Please enter a valid MLB.com video URL.', 'mlb-media-block')
				);
				return false;
			}

			if (!URLValidator.isValid(trimmedUrl)) {
				setError(
					i18n.invalidUrl ||
						__('Please enter a valid MLB.com video URL.', 'mlb-media-block')
				);
				return false;
			}

			return true;
		}

		/**
		 * Handle import button click.
		 *
		 * Steps
		 * 1. Validates URL
		 * 2. Fetches video data from API
		 * 3. Updates post title
		 * 4. Replaces block with native blocks
		 */
		async function handleImport() {
			if (!validateUrl()) {
				return;
			}

			setError('');
			setIsImporting(true);

			try {
				const videoData = await APIClient.importVideo(url.trim());

				if (videoData.title) {
					editPost({ title: videoData.title });
				}

				const newBlocks = BlockFactory.createBlocks(videoData);

				replaceBlocks(clientId, newBlocks);

			} catch (err) {
				setError(err.message || i18n.importError);
				setIsImporting(false);
			}
		}

		return el(
			'div',
			blockProps,
			el(
				BlockPlaceholder,
				null,
				el(URLInput, {
					value: url,
					onChange: handleUrlChange,
					onKeyDown: handleKeyDown,
					disabled: isImporting,
					error: error,
				}),
				el(ImportButton, {
					onClick: handleImport,
					disabled: isImporting || !url.trim(),
					isImporting: isImporting,
				}),
				el(ErrorNotice, { message: error })
			)
		);
	}

	/**
	 * Save Component
	 *
	 * This block doesn't save content directly. Instead, it transforms
	 * itself into native WordPress blocks during the import process.
	 */
	function SaveBlock() {
		return null;
	}

	/**
	 * Register the MLB Video block with WordPress.
	 */
	registerBlockType(CONFIG.BLOCK_NAME, {
		edit: EditBlock,
		save: SaveBlock,
	});
})(window.wp);
