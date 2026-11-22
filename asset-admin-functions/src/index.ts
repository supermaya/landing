import {getApps, initializeApp} from "firebase-admin/app";

if (getApps().length === 0) initializeApp();

export {
  approveAssetRelease,
  cancelAssetReleaseJob,
  getAssetReleaseDashboard,
  queueAssetReleaseJob,
  saveAssetReleaseDraft,
} from "./assetReleaseAdmin";
