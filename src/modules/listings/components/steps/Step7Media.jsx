"use client";

import { useRef, useState } from "react";
import { FileText, ImagePlus, Trash2, Upload, Video, X } from "lucide-react";

import { useBulkVehicleWizard } from "../../context/BulkVehicleWizardContext";
import {
  completeListingImageDirectUploadApi,
  uploadListingBrochureDirectApi,
  uploadListingImagesDirectApi,
  uploadListingVideoMultipartApi,
} from "../../api/vehicleListingApi";
import { useWizardView } from "../dealerWizard/wizardView";
import WizardFooterNav from "../WizardFooterNav";
import { carFormConfig } from "../../config/categoryForms/carForm.config";
import { commercialFormConfig } from "../../config/categoryForms/commercialForm.config";
import { heavyEquipmentFormConfig } from "../../config/categoryForms/heavyEquipmentForm.config";
import { motorbikeFormConfig } from "../../config/categoryForms/motorbikeForm.config";
import { buggyFormConfig } from "../../config/categoryForms/buggyForm.config";
import { caravanFormConfig } from "../../config/categoryForms/caravanForm.config";
import { specialNumberFormConfig } from "../../config/categoryForms/specialNumberForm.config";
import { scrollElementIntoWizardView } from "../../utils/wizardScroll";

const configByFormType = {
  CAR: carFormConfig,
  COMMERCIAL: commercialFormConfig,
  HEAVY_EQUIPMENT: heavyEquipmentFormConfig,
  MOTORBIKE: motorbikeFormConfig,
  BUGGY: buggyFormConfig,
  CARAVAN: caravanFormConfig,
  SPECIAL_NUMBER: specialNumberFormConfig,
};
const IMAGE_MAX_SIZE_BYTES = 5 * 1024 * 1024;
const BROCHURE_MAX_SIZE_BYTES = 20 * 1024 * 1024;
const CARAVAN_GALLERY_IMAGE_LIMIT = 10;

const Step7Media = ({ useWizardHook = useBulkVehicleWizard }) => {
  const view = useWizardView();
  const { listing, isSaving, saveMedia, goPrevious, saveDraft, singlePage, ensureListing } =
    useWizardHook();

  const maxPhotos = listing?.planLimitsSnapshot?.maxPhotosSnapshot ?? null;
  const maxVideos = listing?.planLimitsSnapshot?.maxVideosSnapshot ?? 0;
  const videoAllowed = Boolean(maxVideos);

  const formType = listing?.category?.vehicleFormType || "CAR";
  const isCaravan = formType === "CARAVAN";
  const primaryPhotoLimit = isCaravan
    ? Math.min(maxPhotos ?? CARAVAN_GALLERY_IMAGE_LIMIT, CARAVAN_GALLERY_IMAGE_LIMIT)
    : maxPhotos;
  const secondaryPhotoLimit = isCaravan ? CARAVAN_GALLERY_IMAGE_LIMIT : null;
  const config = configByFormType[formType] || carFormConfig;
  const isSpecialNumber = formType === "SPECIAL_NUMBER";
  const imageLabel = isSpecialNumber ? "Plate Images" : "Vehicle Images";
  const imageAlt = isSpecialNumber ? "Plate" : "Vehicle";
  const videoLabel = isSpecialNumber ? "Video" : "Vehicle Video";
  const videoUploadLabel = isSpecialNumber
    ? "Upload a video"
    : "Upload a vehicle walkthrough video";
  const mediaIntro = isSpecialNumber
    ? "Upload clear plate photos to attract more buyers. "
    : "Upload high-quality photos to attract more buyers. ";
  const allowBrochure = !isSpecialNumber;
  const hasSecondaryGallery = Boolean(config.hasSecondaryGallery);
  const secondaryGalleryLabel =
    config.secondaryGalleryLabel || "Additional Images";

  const [existingSecondaryImages, setExistingSecondaryImages] = useState(
    listing?.media?.secondaryImages || [],
  );
  const [newSecondaryImageFiles, setNewSecondaryImageFiles] = useState([]);
  const [newSecondaryImagePreviews, setNewSecondaryImagePreviews] = useState(
    [],
  );
  const [isDraggingSecondaryImages, setIsDraggingSecondaryImages] =
    useState(false);

  const [existingImages, setExistingImages] = useState(
    listing?.media?.images || [],
  );
  const [existingFeaturedImage, setExistingFeaturedImage] = useState(
    listing?.media?.featuredImage || null,
  );
  const [existingVideo, setExistingVideo] = useState(
    listing?.media?.video || null,
  );

  const [featuredFile, setFeaturedFile] = useState(null);
  const [featuredPreview, setFeaturedPreview] = useState(
    listing?.media?.featuredImage?.url || "",
  );

  const [newImageFiles, setNewImageFiles] = useState([]);
  const [newImagePreviews, setNewImagePreviews] = useState([]);
  const [removedImageKeys, setRemovedImageKeys] = useState([]);

  const [videoFile, setVideoFile] = useState(null);
  const [videoName, setVideoName] = useState(
    existingVideo ? "Uploaded video" : "",
  );
  const [videoUploadProgress, setVideoUploadProgress] = useState(null);
  const [isVideoUploading, setIsVideoUploading] = useState(false);
  const [existingBrochure, setExistingBrochure] = useState(
    listing?.media?.brochure || null,
  );
  const [brochureFile, setBrochureFile] = useState(null);
  const [brochureName, setBrochureName] = useState(
    existingBrochure ? "Uploaded brochure" : "",
  );

  const [errorMessage, setErrorMessage] = useState("");
  const [mediaErrors, setMediaErrors] = useState({});
  const [isDraggingImages, setIsDraggingImages] = useState(false);

  const featuredInputRef = useRef(null);
  const featuredFieldRef = useRef(null);
  const imagesInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const brochureInputRef = useRef(null);
  const secondaryImagesInputRef = useRef(null);
  const completedUpload = useRef(null);
  const fileUploads = useRef(new WeakMap());
  const [background, setBackground] = useState({});
  const stageAttempts = useRef(new Map());
  const uploadOnce = (file, upload) => {
    if (!fileUploads.current.has(file)) {
      const request = Promise.resolve().then(upload);
      fileUploads.current.set(file, request);
      request.catch(() => fileUploads.current.delete(file));
    }
    return fileUploads.current.get(file);
  };
  const uploadImageFilesOnce = (files, listingId) => uploadListingImagesDirectApi({ listingId, files, uploadCache: fileUploads.current });

  const stageUpload = (files, kind) => {
    if (!view || !files.length) return;
    const attempt = Symbol(kind);
    stageAttempts.current.set(kind, attempt);
    setBackground((current) => ({ ...current, [kind]: "pending" }));
    ensureListing().then(({ _id: listingId }) => {
      if (kind === "video") return uploadOnce(files[0], () => uploadListingVideoMultipartApi({
        listingId, file: files[0], onProgress: setVideoUploadProgress,
      }));
      if (kind === "brochure") return uploadOnce(files[0], () => uploadListingBrochureDirectApi({ listingId, file: files[0] }));
      return uploadImageFilesOnce(files, listingId);
    }).then(() => {
      if (stageAttempts.current.get(kind) === attempt) setBackground((current) => ({ ...current, [kind]: "done" }));
    }).catch(() => {
      if (stageAttempts.current.get(kind) === attempt) setBackground((current) => ({ ...current, [kind]: "failed" }));
    });
  };

  const totalCurrentPhotos = existingImages.length + newImagePreviews.length;

  const handleFeaturedSelect = (file) => {
    if (!file) return;
    if (file.size > IMAGE_MAX_SIZE_BYTES) {
      setErrorMessage("Featured image must be 5MB or smaller.");
      setMediaErrors((previous) => ({
        ...previous,
        featuredImage: "Featured image must be 5MB or smaller",
      }));
      return;
    }
    view?.markDirty();
    setFeaturedFile(file);
    stageUpload([file], "featured image");
    setFeaturedPreview(URL.createObjectURL(file));
    setExistingFeaturedImage(null);
    setErrorMessage("");
    setMediaErrors((previous) => ({ ...previous, featuredImage: "" }));
  };

  const addImageFiles = (files) => {
    const fileArray = Array.from(files);
    const oversizedFile = fileArray.find((file) => file.size > IMAGE_MAX_SIZE_BYTES);

    if (oversizedFile) {
      setErrorMessage("Each image must be 5MB or smaller.");
      setMediaErrors((previous) => ({
        ...previous,
        images: "Each image must be 5MB or smaller",
      }));
      return;
    }

    const remainingSlots =
      primaryPhotoLimit !== null ? primaryPhotoLimit - totalCurrentPhotos : fileArray.length;

    if (remainingSlots <= 0) {
      setErrorMessage(
        `You can upload a maximum of ${primaryPhotoLimit} photos. Remove some to add more.`,
      );
      setMediaErrors((previous) => ({
        ...previous,
        images: "Photo limit reached",
      }));
      return;
    }

    const filesToAdd = fileArray.slice(0, remainingSlots);

    if (fileArray.length > filesToAdd.length) {
      setErrorMessage(
        `Only ${filesToAdd.length} photo(s) added — the limit of ${primaryPhotoLimit} photos was reached.`,
      );
    } else {
      setErrorMessage("");
      setMediaErrors((previous) => ({ ...previous, images: "" }));
    }

    if (filesToAdd.length) view?.markDirty();
    setNewImageFiles((previous) => [...previous, ...filesToAdd]);
    stageUpload([...newImageFiles, ...filesToAdd], "gallery");
    setNewImagePreviews((previous) => [
      ...previous,
      ...filesToAdd.map((file) => URL.createObjectURL(file)),
    ]);
  };

  const handleImagesDrop = (event) => {
    event.preventDefault();
    setIsDraggingImages(false);
    addImageFiles(event.dataTransfer.files);
  };

  const addSecondaryImageFiles = (files) => {
    const fileArray = Array.from(files);
    const oversizedFile = fileArray.find((file) => file.size > IMAGE_MAX_SIZE_BYTES);

    if (oversizedFile) {
      setErrorMessage("Each image must be 5MB or smaller.");
      return;
    }

    const totalSecondaryImages =
      existingSecondaryImages.length + newSecondaryImagePreviews.length;
    const remainingSlots =
      secondaryPhotoLimit !== null
        ? secondaryPhotoLimit - totalSecondaryImages
        : fileArray.length;

    if (remainingSlots <= 0) {
      setErrorMessage(`You can upload a maximum of ${secondaryPhotoLimit} interior photos.`);
      return;
    }

    const filesToAdd = fileArray.slice(0, remainingSlots);

    if (fileArray.length > filesToAdd.length) {
      setErrorMessage(
        `Only ${filesToAdd.length} interior photo(s) added — the limit of ${secondaryPhotoLimit} photos was reached.`,
      );
    } else {
      setErrorMessage("");
    }

    if (filesToAdd.length) view?.markDirty();
    setNewSecondaryImageFiles((previous) => [...previous, ...filesToAdd]);
    stageUpload([...newSecondaryImageFiles, ...filesToAdd], "interior images");
    setNewSecondaryImagePreviews((previous) => [
      ...previous,
      ...filesToAdd.map((file) => URL.createObjectURL(file)),
    ]);
  };

  const handleSecondaryImagesDrop = (event) => {
    event.preventDefault();
    setIsDraggingSecondaryImages(false);
    addSecondaryImageFiles(event.dataTransfer.files);
  };

  const removeNewSecondaryImage = (index) => {
    view?.markDirty();
    setNewSecondaryImageFiles((previous) =>
      previous.filter((_, i) => i !== index),
    );
    setNewSecondaryImagePreviews((previous) =>
      previous.filter((_, i) => i !== index),
    );
  };

  const removeExistingImage = (key) => {
    view?.markDirty();
    setExistingImages((previous) =>
      previous.filter((image) => image.key !== key),
    );
    setRemovedImageKeys((previous) => [...previous, key]);
  };

  const removeNewImage = (index) => {
    view?.markDirty();
    setNewImageFiles((previous) => previous.filter((_, i) => i !== index));
    setNewImagePreviews((previous) => previous.filter((_, i) => i !== index));
  };

  const handleVideoSelect = (file) => {
    if (!file) return;

    if (!videoAllowed) {
      setErrorMessage("Your current plan does not include video uploads.");
      setMediaErrors((previous) => ({
        ...previous,
        video: "Video is not included in your plan",
      }));
      return;
    }

    view?.markDirty();
    setVideoFile(file);
    stageUpload([file], "video");
    setVideoName(file.name);
    setVideoUploadProgress(null);
    setExistingVideo(null);
    setErrorMessage("");
    setMediaErrors((previous) => ({ ...previous, video: "" }));
  };

  const removeVideo = () => {
    view?.markDirty();
    setVideoFile(null);
    setVideoName("");
    setVideoUploadProgress(null);
    setExistingVideo(null);
  };

  const handleBrochureSelect = (file) => {
    if (!file) return;
    if (file.size > BROCHURE_MAX_SIZE_BYTES) {
      setErrorMessage("Brochure must be 20MB or smaller.");
      return;
    }
    view?.markDirty();
    setBrochureFile(file);
    stageUpload([file], "brochure");
    setBrochureName(file.name);
    setExistingBrochure(null);
  };

  const removeBrochure = () => {
    view?.markDirty();
    setBrochureFile(null);
    setBrochureName("");
    setExistingBrochure(null);
  };

  const handleNext = async ({ validateOnly = false, draft = false } = {}) => {
    if (!draft && !featuredFile && !existingFeaturedImage) {
      setErrorMessage("Featured image is required");
      setMediaErrors((previous) => ({
        ...previous,
        featuredImage: "Featured image is required",
      }));
      scrollElementIntoWizardView(featuredFieldRef.current);
      return;
    }

    if (validateOnly) return true;
    if (singlePage && !featuredFile && !videoFile && !brochureFile && !newImageFiles.length && !newSecondaryImageFiles.length && !removedImageKeys.length) return true;

    const persisted = singlePage ? await ensureListing() : listing;
    const uploadListingId = persisted._id;
    const formData = new FormData();
    formData.append("removedImageKeys", JSON.stringify(removedImageKeys));

    if (videoFile) {
      try {
        setIsVideoUploading(true);
        setVideoUploadProgress(0);
        await uploadOnce(videoFile, () => uploadListingVideoMultipartApi({
          listingId: uploadListingId,
          file: videoFile,
          onProgress: setVideoUploadProgress,
        }));
      } catch (error) {
        const message =
          error.response?.data?.message ||
          error.message ||
          "Unable to upload video. Please try again.";
        setErrorMessage(message);
        setMediaErrors((previous) => ({ ...previous, video: message }));
        return;
      } finally {
        setIsVideoUploading(false);
      }
    }

    let uploadedFeaturedImages = [];
    let uploadedImages = [];
    let uploadedSecondaryImages = [];
    let uploadedBrochure = null;

    try {
      [
        uploadedFeaturedImages,
        uploadedImages,
        uploadedSecondaryImages,
        uploadedBrochure,
      ] = await Promise.all([
        featuredFile
          ? uploadImageFilesOnce([featuredFile], uploadListingId)
          : Promise.resolve([]),
        newImageFiles.length
          ? uploadImageFilesOnce(newImageFiles, uploadListingId)
          : Promise.resolve([]),
        newSecondaryImageFiles.length
          ? uploadImageFilesOnce(newSecondaryImageFiles, uploadListingId)
          : Promise.resolve([]),
        allowBrochure && brochureFile
          ? uploadOnce(brochureFile, () => uploadListingBrochureDirectApi({ listingId: uploadListingId, file: brochureFile }))
          : Promise.resolve(null),
      ]);

      const completion = {
        featuredImage: uploadedFeaturedImages[0] || null,
        images: uploadedImages,
        secondaryImages: uploadedSecondaryImages,
        brochure: uploadedBrochure,
        removedImageKeys,
      };
      const signature = JSON.stringify(completion);
      if (completedUpload.current !== signature) {
        await completeListingImageDirectUploadApi(uploadListingId, completion);
        completedUpload.current = signature;
      }
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Unable to upload media. Please try again.";
      setErrorMessage(message);
      return;
    }

    const saved = await saveMedia(formData);
    // Reflect successful uploads locally so retrying publication never reuploads
    // files or appends the same gallery images twice.
    setExistingFeaturedImage(saved.media?.featuredImage || null);
    setExistingImages(saved.media?.images || []);
    setExistingSecondaryImages(saved.media?.secondaryImages || []);
    setExistingVideo(saved.media?.video || null);
    setExistingBrochure(saved.media?.brochure || null);
    setFeaturedFile(null);
    setNewImageFiles([]);
    setNewImagePreviews([]);
    setNewSecondaryImageFiles([]);
    setNewSecondaryImagePreviews([]);
    setRemovedImageKeys([]);
    setVideoFile(null);
    setBrochureFile(null);
    completedUpload.current = null;
    return true;
  };

  return (
    <div>
      {view && <div className="space-y-2">
        {Object.entries({
          "featured image": featuredFile ? [featuredFile] : [], gallery: newImageFiles, "interior images": newSecondaryImageFiles,
          video: videoFile ? [videoFile] : [], brochure: brochureFile ? [brochureFile] : [],
        }).filter(([kind, files]) => files.length && background[kind]).map(([kind, files]) => (
          <div key={kind} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span className="capitalize">{kind}</span>
            {background[kind] === "failed"
              ? <button type="button" className="font-semibold text-blue-700" onClick={() => stageUpload(files, kind)}>Retry upload</button>
              : <span role="status">{background[kind] === "done" ? "Uploaded" : kind === "video" && videoUploadProgress != null ? "Uploading · " + videoUploadProgress + "%" : "Uploading…"}</span>}
          </div>
        ))}
      </div>}
      <h2 className="text-lg font-bold text-slate-950">Media Upload</h2>
      <p className="mt-1 text-sm text-slate-500">{mediaIntro}</p>

      {errorMessage && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      <div ref={featuredFieldRef} className="mt-5">
        <p className="mb-2 text-sm font-medium text-slate-700">
          Featured Image <span className="text-red-500">*</span>
        </p>

        <input
          ref={featuredInputRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp"
          className="hidden"
          onChange={(e) => handleFeaturedSelect(e.target.files?.[0])}
        />

        {featuredPreview ? (
          <div
            className={`relative h-40 w-full overflow-hidden rounded-xl border sm:w-64 ${
              mediaErrors.featuredImage
                ? "border-red-400 ring-2 ring-red-400 ring-offset-1"
                : "border-slate-200"
            }`}
          >
            <img
              src={featuredPreview}
              alt="Featured"
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => featuredInputRef.current?.click()}
              className="absolute inset-0 flex items-center justify-center bg-slate-950/35 text-sm font-semibold text-white transition-all duration-200 hover:bg-slate-950/40 sm:bg-slate-950/0 sm:text-transparent sm:hover:text-white"
            >
              Click to change
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => featuredInputRef.current?.click()}
            className={`flex h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-slate-400 transition-colors duration-200 hover:border-blue-400 hover:bg-blue-50/50 hover:text-blue-500 sm:w-64 ${
              mediaErrors.featuredImage
                ? "border-red-400 ring-2 ring-red-400 ring-offset-1"
                : "border-slate-300"
            }`}
          >
            <ImagePlus size={26} />
            <span className="text-sm font-medium">
              Click to upload featured image
            </span>
            <span className="text-xs">JPG, PNG up to 5MB</span>
          </button>
        )}
      </div>

      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-medium text-slate-700">
            {imageLabel} (max {primaryPhotoLimit ?? "∞"})
          </p>
          <span className="text-xs font-medium text-slate-500">
            {totalCurrentPhotos}/{primaryPhotoLimit ?? "∞"} uploaded
          </span>
        </div>

        <input
          ref={imagesInputRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => addImageFiles(e.target.files)}
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingImages(true);
          }}
          onDragLeave={() => setIsDraggingImages(false)}
          onDrop={handleImagesDrop}
          onClick={() => imagesInputRef.current?.click()}
          className={`flex h-28 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed transition-all duration-200 ${
            mediaErrors.images
              ? "border-red-400 text-red-500 ring-2 ring-red-400 ring-offset-1"
              : isDraggingImages
                ? "border-blue-500 bg-blue-50"
                : "border-slate-300 text-slate-400 hover:border-blue-400 hover:bg-blue-50/50"
          }`}
        >
          <Upload size={20} />
          <span className="text-sm font-medium">Drag & drop images here</span>
          <span className="text-xs">
            or click to browse — JPG, PNG, WEBP each
          </span>
        </div>

        {(existingImages.length > 0 || newImagePreviews.length > 0) && (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {existingImages.map((image) => (
              <div
                key={image.key}
                className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200"
              >
                <img
                  src={image.url}
                  alt={imageAlt}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeExistingImage(image.key)}
                  className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/70 text-white opacity-100 transition-opacity duration-150 sm:h-6 sm:w-6 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <X size={13} />
                </button>
              </div>
            ))}

            {newImagePreviews.map((preview, index) => (
              <div
                key={preview}
                className="group relative aspect-square animate-[fadeIn_0.3s_ease] overflow-hidden rounded-lg border border-blue-200"
              >
                <img
                  src={preview}
                  alt="New upload"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeNewImage(index)}
                  className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/70 text-white opacity-100 transition-opacity duration-150 sm:h-6 sm:w-6 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {hasSecondaryGallery && (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-slate-700">
              {secondaryGalleryLabel}
            </p>
            <span className="text-xs font-medium text-slate-500">
              {existingSecondaryImages.length +
                newSecondaryImagePreviews.length}{" "}
              /{secondaryPhotoLimit ?? "∞"} uploaded
            </span>
          </div>

          <input
            ref={secondaryImagesInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => addSecondaryImageFiles(e.target.files)}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingSecondaryImages(true);
            }}
            onDragLeave={() => setIsDraggingSecondaryImages(false)}
            onDrop={handleSecondaryImagesDrop}
            onClick={() => secondaryImagesInputRef.current?.click()}
            className={`flex h-24 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed transition-all duration-200 ${
              isDraggingSecondaryImages
                ? "border-blue-500 bg-blue-50"
                : "border-slate-300 text-slate-400 hover:border-blue-400 hover:bg-blue-50/50"
            }`}
          >
            <Upload size={18} />
            <span className="text-sm font-medium">
              Drag &amp; drop {secondaryGalleryLabel.toLowerCase()} here
            </span>
            <span className="text-xs">or click to browse</span>
          </div>

          {(existingSecondaryImages.length > 0 ||
            newSecondaryImagePreviews.length > 0) && (
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {existingSecondaryImages.map((image) => (
                <div
                  key={image.key}
                  className="aspect-square overflow-hidden rounded-lg border border-slate-200"
                >
                  <img
                    src={image.url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}

              {newSecondaryImagePreviews.map((preview, index) => (
                <div
                  key={preview}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-blue-200"
                >
                  <img
                    src={preview}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeNewSecondaryImage(index)}
                    className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/70 text-white opacity-100 transition-opacity duration-150 sm:h-6 sm:w-6 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-6">
        <p className="mb-2 text-sm font-medium text-slate-700">
          {videoLabel}{" "}
          {!videoAllowed && (
            <span className="text-xs font-normal text-slate-400">
              (not included in your current plan)
            </span>
          )}
        </p>

        <input
          ref={videoInputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm"
          className="hidden"
          onChange={(e) => handleVideoSelect(e.target.files?.[0])}
        />

        {videoName ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2 text-sm text-slate-700">
              <Video size={17} className="text-blue-600" />
              <span className="min-w-0 truncate">{videoName}</span>
              {videoUploadProgress !== null && videoUploadProgress < 100
                ? ` (${videoUploadProgress}%)`
                : ""}
            </div>
            <button
              type="button"
              onClick={removeVideo}
              className="text-slate-400 transition-colors hover:text-red-600"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => videoAllowed && videoInputRef.current?.click()}
            disabled={!videoAllowed}
            className={`flex w-full flex-col items-start gap-1.5 rounded-xl border-2 border-dashed px-4 py-3 text-sm font-medium text-blue-600 transition-colors duration-200 hover:border-blue-400 hover:bg-blue-50/50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:border-slate-300 disabled:hover:bg-transparent sm:flex-row sm:items-center sm:gap-2 ${
              mediaErrors.video
                ? "border-red-400 ring-2 ring-red-400 ring-offset-1"
                : "border-slate-300"
            }`}
          >
            <span className="flex items-center gap-2">
              <Video size={17} />
              {videoUploadLabel}
            </span>
            <span className="text-xs font-normal text-slate-400 sm:ml-auto">
              MP4, MOV up to 100MB, 1 video max
            </span>
          </button>
        )}
      </div>

      {allowBrochure && (
        <div className="mt-6">
          <p className="mb-2 text-sm font-medium text-slate-700">
            Vehicle Brochure{" "}
            <span className="text-xs font-normal text-slate-400">
              (optional, PDF only)
            </span>
          </p>

          <input
            ref={brochureInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => handleBrochureSelect(e.target.files?.[0])}
          />

          {brochureName ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2 text-sm text-slate-700">
                <FileText size={17} className="text-blue-600" />
                <span className="min-w-0 truncate">{brochureName}</span>
              </div>
              <button
                type="button"
                onClick={removeBrochure}
                className="text-slate-400 transition-colors hover:text-red-600"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => brochureInputRef.current?.click()}
              className="flex w-full flex-col items-start gap-1.5 rounded-xl border-2 border-dashed border-slate-300 px-4 py-3 text-sm font-medium text-blue-600 transition-colors duration-200 hover:border-blue-400 hover:bg-blue-50/50 sm:flex-row sm:items-center sm:gap-2"
            >
              <span className="flex items-center gap-2">
                <FileText size={17} />
                Upload a vehicle brochure
              </span>
              <span className="text-xs font-normal text-slate-400 sm:ml-auto">
                PDF up to 20MB
              </span>
            </button>
          )}
        </div>
      )}

      <WizardFooterNav
        onPrevious={goPrevious}
        onSaveDraft={saveDraft}
        onNext={handleNext}
        isSaving={isSaving || isVideoUploading}
      />
    </div>
  );
};

export default Step7Media;
