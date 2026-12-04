const Equipment = require('../models/Equipment');

// ===== GET ALL EQUIPMENT =====
// @route   GET /api/equipment
const getEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.find({});
    res.status(200).json(equipment);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== GET SINGLE EQUIPMENT =====
// @route   GET /api/equipment/:id
const getEquipmentById = async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    if (!equipment) {
      return res.status(404).json({ message: 'Equipment not found' });
    }
    res.status(200).json(equipment);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== CREATE EQUIPMENT =====
// @route   POST /api/equipment
// Accepts either an uploaded file (served from /uploads) or an imageUrl
// provided directly in the request body.
const createEquipment = async (req, res) => {
  try {
    const { name, category, dailyRate, securityDeposit, description } = req.body;

    const imageUrl = req.file 
      ? `http://localhost:5000/uploads/${req.file.filename}` 
      : req.body.imageUrl;

    const equipment = await Equipment.create({
      name, category, dailyRate, securityDeposit, imageUrl, description,
    });
    res.status(201).json(equipment);
  } catch (error) {
    console.log(error);
    res.status(400).json({ message: error.message });
  }
};

// ===== UPDATE EQUIPMENT =====
// @route   PUT /api/equipment/:id
// A newly uploaded file overrides the existing image; otherwise the
// submitted body fields (e.g. rate, status, description) are applied.
const updateEquipment = async (req, res) => {
  try {
    const updateData = { ...req.body };
    
    if (req.file) {
      updateData.imageUrl = `http://localhost:5000/uploads/${req.file.filename}`;
    }

    const equipment = await Equipment.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    );

    if (!equipment) {
      return res.status(404).json({ message: 'Equipment not found' });
    }
    res.status(200).json(equipment);
  } catch (error) {
    console.log(error);
    res.status(400).json({ message: error.message });
  }
};

// ===== DELETE EQUIPMENT =====
// @route   DELETE /api/equipment/:id
const deleteEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.findByIdAndDelete(req.params.id);

    if (!equipment) {
      return res.status(404).json({ message: 'Equipment not found' });
    }

    res.status(200).json({ message: 'Equipment deleted successfully' });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== EXPORTS =====

module.exports = { 
  getEquipment, 
  getEquipmentById, 
  createEquipment,
  updateEquipment,
  deleteEquipment
};