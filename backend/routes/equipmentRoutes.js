const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');

// ===== MULTER UPLOAD CONFIG =====
// Disk storage setup for equipment images: files are written to the
// uploads/ folder with a timestamp-prefixed filename so every upload
// stays unique and collisions between original filenames are avoided.

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({ storage: storage });

const {
  getEquipment,
  getEquipmentById,
  createEquipment,
  updateEquipment,
  deleteEquipment
} = require('../controllers/equipmentController');

// ===== EQUIPMENT ROUTES =====
// Single-field image upload is wired into POST and PUT, since both
// add and edit flows can supply a new equipment photo.

router.route('/')
  .get(getEquipment)
  .post(upload.single('image'), createEquipment);

router.route('/:id')
  .get(getEquipmentById)
  .put(upload.single('image'), updateEquipment)
  .delete(deleteEquipment);

module.exports = router;