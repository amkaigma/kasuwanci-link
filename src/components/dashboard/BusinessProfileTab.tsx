import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Save,
  Store,
  Trash2,
} from 'lucide-react';
import {
  checkPublicShopNameDuplicate,
  checkSlugAvailability,
  deleteBusinessStorageAsset,
  saveBusinessProfile,
  slugifyBusinessName,
  uploadBusinessImageFile,
  validateShopSlug,
} from '../../services/platformService';
import type { BusinessProfile, OpeningStatus } from '../../types/store';

interface BusinessProfileTabProps {
  uid: string;
  business: BusinessProfile | null;
  onSaved: (updated: BusinessProfile) => void;
  onOpenStorefront: (slug: string) => void;
}

const BUSINESS_CATEGORIES = [
  'Fashion & Tailoring',
  'Food & Catering',
  'Footwear & Leathercraft',
  'Beauty & Skincare',
  'Electronics & Accessories',
  'Groceries & Provisions',
  'Home & Interiors',
  'Books & Stationery',
  'Health & Wellness',
  'Professional Services',
];

const NIGERIA_LOCATIONS = [
  'Yola North (Jimeta), Adamawa State',
  'Yola South, Adamawa State',
  'Mubi, Adamawa State',
  'Numan, Adamawa State',
  'Gombi, Adamawa State',
  'Abuja (FCT)',
  'Lagos State',
  'Kano State',
  'Kaduna State',
  'Gombe State',
  'Taraba State',
];

export function BusinessProfileTab({
  uid,
  business,
  onSaved,
  onOpenStorefront,
}: BusinessProfileTabProps) {
  const [name, setName] = useState(business?.name ?? '');
  const [slug, setSlug] = useState(business?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(business));
  const [logoUrl, setLogoUrl] = useState(business?.logoUrl ?? '');
  const [logoStoragePath, setLogoStoragePath] = useState(business?.logoStoragePath ?? '');
  const [logoBroken, setLogoBroken] = useState(false);
  const [bannerUrl, setBannerUrl] = useState(business?.bannerUrl ?? '');
  const [bannerStoragePath, setBannerStoragePath] = useState(business?.bannerStoragePath ?? '');
  const [bannerBroken, setBannerBroken] = useState(false);
  const [description, setDescription] = useState(business?.description ?? '');
  const [category, setCategory] = useState(business?.category ?? BUSINESS_CATEGORIES[0]);
  const [location, setLocation] = useState(business?.location ?? NIGERIA_LOCATIONS[0]);
  const [storefrontPhone, setStorefrontPhone] = useState(business?.storefrontPhone ?? '');
  const [whatsappNumber, setWhatsappNumber] = useState(business?.whatsappNumber ?? '');
  const [storefrontAddress, setStorefrontAddress] = useState(business?.storefrontAddress ?? '');
  const [openingStatus, setOpeningStatus] = useState<OpeningStatus>(
    business?.openingStatus ?? 'open'
  );
  const [openingHours, setOpeningHours] = useState(business?.openingHours ?? '');
  const [instagramUrl, setInstagramUrl] = useState(business?.instagramUrl ?? '');
  const [facebookUrl, setFacebookUrl] = useState(business?.facebookUrl ?? '');
  const [tiktokUrl, setTiktokUrl] = useState(business?.tiktokUrl ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(business?.websiteUrl ?? '');
  const [isPublished, setIsPublished] = useState(business?.isPublished ?? true);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [slugCheckState, setSlugCheckState] = useState<{
    status: 'idle' | 'checking' | 'available' | 'unavailable';
    message?: string;
  }>({ status: 'idle' });
  const [duplicateNameWarning, setDuplicateNameWarning] = useState(false);

  useEffect(() => {
    if (business) {
      setName(business.name);
      setSlug(business.slug || business.businessId);
      setSlugEdited(true);
      setLogoUrl(business.logoUrl ?? '');
      setLogoStoragePath(business.logoStoragePath ?? '');
      setLogoBroken(false);
      setBannerUrl(business.bannerUrl ?? '');
      setBannerStoragePath(business.bannerStoragePath ?? '');
      setBannerBroken(false);
      setDescription(business.description ?? '');
      setCategory(business.category);
      setLocation(business.location);
      setStorefrontPhone(business.storefrontPhone);
      setWhatsappNumber(business.whatsappNumber);
      setStorefrontAddress(business.storefrontAddress ?? '');
      setOpeningStatus(business.openingStatus ?? 'open');
      setOpeningHours(business.openingHours ?? '');
      setInstagramUrl(business.instagramUrl ?? '');
      setFacebookUrl(business.facebookUrl ?? '');
      setTiktokUrl(business.tiktokUrl ?? '');
      setWebsiteUrl(business.websiteUrl ?? '');
      setIsPublished(business.isPublished);
      setSlugCheckState({ status: 'idle' });
    }
  }, [business]);

  // Debounced slug availability check for new storefronts
  useEffect(() => {
    if (business) return;
    const trimmed = slug.trim();
    if (!trimmed) {
      setSlugCheckState({ status: 'idle' });
      return;
    }
    const localValidation = validateShopSlug(trimmed);
    if (!localValidation.valid) {
      setSlugCheckState({ status: 'unavailable', message: localValidation.error });
      return;
    }
    let cancelled = false;
    setSlugCheckState({ status: 'checking' });
    const timer = window.setTimeout(async () => {
      const result = await checkSlugAvailability(trimmed);
      if (cancelled) return;
      if (result.available) {
        setSlugCheckState({
          status: 'available',
          message: `/shop/${result.slug} is available.`,
        });
      } else {
        setSlugCheckState({
          status: 'unavailable',
          message: result.reason || 'This link is not available.',
        });
      }
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [slug, business]);

  // Advisory check against published shop names
  useEffect(() => {
    const trimmed = name.trim();
    if (trimmed.length < 3) {
      setDuplicateNameWarning(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const exists = await checkPublicShopNameDuplicate(trimmed, business?.businessId);
      if (!cancelled) setDuplicateNameWarning(exists);
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [name, business?.businessId]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!business && !slugEdited) {
      setSlug(slugifyBusinessName(val));
    }
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!business) {
      setErrorMessage(
        'Please save your business storefront profile first so your logo can be stored securely inside your business folder.'
      );
      e.target.value = '';
      return;
    }
    setErrorMessage('');
    setUploadingLogo(true);
    try {
      const { imageUrl, storagePath } = await uploadBusinessImageFile({
        file,
        businessId: business.businessId,
        folder: 'logo',
      });
      setLogoUrl(imageUrl);
      setLogoStoragePath(storagePath);
      setLogoBroken(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleBannerUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!business) {
      setErrorMessage(
        'Please save your business storefront profile first so your cover banner can be stored securely inside your business folder.'
      );
      e.target.value = '';
      return;
    }
    setErrorMessage('');
    setUploadingBanner(true);
    try {
      const { imageUrl, storagePath } = await uploadBusinessImageFile({
        file,
        businessId: business.businessId,
        folder: 'banner',
      });
      setBannerUrl(imageUrl);
      setBannerStoragePath(storagePath);
      setBannerBroken(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Banner upload failed.');
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleManualSlugCheck = async () => {
    if (business) return;
    setSlugCheckState({ status: 'checking' });
    const result = await checkSlugAvailability(slug);
    setSlugCheckState({
      status: result.available ? 'available' : 'unavailable',
      message: result.available
        ? `/shop/${result.slug} is available.`
        : result.reason || 'This link is not available.',
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (name.trim().length < 2) {
      setErrorMessage('Please enter your business name.');
      return;
    }

    if (!business) {
      const localCheck = validateShopSlug(slug);
      if (!localCheck.valid) {
        setErrorMessage(localCheck.error || 'Please choose a valid storefront URL handle.');
        return;
      }
    }

    const isBlockedStatus =
      business?.status === 'rejected' || business?.status === 'suspended';

    const previousLogoPath = business?.logoStoragePath;
    const previousBannerPath = business?.bannerStoragePath;
    setSaving(true);
    try {
      const saved = await saveBusinessProfile(
        uid,
        {
          slug,
          name,
          logoUrl,
          logoStoragePath,
          bannerUrl,
          bannerStoragePath,
          description,
          category,
          location,
          storefrontPhone,
          whatsappNumber,
          storefrontAddress,
          openingStatus,
          openingHours,
          instagramUrl,
          facebookUrl,
          tiktokUrl,
          websiteUrl,
          isPublished: isBlockedStatus ? false : isPublished,
        },
        business
      );
      if (previousLogoPath && previousLogoPath !== logoStoragePath && business) {
        await deleteBusinessStorageAsset(previousLogoPath, business.businessId).catch(() => {});
      }
      if (previousBannerPath && previousBannerPath !== bannerStoragePath && business) {
        await deleteBusinessStorageAsset(previousBannerPath, business.businessId).catch(() => {});
      }
      onSaved(saved);
      setSuccessMessage(
        business
          ? 'Business profile and storefront settings saved successfully.'
          : 'Business storefront created! Your account is in Pending Review — you can add products and preview privately right now.'
      );
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not save business profile.');
    } finally {
      setSaving(false);
    }
  };

  const publicShopPath = business ? `/shop/${business.slug}` : slug ? `/shop/${slug}` : '';
  const fullShareUrl =
    typeof window !== 'undefined' && publicShopPath
      ? `${window.location.origin}${publicShopPath}`
      : publicShopPath;

  const handleCopyUrl = async () => {
    if (!fullShareUrl) return;
    try {
      await navigator.clipboard.writeText(fullShareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const isBlockedStatus =
    business?.status === 'rejected' || business?.status === 'suspended';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2E22]">
            {business ? 'Business Profile & Storefront Settings' : 'Set Up Your Business Storefront'}
          </h2>
          <p className="mt-1 text-sm text-[#475950]">
            This information appears on your Kasuwanci Link storefront and powers your WhatsApp
            checkout.
          </p>
          {business && (
            <p className="mt-1.5 text-xs font-mono-num text-[#6B7A72]">
              Business ID: {business.businessId} · Tenant ID: {business.tenantId}
            </p>
          )}
        </div>

        {business && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="min-h-10 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/20 hover:border-[#0F2E22] rounded-lg cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Link Copied' : 'Copy Link'}
            </button>
            <button
              type="button"
              onClick={() => onOpenStorefront(business.slug)}
              className="min-h-10 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#E5C88B]" />
              {business.status === 'approved' ? 'Open Storefront' : 'Preview Shop'}
            </button>
          </div>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#FDF2F0] border border-[#9E3B2B]/30 text-sm text-[#7A271A]"
        >
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-xl bg-[#EDF5F0] border border-[#0F2E22]/25 text-sm text-[#0F2E22] font-medium"
        >
          {successMessage}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-[#0F2E22]/12 p-6 sm:p-8 space-y-6"
      >
        {/* Branding: Logo & Cover Banner */}
        <div className="space-y-6 pb-6 border-b border-[#0F2E22]/10">
          {/* Cover / Banner Image */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-[#0F2E22] uppercase tracking-wide">
                Storefront Cover / Banner Image
              </label>
              {bannerUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setBannerUrl('');
                    setBannerStoragePath('');
                    setBannerBroken(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#7A271A] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove Banner
                </button>
              )}
            </div>

            <div className="relative h-32 sm:h-40 w-full rounded-xl overflow-hidden border border-[#0F2E22]/15 bg-[#0F2E22]">
              {bannerUrl && !bannerBroken ? (
                <img
                  src={bannerUrl}
                  alt={`${name || 'Storefront'} cover banner`}
                  referrerPolicy="no-referrer"
                  onError={() => setBannerBroken(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#E5C88B]/80 px-4 text-center">
                  <ImageIcon className="w-7 h-7 opacity-80" />
                  <p className="mt-1.5 text-xs text-[#FAF7F0]/80">
                    {bannerBroken
                      ? 'Could not load banner preview. Verify the image URL or try another https:// link.'
                      : 'Default forest green header banner (recommended: 1600×500 landscape image)'}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label
                className={`min-h-10 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 rounded-lg ${
                  !business || uploadingBanner
                    ? 'opacity-60 cursor-not-allowed'
                    : 'hover:bg-[#EDE6D6] cursor-pointer'
                }`}
              >
                {uploadingBanner ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ImagePlus className="w-4 h-4 text-[#8A631D]" />
                )}
                {uploadingBanner ? 'Uploading...' : 'Upload Banner'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleBannerUpload}
                  disabled={!business || uploadingBanner}
                  className="sr-only"
                />
              </label>

              <input
                type="url"
                value={bannerUrl}
                onChange={(e) => {
                  setBannerUrl(e.target.value);
                  setBannerStoragePath('');
                  setBannerBroken(false);
                }}
                placeholder="Paste a hosted https:// cover image URL"
                aria-label="Storefront cover banner URL"
                className="flex-1 min-w-[200px] min-h-10 px-3 py-2 text-xs rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/18 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
              />
            </div>
          </div>

          {/* Logo */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pt-4 border-t border-[#0F2E22]/8">
            <div className="w-20 h-20 rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/15 overflow-hidden flex items-center justify-center shrink-0">
              {logoUrl && !logoBroken ? (
                <img
                  src={logoUrl}
                  alt={name || 'Business logo'}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoBroken(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Store className="w-7 h-7 text-[#8A631D]" />
              )}
            </div>

            <div className="flex-1 space-y-2">
              <label className="block text-xs font-semibold text-[#0F2E22] uppercase tracking-wide">
                Business Logo
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label
                  className={`min-h-10 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 rounded-lg ${
                    !business || uploadingLogo
                      ? 'opacity-60 cursor-not-allowed'
                      : 'hover:bg-[#EDE6D6] cursor-pointer'
                  }`}
                >
                  {uploadingLogo ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImagePlus className="w-4 h-4 text-[#8A631D]" />
                  )}
                  {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleLogoUpload}
                    disabled={!business || uploadingLogo}
                    className="sr-only"
                  />
                </label>

                <input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => {
                    setLogoUrl(e.target.value);
                    setLogoStoragePath('');
                    setLogoBroken(false);
                  }}
                  placeholder="Or paste an https:// logo URL"
                  aria-label="Business logo URL"
                  className="flex-1 min-w-[200px] min-h-10 px-3 py-2 text-xs rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/18 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
                />
              </div>
              <p className="text-xs text-[#6B7A72]">
                Direct uploads require Firebase Cloud Storage to be enabled on this project (currently
                not provisioned). Hosted <span className="font-mono-num">https://</span> image URLs
                work immediately.
              </p>
            </div>
          </div>
        </div>

        {/* Name & Slug */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="biz-name" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
              Business Name *
            </label>
            <input
              id="biz-name"
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Jimeta Style House"
              className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            />
            {duplicateNameWarning && (
              <p className="mt-1.5 text-xs text-[#8A631D] inline-flex items-start gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                Another published storefront already uses this exact name. Consider adding your
                neighbourhood or speciality.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="biz-slug" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
              Storefront URL Handle * {business && '(Locked)'}
            </label>
            <div className="flex items-center rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 overflow-hidden">
              <span className="px-3 text-xs font-mono-num text-[#5E6E66] bg-[#EDE6D6]/70 h-11 inline-flex items-center border-r border-[#0F2E22]/15">
                /shop/
              </span>
              <input
                id="biz-slug"
                type="text"
                required
                disabled={Boolean(business)}
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(slugifyBusinessName(e.target.value));
                }}
                placeholder="jimeta-style-house"
                className="flex-1 min-w-0 min-h-11 px-3 py-2.5 font-mono-num text-sm bg-transparent text-[#13221B] focus:outline-none disabled:opacity-65"
              />
              {!business && (
                <button
                  type="button"
                  onClick={() => void handleManualSlugCheck()}
                  className="px-3 h-11 text-xs font-semibold text-[#0F2E22] hover:bg-[#EDE6D6] border-l border-[#0F2E22]/15 cursor-pointer shrink-0"
                >
                  Check
                </button>
              )}
            </div>
            {!business && slugCheckState.status !== 'idle' && (
              <p
                className={`mt-1.5 text-xs ${
                  slugCheckState.status === 'available'
                    ? 'text-[#0F2E22] font-medium'
                    : slugCheckState.status === 'unavailable'
                      ? 'text-[#7A271A]'
                      : 'text-[#5E6E66]'
                }`}
              >
                {slugCheckState.status === 'checking'
                  ? 'Checking handle availability...'
                  : slugCheckState.message}
              </p>
            )}
          </div>
        </div>

        {/* Description */}
        <div>
          <label htmlFor="biz-desc" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
            Business Description
          </label>
          <textarea
            id="biz-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tell shoppers what you offer, delivery speed in Yola/Adamawa, and opening hours..."
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
          />
        </div>

        {/* Category & Location */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="biz-cat" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
              Business Category *
            </label>
            <select
              id="biz-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            >
              {BUSINESS_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="biz-loc" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
              Location in Nigeria *
            </label>
            <input
              id="biz-loc"
              list="nigeria-locations-list"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Yola North (Jimeta), Adamawa State"
              className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            />
            <datalist id="nigeria-locations-list">
              {NIGERIA_LOCATIONS.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Phone, WhatsApp & Address */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="biz-phone" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
              Public Business Phone *
            </label>
            <input
              id="biz-phone"
              type="tel"
              required
              value={storefrontPhone}
              onChange={(e) => setStorefrontPhone(e.target.value)}
              placeholder="e.g. 0803 123 4567"
              className="w-full min-h-11 px-3.5 py-2.5 font-mono-num text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            />
          </div>

          <div>
            <label htmlFor="biz-wa" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
              WhatsApp Order Number * (International format)
            </label>
            <input
              id="biz-wa"
              type="tel"
              required
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="e.g. 2348031234567"
              className="w-full min-h-11 px-3.5 py-2.5 font-mono-num text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="biz-addr" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
            Business Address / Landmark
          </label>
          <input
            id="biz-addr"
            type="text"
            value={storefrontAddress}
            onChange={(e) => setStorefrontAddress(e.target.value)}
            placeholder="e.g. Shop 14, Galadima Aminu Way, Jimeta, Yola"
            className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
          />
        </div>

        {/* Operating Status & Hours */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-[#0F2E22]/10">
          <div>
            <label
              htmlFor="biz-opening-status"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#0F2E22] mb-1.5"
            >
              <Clock className="w-3.5 h-3.5 text-[#8A631D]" />
              Current Opening Status
            </label>
            <select
              id="biz-opening-status"
              value={openingStatus}
              onChange={(e) => setOpeningStatus(e.target.value as OpeningStatus)}
              className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            >
              <option value="open">Open for Orders</option>
              <option value="by_appointment">By Appointment / Pre-Order</option>
              <option value="closed">Temporarily Closed</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="biz-opening-hours"
              className="block text-xs font-semibold text-[#0F2E22] mb-1.5"
            >
              Opening Hours (Optional)
            </label>
            <input
              id="biz-opening-hours"
              type="text"
              maxLength={120}
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              placeholder="e.g. Mon–Sat, 9:00 AM – 6:00 PM"
              className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            />
          </div>
        </div>

        {/* Social Links */}
        <div className="pt-4 border-t border-[#0F2E22]/10">
          <p className="text-xs font-semibold text-[#0F2E22] uppercase tracking-wide mb-3">
            Social Media &amp; Web Links (Optional)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              placeholder="Instagram URL or @handle"
              aria-label="Instagram link"
              className="w-full min-h-10 px-3.5 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/18 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            />
            <input
              type="text"
              value={facebookUrl}
              onChange={(e) => setFacebookUrl(e.target.value)}
              placeholder="Facebook Page URL"
              aria-label="Facebook link"
              className="w-full min-h-10 px-3.5 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/18 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            />
            <input
              type="text"
              value={tiktokUrl}
              onChange={(e) => setTiktokUrl(e.target.value)}
              placeholder="TikTok URL or @handle"
              aria-label="TikTok link"
              className="w-full min-h-10 px-3.5 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/18 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            />
            <input
              type="text"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="Website URL (https://...)"
              aria-label="Website link"
              className="w-full min-h-10 px-3.5 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/18 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            />
          </div>
        </div>

        {/* Publish Visibility + Save */}
        <div className="pt-5 border-t border-[#0F2E22]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <label
            className={`inline-flex items-center gap-3 ${
              isBlockedStatus ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <input
              type="checkbox"
              checked={isBlockedStatus ? false : isPublished}
              disabled={isBlockedStatus}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-5 h-5 rounded accent-[#0F2E22] cursor-pointer disabled:cursor-not-allowed"
            />
            <span>
              <span className="block text-sm font-semibold text-[#0F2E22]">
                Publish Storefront Publicly Once Approved
              </span>
              <span className="block text-xs text-[#5E6E66]">
                {isBlockedStatus
                  ? `Publishing is disabled while your account status is ${business?.status}.`
                  : business?.status === 'approved'
                    ? 'Allow customers to browse your catalogue and submit WhatsApp orders.'
                    : 'Your shop remains in Private Preview until approved by a Super Admin, then goes live automatically if checked.'}
              </span>
            </span>
          </label>

          <button
            type="submit"
            disabled={saving || uploadingLogo || uploadingBanner}
            className="min-h-12 inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] disabled:opacity-60 rounded-lg cursor-pointer transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-[#E5C88B]" />}
            {business ? 'Save Changes' : 'Create Storefront'}
          </button>
        </div>
      </form>
    </div>
  );
}
