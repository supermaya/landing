// lib/storage.js
// Firebase Storage 헬퍼 함수 - 이미지 업로드 및 관리

import {
  ref,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  listAll
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js';

/**
 * 이미지 파일을 Firebase Storage에 업로드
 * @param {Object} storage - Firebase Storage 인스턴스
 * @param {File} file - 업로드할 파일
 * @param {string} folderPath - 저장할 폴더 경로 (예: 'why-features')
 * @param {Function} onProgress - 진행률 콜백 (선택사항)
 * @returns {Promise<string>} 업로드된 파일의 다운로드 URL
 */
export async function uploadImage(storage, file, folderPath = 'why-features', onProgress = null) {
  try {
    // 파일 유효성 검사
    if (!file) {
      throw new Error('No file provided');
    }

    // 이미지 파일 타입 검증
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      throw new Error('Invalid file type. Only images are allowed (JPEG, PNG, GIF, WebP, SVG)');
    }

    // 파일 크기 제한 (5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB in bytes
    if (file.size > maxSize) {
      throw new Error('File size exceeds 5MB limit');
    }

    // 파일명 생성 (타임스탬프 + 랜덤 문자열 + 원본 파일명)
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 9);
    const safeFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const fileName = `${timestamp}_${randomStr}_${safeFileName}`;

    // Storage 참조 생성
    const storageRef = ref(storage, `${folderPath}/${fileName}`);

    // 진행률 콜백이 있는 경우 uploadBytesResumable 사용
    if (onProgress) {
      const uploadTask = uploadBytesResumable(storageRef, file);

      return new Promise((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            onProgress(progress);
            console.log(`Upload is ${progress.toFixed(2)}% done`);
          },
          (error) => {
            console.error('Upload error:', error);
            reject(error);
          },
          async () => {
            try {
              const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
              console.log('File uploaded successfully:', downloadURL);
              resolve(downloadURL);
            } catch (error) {
              reject(error);
            }
          }
        );
      });
    } else {
      // 진행률 콜백이 없는 경우 uploadBytes 사용 (더 간단)
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);
      console.log('File uploaded successfully:', downloadURL);
      return downloadURL;
    }
  } catch (error) {
    console.error('Error uploading image:', error);
    throw error;
  }
}

/**
 * Storage URL에서 파일 삭제
 * @param {Object} storage - Firebase Storage 인스턴스
 * @param {string} fileUrl - 삭제할 파일의 다운로드 URL
 * @returns {Promise<void>}
 */
export async function deleteImage(storage, fileUrl) {
  try {
    if (!fileUrl) {
      throw new Error('No file URL provided');
    }

    // Firebase Storage URL에서 파일 경로 추출
    // URL 형식: https://firebasestorage.googleapis.com/v0/b/{bucket}/o/{path}?alt=media&token={token}
    const url = new URL(fileUrl);
    const pathMatch = url.pathname.match(/\/o\/(.+?)(\?|$)/);

    if (!pathMatch) {
      throw new Error('Invalid Firebase Storage URL');
    }

    // URL 디코딩 (예: %2F -> /)
    const filePath = decodeURIComponent(pathMatch[1]);

    // Storage 참조 생성 및 삭제
    const fileRef = ref(storage, filePath);
    await deleteObject(fileRef);
    console.log('File deleted successfully:', filePath);
  } catch (error) {
    console.error('Error deleting image:', error);
    throw error;
  }
}

/**
 * 폴더 내의 모든 파일 목록 가져오기
 * @param {Object} storage - Firebase Storage 인스턴스
 * @param {string} folderPath - 폴더 경로
 * @returns {Promise<Array<{name: string, fullPath: string, url: string}>>} 파일 목록
 */
export async function listImagesInFolder(storage, folderPath = 'why-features') {
  try {
    const folderRef = ref(storage, folderPath);
    const result = await listAll(folderRef);

    const filePromises = result.items.map(async (itemRef) => {
      const url = await getDownloadURL(itemRef);
      return {
        name: itemRef.name,
        fullPath: itemRef.fullPath,
        url: url
      };
    });

    const files = await Promise.all(filePromises);
    console.log(`Found ${files.length} files in ${folderPath}`);
    return files;
  } catch (error) {
    console.error('Error listing images:', error);
    throw error;
  }
}

/**
 * 파일 크기를 사람이 읽기 쉬운 형식으로 변환
 * @param {number} bytes - 바이트 크기
 * @returns {string} 포맷된 크기 문자열
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * 이미지 파일 미리보기 URL 생성
 * @param {File} file - 이미지 파일
 * @returns {Promise<string>} Data URL
 */
export function createImagePreview(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file provided'));
      return;
    }

    const reader = new FileReader();

    reader.onload = (e) => {
      resolve(e.target.result);
    };

    reader.onerror = (error) => {
      reject(error);
    };

    reader.readAsDataURL(file);
  });
}

/**
 * 이미지를 리사이즈하여 최적화 (Canvas 사용)
 * @param {File} file - 원본 이미지 파일
 * @param {number} maxWidth - 최대 너비 (기본: 800px)
 * @param {number} maxHeight - 최대 높이 (기본: 800px)
 * @param {number} quality - JPEG 품질 (0-1, 기본: 0.8)
 * @returns {Promise<Blob>} 리사이즈된 이미지 Blob
 */
export function resizeImage(file, maxWidth = 800, maxHeight = 800, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();

      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // 비율 유지하면서 리사이즈
        if (width > height) {
          if (width > maxWidth) {
            height *= maxWidth / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width *= maxHeight / height;
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('Canvas to Blob conversion failed'));
            }
          },
          file.type,
          quality
        );
      };

      img.onerror = () => {
        reject(new Error('Image loading failed'));
      };

      img.src = e.target.result;
    };

    reader.onerror = () => {
      reject(new Error('File reading failed'));
    };

    reader.readAsDataURL(file);
  });
}
