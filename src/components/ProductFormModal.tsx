import { ImagePlus, Loader2, X } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { createProduct, updateProduct, uploadPetImage } from '../lib/api';
import type { Product } from '../types';

interface ProductFormModalProps {
  existingProduct?: Product | null;
  onClose: () => void;
  onSaved: (product: Product, isEdit: boolean) => void;
}

export function ProductFormModal({
  existingProduct,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const isEdit = Boolean(existingProduct);
  const [name, setName] = useState(existingProduct?.name ?? '');
  const [price, setPrice] = useState(
    existingProduct ? String(existingProduct.price) : ''
  );
  const [description, setDescription] = useState(
    existingProduct?.description ?? ''
  );
  const [imageUrl, setImageUrl] = useState(existingProduct?.imageUrl ?? '');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const { url } = await uploadPetImage(file);
      setImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedPrice = Number(price);
    if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
      setError('Please enter a valid whole-number price in Adopt Me Bucks.');
      return;
    }
    if (!imageUrl) {
      setError('Please upload a picture of the pet.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        price: parsedPrice,
        imageUrl,
        description: description.trim(),
      };
      const result = existingProduct
        ? await updateProduct(existingProduct.id, payload)
        : await createProduct(payload);

      onSaved(result.product, isEdit);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2528]/35 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#EAE3DC] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="product-form-title"
              className="font-display text-xl font-bold text-[#2C2528]"
            >
              {isEdit ? 'Edit Pet Listing' : 'Create a New Product'}
            </h2>
            <p className="mt-1 text-sm text-[#6E6367]">
              {isEdit
                ? 'Changes appear immediately across the Petsgo marketplace.'
                : 'Published pets appear immediately in the public marketplace.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product form"
            className="rounded-lg p-1.5 text-[#8A7F83] hover:bg-[#F7F3EF] hover:text-[#2C2528] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="pet-name"
              className="block text-sm font-medium text-[#2C2528]"
            >
              Pet name
            </label>
            <input
              id="pet-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Neon Frost Dragon"
              className="mt-1.5 w-full rounded-xl border border-[#DDD5CE] bg-white px-3.5 py-2.5 text-sm text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
            />
          </div>

          <div>
            <label
              htmlFor="pet-price"
              className="block text-sm font-medium text-[#2C2528]"
            >
              Price (in Adopt Me Bucks)
            </label>
            <input
              id="pet-price"
              type="number"
              min={0}
              step={1}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="e.g., 1500"
              className="mt-1.5 w-full rounded-xl border border-[#DDD5CE] bg-white px-3.5 py-2.5 text-sm font-mono-tabular text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-[#2C2528]">
              Pet picture
            </span>

            <label
              htmlFor="pet-image-upload"
              className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6CCC4] bg-[#FAF7F4] p-4 text-center hover:border-[#D95D7E] hover:bg-[#FDF6F8] transition-colors"
            >
              {uploading ? (
                <div className="flex items-center gap-2 py-6 text-sm text-[#6E6367]">
                  <Loader2 className="h-5 w-5 animate-spin text-[#D95D7E]" aria-hidden="true" />
                  <span>Uploading image...</span>
                </div>
              ) : imageUrl ? (
                <div className="w-full space-y-2.5">
                  <img
                    src={imageUrl}
                    alt="Pet preview"
                    referrerPolicy="no-referrer"
                    className="mx-auto aspect-[4/3] max-h-48 w-full rounded-xl object-cover bg-white"
                  />
                  <span className="inline-block text-xs font-semibold text-[#B33D5E]">
                    Click to replace image
                  </span>
                </div>
              ) : (
                <div className="py-6 space-y-2">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDEAF0] text-[#C24668]">
                    <ImagePlus className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium text-[#2C2528]">
                    Upload pet picture
                  </p>
                  <p className="text-xs text-[#8A7F83]">
                    PNG, JPG, WEBP, or GIF up to 5 MB
                  </p>
                </div>
              )}

              <input
                id="pet-image-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div>
            <label
              htmlFor="pet-description"
              className="block text-sm font-medium text-[#2C2528]"
            >
              Optional description
            </label>
            <textarea
              id="pet-description"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add traits, age, potion details, or notes..."
              className="mt-1.5 w-full rounded-xl border border-[#DDD5CE] bg-white px-3.5 py-2.5 text-sm text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-[#F3C6CF] bg-[#FDF2F4] px-3.5 py-2.5 text-sm text-[#A62844]"
            >
              {error}
            </p>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#EAE3DC] px-4 py-2.5 text-sm font-semibold text-[#6E6367] hover:bg-[#F7F3EF] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="flex-1 rounded-xl bg-[#D95D7E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C24668] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? isEdit
                  ? 'Saving...'
                  : 'Publishing...'
                : isEdit
                ? 'Save changes'
                : 'Publish product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
