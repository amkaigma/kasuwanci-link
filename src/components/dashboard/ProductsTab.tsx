import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Edit3,
  ImagePlus,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteBusinessProduct,
  deleteBusinessStorageAsset,
  fetchStructuredCategories,
  saveBusinessProduct,
  uploadBusinessImageFile,
} from '../../services/platformService';
import type { BusinessProduct } from '../../types/store';
import {
  findProductsRequiringCategoryReview,
  getActiveSubcategories,
  getDefaultStructuredCategories,
  resolveLegacyCategoryMapping,
  validateProductCategorySelection,
  type StructuredCategory,
} from '../../utils/categoryTaxonomy';
import { formatNaira } from '../../utils/formatters';

interface ProductsTabProps {
  uid: string;
  businessId: string;
  tenantId: string;
  products: BusinessProduct[];
}

function ProductImageWithFallback({
  src,
  alt,
  compact = false,
}: {
  src?: string;
  alt: string;
  compact?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [src]);

  if (!src || broken) {
    return (
      <div className="text-center p-4 text-[#6B7A72]">
        <Package className={`${compact ? 'w-6 h-6' : 'w-8 h-8'} mx-auto opacity-60`} />
        {!compact && <p className="mt-2 text-xs">{broken ? 'Image unavailable' : 'No image added'}</p>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="w-full h-full object-cover"
    />
  );
}

export function ProductsTab({ uid, businessId, tenantId, products }: ProductsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<BusinessProduct | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Structured Marketplace Categories (global read-only for business owners)
  const [structuredCategories, setStructuredCategories] = useState<StructuredCategory[]>(() =>
    getDefaultStructuredCategories()
  );

  useEffect(() => {
    let active = true;
    void fetchStructuredCategories(false).then((list) => {
      if (active && list.length > 0) setStructuredCategories(list);
    });
    return () => {
      active = false;
    };
  }, []);

  // Modal Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [legacyCategoryNote, setLegacyCategoryNote] = useState<string | null>(null);
  const [sizesText, setSizesText] = useState('Standard');
  const [imageUrl, setImageUrl] = useState('');
  const [imageStoragePath, setImageStoragePath] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const selectedCategoryObj = useMemo(
    () => structuredCategories.find((c) => c.categoryId === categoryId),
    [structuredCategories, categoryId]
  );

  const availableSubcategories = useMemo(
    () => getActiveSubcategories(selectedCategoryObj),
    [selectedCategoryObj]
  );

  const legacyReviewItems = useMemo(
    () => findProductsRequiringCategoryReview(products, structuredCategories),
    [products, structuredCategories]
  );

  const filterCategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = selectedCategory === 'All' || p.category === selectedCategory;
      const searchMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.subcategoryName ?? '').toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q);
      return catMatch && searchMatch;
    });
  }, [products, selectedCategory, searchQuery]);

  const openAddModal = () => {
    setEditingProduct(null);
    setName('');
    setDescription('');
    setPrice('');
    setCategoryId(structuredCategories[0]?.categoryId || '');
    setSubcategoryId('');
    setLegacyCategoryNote(null);
    setSizesText('Standard');
    setImageUrl('');
    setImageStoragePath('');
    setIsAvailable(true);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (product: BusinessProduct) => {
    setEditingProduct(product);
    setName(product.name);
    setDescription(product.description ?? '');
    setPrice(String(product.price));

    if (
      product.categoryId &&
      structuredCategories.some((c) => c.categoryId === product.categoryId)
    ) {
      setCategoryId(product.categoryId);
      setSubcategoryId(product.subcategoryId || '');
      setLegacyCategoryNote(null);
    } else {
      const mapped = resolveLegacyCategoryMapping(product.category, structuredCategories);
      setCategoryId(mapped.categoryId || '');
      setSubcategoryId(mapped.subcategoryId || '');
      if (mapped.matched) {
        setLegacyCategoryNote(
          `Legacy label "${mapped.originalCategory}" matched "${mapped.categoryName}${
            mapped.subcategoryName ? ` › ${mapped.subcategoryName}` : ''
          }". Save to update this product cleanly.`
        );
      } else {
        setLegacyCategoryNote(
          `Legacy label "${product.category}" is preserved until you select a standard marketplace category below.`
        );
      }
    }

    setSizesText((product.sizes && product.sizes.length > 0 ? product.sizes : ['Standard']).join(', '));
    setImageUrl(product.imageUrl ?? '');
    setImageStoragePath(product.imageStoragePath ?? '');
    setIsAvailable(product.isAvailable);
    setFormError('');
    setModalOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setUploadingImage(true);
    try {
      const result = await uploadBusinessImageFile({
        file,
        businessId,
        folder: 'products',
        productId: editingProduct?.productId || 'new',
      });
      setImageUrl(result.imageUrl);
      setImageStoragePath(result.storagePath);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError('');

    const cleanName = name.trim();
    const numericPrice = Number(price);

    if (cleanName.length < 2) {
      setFormError('Product name must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError('Please enter a valid price in Naira greater than 0.');
      return;
    }

    const categoryCheck = validateProductCategorySelection(
      { categoryId, subcategoryId: subcategoryId || undefined },
      structuredCategories
    );
    if (!categoryCheck.valid || !categoryCheck.category) {
      setFormError(categoryCheck.error || 'Please choose a valid marketplace category.');
      return;
    }

    const sizes = sizesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const previousStoragePath = editingProduct?.imageStoragePath;
    setSaving(true);
    try {
      await saveBusinessProduct(
        uid,
        businessId,
        tenantId,
        {
          name: cleanName,
          description,
          price: numericPrice,
          category: categoryCheck.canonicalCategoryName || categoryCheck.category.name,
          categoryId: categoryCheck.category.categoryId,
          subcategoryId: categoryCheck.subcategory?.id,
          subcategoryName: categoryCheck.subcategory?.name,
          imageUrl,
          imageStoragePath,
          sizes: sizes.length > 0 ? sizes : ['Standard'],
          isAvailable,
        },
        editingProduct?.productId
      );
      if (previousStoragePath && previousStoragePath !== imageStoragePath) {
        await deleteBusinessStorageAsset(previousStoragePath, businessId).catch(() => {});
      }
      setModalOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const [actionError, setActionError] = useState('');

  const handleToggleAvailability = async (product: BusinessProduct) => {
    setActionError('');
    try {
      await saveBusinessProduct(
        uid,
        businessId,
        tenantId,
        {
          name: product.name,
          description: product.description,
          price: product.price,
          category: product.category,
          categoryId: product.categoryId,
          subcategoryId: product.subcategoryId,
          subcategoryName: product.subcategoryName,
          imageUrl: product.imageUrl,
          imageStoragePath: product.imageStoragePath,
          sizes: product.sizes,
          isAvailable: !product.isAvailable,
        },
        product.productId
      );
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Failed to update availability.');
    }
  };

  const handleDelete = async (productId: string) => {
    setActionError('');
    setDeletingId(productId);
    try {
      const target = products.find((p) => p.productId === productId);
      await deleteBusinessProduct(businessId, productId, target?.imageStoragePath);
      setConfirmDeleteId(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Failed to delete product.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2E22]">
            Product Catalogue ({products.length})
          </h2>
          <p className="mt-1 text-sm text-[#475950]">
            Add products, upload photos, set Nigerian Naira prices, and manage stock availability.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-11 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 text-[#E5C88B]" />
          Add Product
        </button>
      </div>

      {actionError && (
        <div role="alert" className="p-3.5 rounded-xl bg-[#FDF2F0] border border-[#9E3B2B]/30 text-sm text-[#7A271A]">
          {actionError}
        </div>
      )}

      {legacyReviewItems.length > 0 && (
        <div
          role="status"
          className="p-4 rounded-xl bg-[#FEF8EC] border border-[#C59B48]/40 text-xs sm:text-sm text-[#5C4110] space-y-1"
        >
          <p className="font-semibold">
            {legacyReviewItems.length}{' '}
            {legacyReviewItems.length === 1 ? 'product uses' : 'products use'} an older category
            label and can be updated to the new structured taxonomy.
          </p>
          <p className="text-xs text-[#6B501C]">
            Original labels remain preserved and visible. Click <strong>Edit</strong> on any
            affected product to assign its official main category and subcategory.
            {legacyReviewItems.some((item) => item.mapping.needsReview) && (
              <>
                {' '}
                Needs manual selection:{' '}
                <span className="font-medium">
                  {legacyReviewItems
                    .filter((item) => item.mapping.needsReview)
                    .map((item) => `${item.product.name} ("${item.product.category}")`)
                    .slice(0, 3)
                    .join(', ')}
                </span>
                .
              </>
            )}
          </p>
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#EDE6D6]">
          {filterCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-9 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#0F2E22] text-[#FAF7F0]'
                  : 'text-[#354B41] hover:text-[#0F2E22]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative md:w-64">
          <Search className="w-4 h-4 text-[#6B7A72] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search products..."
            aria-label="Search owner products"
            className="w-full min-h-10 pl-9 pr-3 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/18 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
          />
        </div>
      </div>

      {/* Empty State vs Product List */}
      {products.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white border border-[#0F2E22]/12 text-center">
          <Package className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
          <h3 className="mt-4 font-display text-xl font-semibold text-[#0F2E22]">
            No products listed yet
          </h3>
          <p className="mt-2 text-sm text-[#475950] max-w-sm mx-auto">
            Add your first product with a photo and Naira price so shoppers can browse and order
            from your storefront.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-6 min-h-11 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E5C88B]" />
            Add First Product
          </button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="p-10 rounded-xl bg-white border border-[#0F2E22]/12 text-center text-sm text-[#475950]">
          No products match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredProducts.map((product) => (
            <article
              key={product.productId}
              className="rounded-xl bg-white border border-[#0F2E22]/12 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] bg-[#EFE9DC] overflow-hidden flex items-center justify-center">
                  <ProductImageWithFallback src={product.imageUrl} alt={product.name} />
                </div>

                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B7A72]">
                    <span className="truncate">
                      {product.category}
                      {product.subcategoryName ? ` · ${product.subcategoryName}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleToggleAvailability(product)}
                      className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
                        product.isAvailable ? 'text-[#0F2E22]' : 'text-[#9E3B2B]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {product.isAvailable ? 'In Stock' : 'Out of Stock'}
                    </button>
                  </div>

                  <h3 className="mt-2 font-display text-lg font-semibold text-[#0F2E22] leading-snug">
                    {product.name}
                  </h3>

                  <p className="mt-1 font-mono-num text-base font-semibold text-[#0F2E22]">
                    {formatNaira(product.price)}
                  </p>

                  {product.description && (
                    <p className="mt-2 text-xs sm:text-sm text-[#475950] line-clamp-2">
                      {product.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[#0F2E22]/10 flex items-center justify-between gap-2 bg-[#FAF7F0]/50">
                {confirmDeleteId === product.productId ? (
                  <div className="flex items-center justify-between w-full gap-2">
                    <span className="text-xs font-medium text-[#7A271A]">Delete product?</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 text-xs font-medium text-[#354B41] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === product.productId}
                        onClick={() => void handleDelete(product.productId)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#9E3B2B] hover:bg-[#7A271A] rounded-md cursor-pointer disabled:opacity-60"
                      >
                        {deletingId === product.productId ? 'Deleting...' : 'Confirm'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="min-h-9 px-3 py-1.5 text-xs font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/18 hover:border-[#0F2E22] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(product.productId)}
                      className="min-h-9 px-3 py-1.5 text-xs font-semibold text-[#7A271A] hover:bg-[#FDF2F0] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2118]/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white border border-[#0F2E22]/15 p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#0F2E22]/10">
              <h3 id="product-modal-title" className="font-display text-2xl font-semibold text-[#0F2E22]">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close product modal"
                className="w-9 h-9 rounded-lg text-[#0F2E22] hover:bg-[#0F2E22]/5 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-4">
              {formError && (
                <div role="alert" className="p-3 rounded-lg bg-[#FDF2F0] border border-[#9E3B2B]/30 text-xs sm:text-sm text-[#7A271A]">
                  {formError}
                </div>
              )}

              {/* Image Upload */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="w-24 h-20 rounded-lg bg-[#EFE9DC] border border-[#0F2E22]/15 overflow-hidden flex items-center justify-center shrink-0">
                  <ProductImageWithFallback
                    key={imageUrl || 'empty'}
                    src={imageUrl}
                    alt={name || 'Product preview'}
                    compact
                  />
                </div>

                <div className="flex-1 w-full space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-9 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/20 rounded-lg cursor-pointer">
                      {uploadingImage ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5 text-[#8A631D]" />
                      )}
                      {uploadingImage ? 'Uploading...' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="sr-only"
                      />
                    </label>
                    <input
                      type="url"
                      value={imageUrl}
                      onChange={(e) => {
                        setImageUrl(e.target.value);
                        setImageStoragePath('');
                      }}
                      placeholder="Or paste https:// image URL"
                      aria-label="Product image URL"
                      className="flex-1 min-w-[160px] min-h-9 px-3 py-1.5 text-xs rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/18 text-[#13221B]"
                    />
                  </div>
                  <p className="text-[11px] text-[#6B7A72]">
                    Hosted <span className="font-mono-num">https://</span> URLs work immediately;
                    direct uploads require Firebase Cloud Storage to be enabled on this project.
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="prod-name" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                  Product Name *
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Tailored Green Senator Kaftan"
                  className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prod-price" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                    Price (₦ Naira) *
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g. 18500"
                    className="w-full min-h-11 px-3.5 py-2.5 font-mono-num text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B]"
                  />
                </div>

                <div>
                  <label htmlFor="prod-cat" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                    Main Category *
                  </label>
                  <select
                    id="prod-cat"
                    required
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      setSubcategoryId('');
                    }}
                    className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B]"
                  >
                    <option value="">Select a category...</option>
                    {structuredCategories.map((cat) => (
                      <option key={cat.categoryId} value={cat.categoryId}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="prod-subcat" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                  Subcategory (Optional)
                </label>
                <select
                  id="prod-subcat"
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  disabled={!categoryId || availableSubcategories.length === 0}
                  className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] disabled:opacity-60"
                >
                  <option value="">
                    {categoryId ? 'General / All items in this category' : 'Choose a main category first'}
                  </option>
                  {availableSubcategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[#6B7A72]">
                  Categories are managed centrally by Kasuwanci Link to keep marketplace browsing
                  consistent for customers.
                </p>
                {legacyCategoryNote && (
                  <p className="mt-1.5 text-[11px] font-medium text-[#8A631D]">
                    {legacyCategoryNote}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="prod-sizes" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                  Sizes / Options (Comma-separated)
                </label>
                <input
                  id="prod-sizes"
                  type="text"
                  value={sizesText}
                  onChange={(e) => setSizesText(e.target.value)}
                  placeholder="e.g. S, M, L, XL or 500ml, 1 Litre"
                  className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B]"
                />
              </div>

              <div>
                <label htmlFor="prod-desc" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                  Description
                </label>
                <textarea
                  id="prod-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe fabric, flavour, pack size, or delivery notes..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B]"
                />
              </div>

              <label className="inline-flex items-center gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0F2E22]"
                />
                <span className="text-sm font-medium text-[#0F2E22]">
                  Available for customers to order
                </span>
              </label>

              <div className="pt-4 border-t border-[#0F2E22]/10 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-10 px-4 py-2 text-sm font-medium text-[#354B41] hover:text-[#0F2E22] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="min-h-11 inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingProduct ? 'Update Product' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
