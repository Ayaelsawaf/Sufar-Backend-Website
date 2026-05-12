const express = require('express');
const router = express.Router();
const { protect, isAdmin } = require('../middleware/auth');
const {
    adminLogin,
    getDashboardStats,
    getAllHotels, getHotelById, createHotel, updateHotel, deleteHotel,
    getAllOffices, getOfficeById, createOffice, updateOffice, deleteOffice,
    getAllFlights, getFlightById, createFlight, updateFlight, deleteFlight
} = require('../controllers/adminController');

// Public — لا يحتاج token
router.post('/login', adminLogin);

// كل الـ routes دي محتاجة admin token
router.use(protect, isAdmin);

// Dashboard
router.get('/stats', getDashboardStats);

// Hotels
router.get('/hotels', getAllHotels);
router.get('/hotels/:id', getHotelById);
router.post('/hotels', createHotel);
router.put('/hotels/:id', updateHotel);
router.delete('/hotels/:id', deleteHotel);

// Travel Offices
router.get('/offices', getAllOffices);
router.get('/offices/:id', getOfficeById);
router.post('/offices', createOffice);
router.put('/offices/:id', updateOffice);
router.delete('/offices/:id', deleteOffice);

// Flights
router.get('/flights', getAllFlights);
router.get('/flights/:id', getFlightById);
router.post('/flights', createFlight);
router.put('/flights/:id', updateFlight);
router.delete('/flights/:id', deleteFlight);

module.exports = router;