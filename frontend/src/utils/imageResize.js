// 🖼️ imageResize.js — Crop + Resize + Compress helper
// Circular crop preview data enawa, meken ACTUAL cropped square image eka hadala
// base64 kannawanshen return karanawa (backend 2MB limit ekata hondatama yannawa)

/**
 * @param {string} imageSrc    - base64 data URL of the selected image
 * @param {object} offset      - { x, y } drag offset (px)
 * @param {number} zoom        - scale value (1 - 2)
 * @param {number} cropSize    - preview frame size in px (default 200)
 * @param {number} outputSize  - final output square size (default 512)
 * @returns {Promise<string>}  - cropped JPEG base64 data URL
 */
export const cropImage = (imageSrc, offset, zoom, cropSize = 200, outputSize = 512) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext('2d');

      // Cover-fit math: full image eka frame eka fill karana widiyata scale
      const scale = Math.max(cropSize / img.width, cropSize / img.height) * zoom;

      const drawWidth = img.width * scale;
      const drawHeight = img.height * scale;

      // Drag offset eka center position ekata add karanawa
      const drawX = (cropSize - drawWidth) / 2 + offset.x;
      const drawY = (cropSize - drawHeight) / 2 + offset.y;

      // Canvas ekata crop eka draw karanawa (output square eka = frame eka)
      ctx.drawImage(img, drawX * (outputSize / cropSize), drawY * (outputSize / cropSize), drawWidth * (outputSize / cropSize), drawHeight * (outputSize / cropSize));

      // JPEG quality 0.85 — size ekata compress
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = imageSrc;
  });
};