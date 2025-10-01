import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { TailwindElement } from '../../shared/tailwind.element';
import { Field, FormSchema } from '../types';
import { FlintSDK } from '../FlintSDK';

const styles = css`
	.form-field {
		margin-bottom: 1rem;
	}
	.error {
		color: #ef4444;
		font-size: 0.875rem;
		margin-top: 0.25rem;
	}
	label {
		display: block;
		font-size: 0.875rem;
		font-weight: 500;
		color: #6b7280;
		margin-bottom: 0.5rem;
	}
	input,
	select,
	textarea {
		padding: 0.5rem;
		border: 1px solid #cbd5e1;
		border-radius: 0.25rem;
		width: 100%;
	}
	button {
		padding: 0.5rem 1rem;
		background-color: #3b82f6;
		color: #fff;
		border: none;
		border-radius: 0.25rem;
		cursor: pointer;
	}
	textarea {
		min-height: 100px;
		resize: vertical;
	}

	/* File upload styles */
	.file-upload {
		border: 2px dashed #cbd5e1;
		border-radius: 0.5rem;
		padding: 1.5rem;
		text-align: center;
		transition: all 0.2s;
	}
	.file-upload:hover {
		border-color: #93c5fd;
	}
	.file-upload.dragover {
		background-color: #f8fafc;
		border-color: #3b82f6;
	}
	.file-upload-icon {
		color: #9ca3af;
		margin-bottom: 0.5rem;
	}
	.file-upload-label {
		display: inline-flex;
		align-items: center;
		color: #3b82f6;
		font-weight: 500;
		cursor: pointer;
		margin: 0 0.25rem;
	}
	.file-upload-label:hover {
		text-decoration: underline;
	}
	.file-upload-input {
		display: none;
	}
	.file-preview {
		margin-top: 1rem;
	}
	.file-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.5rem;
		border: 1px solid #e5e7eb;
		border-radius: 0.375rem;
		margin-bottom: 0.5rem;
		background-color: #fff;
	}
	.file-info {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		overflow: hidden;
	}
	.file-thumbnail {
		flex-shrink: 0;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.25rem;
		background-color: #f3f4f6;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
	}
	.file-details {
		min-width: 0;
	}
	.file-name {
		font-size: 0.875rem;
		font-weight: 500;
		color: #1f2937;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.file-size {
		font-size: 0.75rem;
		color: #6b7280;
	}
	.file-remove {
		color: #ef4444;
		background: none;
		border: none;
		padding: 0.25rem;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 0.25rem;
	}
	.file-remove:hover {
		background-color: #fee2e2;
	}
`;

@customElement('flint-form')
export class FlintForm extends TailwindElement(styles) {
	@property({ type: Object }) schema?: FormSchema;
	@property({ type: Object }) data: Record<string, any> = {};
	@property({ type: String }) formId: string = '';
	@property({ type: Object }) flintSdk?: FlintSDK;

	@state() private formData: Record<string, any> = {};
	@state() private errors: Record<string, string> = {};
	@state() private loading = true;
	@state() private error: string | null = null;
	@state() private isDropdownOpen: Record<string, boolean> = {}; // Add this line
	private _flintSdkInstance?: FlintSDK;

	async connectedCallback() {
		super.connectedCallback();
		this.formData = { ...this.data };

		// Use provided instance or create a new one if not provided
		if (!this.flintSdk) {
			this._flintSdkInstance = new FlintSDK({
				supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
				supabaseKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
			});
		}

		// Load schema if formId is provided
		if (this.formId) {
			await this.loadSchema();
		}
	}

	private get getFlintSdk(): FlintSDK {
		return this.flintSdk || this._flintSdkInstance!;
	}

	private async loadSchema() {
		try {
			console.log('Starting to load schema for formId:', this.formId);
			this.schema = await this.getFlintSdk.loadSchema(this.formId);
			console.log('Schema loaded successfully:', this.schema);
			this.error = null;
		} catch (err) {
			console.error('Failed to load form schema:', err);
			this.error = 'Failed to load form. Please try again later.';
		} finally {
			this.loading = false;
		}
	}

	private handleInput(field: Field, value: any) {
		if (field.type === 'file' || field.type === 'autocomplete') {
			return;
		}
		this.formData = {
			...this.formData,
			[field.name]: value,
		};
		this.validateField(field, value);
		this.dispatchEvent(
			new CustomEvent('change', {
				detail: { data: this.formData },
				bubbles: true,
				composed: true,
			})
		);
	}

	private validateField(field: Field, value: any): boolean {
		if (field.required && !value) {
			this.errors = {
				...this.errors,
				[field.name]: 'This field is required',
			};
			return false;
		}

		// Phone number validation for US and CA
		if (field.type === 'phone' && field.validationRegion) {
			const usCaPhoneRegex =
				/^(\+1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})$/;
			if (
				(field.validationRegion === 'US' || field.validationRegion === 'CA') &&
				value &&
				!usCaPhoneRegex.test(value)
			) {
				this.errors = {
					...this.errors,
					[field.name]: `Enter a valid ${
						field.validationRegion === 'US' ? 'US' : 'Canadian'
					} phone number (e.g., (555) 123-4567)`,
				};
				return false;
			}
		}

		// Postal code validation for US and CA
		if (field.type === 'postalcode' && field.validationRegion && value) {
			if (field.validationRegion === 'US') {
				const usZipRegex = /^[0-9]{5}(-[0-9]{4})?$/;
				if (!usZipRegex.test(value)) {
					this.errors = {
						...this.errors,
						[field.name]:
							'Enter a valid US ZIP code (e.g., 12345 or 12345-6789)',
					};
					return false;
				}
			} else if (field.validationRegion === 'CA') {
				const caPostalCodeRegex =
					/^[A-Za-z][0-9][A-Za-z][\s-]?[0-9][A-Za-z][0-9]$/i;
				if (!caPostalCodeRegex.test(value)) {
					this.errors = {
						...this.errors,
						[field.name]: 'Enter a valid Canadian postal code (e.g., K1A 0A6)',
					};
					return false;
				}
			}
		}

		// Clear error if validation passes
		const { [field.name]: _, ...rest } = this.errors;
		this.errors = rest;
		return true;
	}

	private async handleSubmit(e: Event) {
		e.preventDefault();
		if (!this.schema) return;

		// Validate all fields
		let isValid = true;
		for (const field of this.schema.fields) {
			const value = this.formData[field.name];
			if (!this.validateField(field, value)) {
				isValid = false;
			}
		}

		if (!isValid) {
			this.dispatchEvent(
				new CustomEvent('validation-error', {
					detail: { errors: this.errors },
					bubbles: true,
					composed: true,
				})
			);
			return;
		}

		try {
			this.loading = true;
			this.requestUpdate();

			// Create a copy of form data for processing
			const formData = { ...this.formData };
			const fileFields = this.schema.fields.filter(f => f.type === 'file');

			// Process file uploads
			for (const field of fileFields) {
				const files = formData[field.name];
				if (!files) continue;

				const fileArray = Array.isArray(files) ? files : [files];

				// Upload each file and get their URLs
				const uploadPromises = fileArray.map(file => {
					if (file instanceof File) {
						return this.getFlintSdk.uploadFile(
							file,
							`forms/${this.formId || 'uploads'}`
						);
					}
					return Promise.resolve(file); // Already uploaded (URL string)
				});

				// Wait for all uploads to complete
				const uploadResults = await Promise.all(uploadPromises);

				// Update form data with the uploaded file URLs
				formData[field.name] = field.multiple
					? uploadResults
					: uploadResults[0];
			}

			// Dispatch the form-submit event
			const submitEvent = new CustomEvent('form-submit', {
				detail: {
					data: formData,
					formId: this.formId,
					preventDefault: () => {
						/* noop */
					},
					defaultPrevented: false,
				},
				bubbles: true,
				cancelable: true,
				composed: true,
			});

			const wasNotCancelled = this.dispatchEvent(submitEvent);

			// If no one is listening to form-submit or if default wasn't prevented
			if (wasNotCancelled) {
				if (this.formId) {
					const response = await this.getFlintSdk.submitForm(
						this.formId,
						formData
					);
					this.dispatchEvent(
						new CustomEvent('submit-success', {
							detail: { data: response },
							bubbles: true,
							composed: true,
						})
					);
				} else {
					this.dispatchEvent(
						new CustomEvent('submit', {
							detail: { data: formData },
							bubbles: true,
							composed: true,
						})
					);
				}

				// Reset form if needed
				if (this.schema.resetOnSubmit) {
					this.formData = {};
					this.errors = {};
				}
			}
		} catch (error) {
			console.error('Form submission failed:', error);
			this.dispatchEvent(
				new CustomEvent('submit-error', {
					detail: { error },
					bubbles: true,
					composed: true,
				})
			);
		} finally {
			this.loading = false;
			this.requestUpdate();
		}
	}

	private handleFileChange = (field: Field, event: Event) => {
		const input = event.target as HTMLInputElement;
		if (!input.files?.length) return;

		const files = Array.from(input.files);
		const validFiles: File[] = [];
		const errors: string[] = [];

		// Validate each file
		for (const file of files) {
			// Check file type if acceptedTypes is specified
			if (field.acceptedTypes?.length) {
				const fileType = file.type.split('/')[0];
				const isValidType = field.acceptedTypes.some((type: any) => {
					if (type.startsWith('.')) {
						return file.name.toLowerCase().endsWith(type.toLowerCase());
					}
					return file.type === type || fileType === type.split('/')[0];
				});

				if (!isValidType) {
					errors.push(`Invalid file type: ${file.name}`);
					continue;
				}
			}

			// Check file size if maxFileSize is specified (in MB)
			if (field.maxFileSize && file.size > field.maxFileSize * 1024 * 1024) {
				errors.push(
					`File too large: ${file.name} (max ${field.maxFileSize}MB)`
				);
				continue;
			}

			validFiles.push(file);
		}

		// Update form data with valid files
		if (validFiles.length > 0) {
			const currentFiles = this.formData[field.name] || [];
			const newFiles = field.multiple
				? [
						...(Array.isArray(currentFiles) ? currentFiles : [currentFiles]),
						...validFiles,
				  ]
				: [validFiles[0]];

			this.formData = {
				...this.formData,
				[field.name]: field.multiple ? newFiles : newFiles[0],
			};
		}

		// Show errors if any
		if (errors.length > 0) {
			this.errors = {
				...this.errors,
				[field.name]: errors.join(', '),
			};
		} else {
			// Clear any previous errors
			const { [field.name]: _, ...rest } = this.errors;
			this.errors = rest;
		}

		this.requestUpdate();
	};

	private removeFile = (field: Field, index: number) => {
		const currentFiles = this.formData[field.name];
		if (!currentFiles) return;

		const files = Array.isArray(currentFiles)
			? [...currentFiles]
			: [currentFiles];
		files.splice(index, 1);

		this.formData = {
			...this.formData,
			[field.name]: field.multiple ? files : null,
		};

		this.requestUpdate();
	};

	private handleDragOver = (e: DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		const target = e.currentTarget as HTMLElement;
		target.classList.add('border-blue-500', 'bg-blue-50');
	};

	private handleDragLeave = (e: DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		const target = e.currentTarget as HTMLElement;
		target.classList.remove('border-blue-500', 'bg-blue-50');
	};

	private handleDrop = (field: Field, e: DragEvent) => {
		e.preventDefault();
		e.stopPropagation();

		const target = e.currentTarget as HTMLElement;
		target.classList.remove('border-blue-500', 'bg-blue-50');

		if (e.dataTransfer?.files?.length) {
			const input = document.createElement('input');
			input.type = 'file';
			input.multiple = field.multiple || false;
			if (field.acceptedTypes?.length) {
				input.accept = field.acceptedTypes.join(',');
			}
			input.files = e.dataTransfer.files;

			const event = new Event('change');
			Object.defineProperty(event, 'target', {
				value: { files: e.dataTransfer.files },
			});
			this.handleFileChange(field, event as unknown as Event);
		}
	};

	private toggleDropdown = (fieldName: string, isOpen: boolean) => {
		this.isDropdownOpen = {
			...this.isDropdownOpen,
			[fieldName]: isOpen,
		};
	};

	private renderField(field: Field) {
		const value = this.formData[field.name] ?? '';
		const error = this.errors[field.name];

		const baseField = html`
			<div class="form-field">
				<label for="${field.name}">
					${field.label}${field.required ? ' *' : ''}
				</label>
				${field.helperText
					? html`<p class="text-sm text-gray-500 mb-1">${field.helperText}</p>`
					: ''}
				${error ? html`<p class="error">${error}</p>` : ''}
			</div>
		`;

		switch (field.type) {
			case 'text':
				return html`
					${baseField}
					<input
						type="text"
						id="${field.name}"
						.value="${value}"
						@input="${(e: Event) => {
							const target = e.target as HTMLInputElement;
							this.handleInput(field, target.value);
						}}"
						placeholder="${field.placeholder || ''}"
						?required="${field.required}"
					/>
				`;

			case 'number':
				return html`
					${baseField}
					<input
						type="number"
						id="${field.name}"
						.value="${value}"
						@input="${(e: Event) => {
							const target = e.target as HTMLInputElement;
							this.handleInput(field, target.valueAsNumber);
						}}"
						min="${field.min || ''}"
						max="${field.max || ''}"
						?required="${field.required}"
					/>
				`;

			case 'select':
				return html`
					${baseField}
					<select
						id="${field.name}"
						.value="${value}"
						@change="${(e: Event) => {
							const target = e.target as HTMLSelectElement;
							this.handleInput(field, target.value);
						}}"
						?required="${field.required}"
						?multiple="${field.multiple || false}"
					>
						<option value="">${field.placeholder || 'Select an option'}</option>
						${field.options?.map(
							option => html`<option value="${option}">${option}</option>`
						)}
					</select>
				`;

			case 'textarea':
				return html`
					${baseField}
					<textarea
						id="${field.name}"
						.value="${value}"
						@input="${(e: Event) => {
							const target = e.target as HTMLTextAreaElement;
							this.handleInput(field, target.value);
						}}"
						placeholder="${field.placeholder || ''}"
						?required="${field.required}"
						rows="${field.rows || 3}"
					></textarea>
				`;

			case 'date':
				return html`
					${baseField}
					<input
						type="date"
						id="${field.name}"
						.value="${value}"
						@input="${(e: Event) => {
							const target = e.target as HTMLInputElement;
							this.handleInput(field, target.value);
						}}"
						?required="${field.required}"
						min="${field.min
							? new Date(field.min).toISOString().split('T')[0]
							: ''}"
						max="${field.max
							? new Date(field.max).toISOString().split('T')[0]
							: ''}"
					/>
				`;

			case 'phone':
				return html`
					${baseField}
					<input
						type="tel"
						id="${field.name}"
						.value="${value}"
						@input="${(e: Event) => {
							const target = e.target as HTMLInputElement;
							this.handleInput(field, target.value);
						}}"
						placeholder="${field.placeholder || ''}"
						?required="${field.required}"
					/>
				`;

			case 'postalcode':
				return html`
					${baseField}
					<input
						type="text"
						id="${field.name}"
						.value="${value}"
						@input="${(e: Event) => {
							const target = e.target as HTMLInputElement;
							this.handleInput(field, target.value);
						}}"
						placeholder="${field.placeholder || ''}"
						?required="${field.required}"
					/>
				`;
			case 'autocomplete':
				const options = field.csvData
					? field.csvData.split('\n').filter(Boolean)
					: field.options || [];
				const filteredOptions = options.filter((option: string) =>
					option.toLowerCase().includes((value || '').toLowerCase())
				);

				return html`
					${baseField}
					<div class="relative">
						<input
							type="text"
							id="${field.name}"
							.value="${value || ''}"
							@input="${(e: Event) => {
								const input = e.target as HTMLInputElement;
								this.handleInput(field, input.value);
							}}"
							@focus="${() => this.toggleDropdown(field.name, true)}"
							@blur="${() =>
								setTimeout(() => this.toggleDropdown(field.name, false), 200)}"
							class="w-full p-2 border rounded"
							autocomplete="off"
						/>
						${this.isDropdownOpen[field.name] && filteredOptions.length > 0
							? html`
									<ul
										class="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto"
									>
										${filteredOptions.map(
											(option: string) => html`
												<li
													class="p-2 hover:bg-gray-100 cursor-pointer"
													@mousedown="${(e: Event) => {
														e.preventDefault();
														this.handleInput(field, option);
														this.toggleDropdown(field.name, false);
													}}"
												>
													${option}
												</li>
											`
										)}
									</ul>
							  `
							: ''}
					</div>
				`;

			case 'file': {
				const files = this.formData[field.name]
					? Array.isArray(this.formData[field.name])
						? this.formData[field.name]
						: [this.formData[field.name]]
					: [];

				return html`
					<div class="form-field">
						<label for="${field.name}">
							${field.label}${field.required ? ' *' : ''}
						</label>
						${field.helperText
							? html`<p class="text-sm text-gray-500 mb-1">
									${field.helperText}
							  </p>`
							: ''}

						<div
							class="file-upload border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-blue-300 transition-colors"
							@dragover="${this.handleDragOver}"
							@dragleave="${this.handleDragLeave}"
							@drop="${(e: DragEvent) => this.handleDrop(field, e)}"
						>
							<input
								type="file"
								id="${field.name}"
								class="hidden"
								?multiple="${field.multiple}"
								accept="${field.acceptedTypes?.join(',') || ''}"
								@change="${(e: Event) => this.handleFileChange(field, e)}"
							/>

							<div class="space-y-2">
								<div class="flex justify-center">
									<svg
										class="w-10 h-10 text-gray-400"
										fill="none"
										stroke="currentColor"
										viewBox="0 0 24 24"
									>
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
											d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
										></path>
									</svg>
								</div>
								<p class="text-sm text-gray-600">
									<label
										for="${field.name}"
										class="text-blue-600 hover:text-blue-800 cursor-pointer"
									>
										Upload a file
									</label>
									or drag and drop
								</p>
								<p class="text-xs text-gray-500">
									${field.acceptedTypes?.join(', ') || 'Any file type'}
									${field.maxFileSize ? `• Max ${field.maxFileSize}MB` : ''}
								</p>
							</div>

							${files.length > 0
								? html`
										<div class="mt-4 space-y-2">
											${files.map(
												(file: File, index: number) => html`
													<div
														class="flex items-center justify-between p-2 bg-gray-50 rounded"
													>
														<div class="flex items-center space-x-3">
															${file.type.startsWith('image/')
																? html`
																		<img
																			src="${URL.createObjectURL(file)}"
																			alt="Preview"
																			class="w-10 h-10 object-cover rounded"
																		/>
																  `
																: html`
																		<div
																			class="w-10 h-10 flex items-center justify-center bg-gray-100 rounded"
																		>
																			<svg
																				class="w-6 h-6 text-gray-400"
																				fill="none"
																				stroke="currentColor"
																				viewBox="0 0 24 24"
																			>
																				<path
																					stroke-linecap="round"
																					stroke-linejoin="round"
																					stroke-width="2"
																					d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
																				></path>
																			</svg>
																		</div>
																  `}
															<div class="text-left">
																<p
																	class="text-sm font-medium text-gray-900 truncate max-w-xs"
																>
																	${file.name}
																</p>
																<p class="text-xs text-gray-500">
																	${(file.size / 1024).toFixed(1)} KB
																</p>
															</div>
														</div>
														<button
															type="button"
															class="text-gray-400 hover:text-red-500"
															@click="${() => this.removeFile(field, index)}"
														>
															<svg
																class="w-5 h-5"
																fill="none"
																stroke="currentColor"
																viewBox="0 0 24 24"
															>
																<path
																	stroke-linecap="round"
																	stroke-linejoin="round"
																	stroke-width="2"
																	d="M6 18L18 6M6 6l12 12"
																></path>
															</svg>
														</button>
													</div>
												`
											)}
										</div>
								  `
								: ''}
						</div>

						${this.errors[field.name]
							? html`
									<p class="mt-1 text-sm text-red-600">
										${this.errors[field.name]}
									</p>
							  `
							: ''}
					</div>
				`;
			}

			// Add other field types (checkbox, date, file, etc.)

			default:
				return html`<p>Unsupported field type: ${field.type}</p>`;
		}
	}

	render() {
		if (this.loading) {
			return html`<div class="text-center py-4">Loading form...</div>`;
		}

		if (this.error) {
			return html`
				<div class="text-red-600 p-4 rounded bg-red-50">
					<p>${this.error}</p>
				</div>
			`;
		}

		if (!this.schema) {
			return html`<p>No form schema available</p>`;
		}

		return html`
			<form @submit="${this.handleSubmit}">
				<h2 class="text-xl font-bold mb-4">${this.schema.title}</h2>
				${this.schema.description
					? html`<p class="text-gray-600 mb-6">${this.schema.description}</p>`
					: ''}

				<div class="space-y-4">
					${this.schema.fields.map(field => this.renderField(field))}
				</div>

				<button type="submit" class="mt-6">
					${this.schema.submitText || 'Submit'}
				</button>
			</form>
		`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'flint-form': FlintForm;
	}
}
