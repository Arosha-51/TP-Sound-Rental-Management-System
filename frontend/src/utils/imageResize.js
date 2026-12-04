// ===== IMAGE CROP HELPER =====
// imageResize.js — takes the circular crop preview's drag/zoom state and
// produces the actual cropped square image, returned as a base64 JPEG
// small enough for the backend's 2MB upload limit.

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

      // Cover-fit math: scale the image so it fully fills the crop frame
      const scale = Math.max(cropSize / img.width, cropSize / img.height) * zoom;

      const drawWidth = img.width * scale;
      const drawHeight = img.height * scale;

      // Position the image so the drag offset moves it around the frame center
      const drawX = (cropSize - drawWidth) / 2 + offset.x;
      const drawY = (cropSize - drawHeight) / 2 + offset.y;

      // Draw the frame's viewport onto the output canvas, rescaled to outputSize.
      // The canvas is smaller than the frame view, so coordinates scale by (outputSize / cropSize)
      ctx.drawImage(img, drawX * (outputSize / cropSize), drawY * (outputSize / cropSize), drawWidth * (outputSize / cropSize), drawHeight * (outputSize / cropSize));

      // Output as JPEG at 0.85 quality to keep the payload small
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = imageSrc;
  });
};